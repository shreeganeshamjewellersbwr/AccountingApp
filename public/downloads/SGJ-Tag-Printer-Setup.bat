@echo off
rem SGJ Tag Printer setup: lets the SGJ app print folding tags straight to the label printer.
rem Double-click to install or update. To remove: SGJ-Tag-Printer-Setup.bat uninstall
setlocal
title SGJ Tag Printer setup
set "SGJ_BAT=%~f0"
set "SGJ_MODE=%~1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$t = [IO.File]::ReadAllText($env:SGJ_BAT); iex $t.Substring($t.LastIndexOf('#==SET' + 'UP=='))"
echo.
pause
exit /b

#==SERVER==
# SGJ Tag Printer: passes print jobs from the SGJ app to the label printer on this computer.
# Listens only on this computer (127.0.0.1:17777) and takes jobs only from the app's own addresses.
# The app builds the printer code (TSPL); this only hands the bytes to Windows' printer queue.
$ErrorActionPreference = 'Stop'
$Version = '2.0.0'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Printer = (Get-Content -LiteralPath (Join-Path $Dir 'printer.txt') -Raw).Trim()
$Origins = @('https://shreeganeshamjewellersapp.vercel.app', 'https://app.shreeganeshamjewellers.com', 'http://localhost:3000', 'http://localhost:3123')
$MaxBytes = 5MB
$LogFile = Join-Path $Dir 'log.txt'
$Latin1 = [Text.Encoding]::GetEncoding(28591)

function Write-Log([string]$m) {
  try {
    if ((Test-Path $LogFile) -and (Get-Item $LogFile).Length -gt 1MB) { Remove-Item $LogFile -Force }
    Add-Content -LiteralPath $LogFile -Value ('{0:yyyy-MM-dd HH:mm:ss} {1}' -f (Get-Date), $m)
  } catch {}
}

Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class SgjRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public class DOCINFO { public string pDocName; public string pOutputFile; public string pDataType; }
  [DllImport("winspool.drv", CharSet=CharSet.Unicode, SetLastError=true)] public static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", SetLastError=true)] public static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet=CharSet.Unicode, SetLastError=true)] public static extern int StartDocPrinter(IntPtr h, int level, DOCINFO di);
  [DllImport("winspool.drv", SetLastError=true)] public static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError=true)] public static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError=true)] public static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError=true)] public static extern bool WritePrinter(IntPtr h, byte[] b, int n, out int w);
  public static int Send(string printer, byte[] data) {
    IntPtr h; if (!OpenPrinter(printer, out h, IntPtr.Zero)) return -1;
    try {
      var di = new DOCINFO { pDocName = "SGJ tags", pDataType = "RAW" };
      if (StartDocPrinter(h, 1, di) == 0) return -2;
      StartPagePrinter(h); int w; WritePrinter(h, data, data.Length, out w);
      EndPagePrinter(h); EndDocPrinter(h); return w;
    } finally { ClosePrinter(h); }
  }
}
"@

# one copy only
$mutex = New-Object System.Threading.Mutex($false, 'Local\SGJTagPrinter')
if (-not $mutex.WaitOne(0)) { exit }
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 17777)
try { $listener.Start() } catch { Write-Log "port 17777 is busy: $_"; exit }
Write-Log "started $Version for '$Printer'"

$script:statusAt = [datetime]::MinValue
$script:statusText = ''
function Get-PrinterState {
  if (((Get-Date) - $script:statusAt).TotalSeconds -lt 5) { return $script:statusText }
  try { $s = [string](Get-Printer -Name $Printer -ErrorAction Stop).PrinterStatus } catch { $s = 'not found' }
  $script:statusAt = Get-Date
  $script:statusText = $s
  return $s
}

function ConvertTo-Json1($h) {
  $parts = foreach ($k in $h.Keys) {
    $v = $h[$k]
    if ($v -is [bool]) { $j = $v.ToString().ToLower() }
    elseif ($v -is [int] -or $v -is [long]) { $j = "$v" }
    else { $j = '"' + ([string]$v).Replace('\', '\\').Replace('"', '\"') + '"' }
    '"' + $k + '":' + $j
  }
  '{' + ($parts -join ',') + '}'
}

function Send-Reply($stream, [int]$code, [string]$origin, $body, [hashtable]$extra) {
  $text = @{ 200 = 'OK'; 204 = 'No Content'; 400 = 'Bad Request'; 403 = 'Forbidden'; 404 = 'Not Found'; 413 = 'Too Large'; 500 = 'Error' }[$code]
  $bytes = if ($body) { [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json1 $body)) } else { [byte[]]@() }
  $h = "HTTP/1.1 $code $text`r`nCache-Control: no-store`r`nConnection: close`r`nContent-Length: $($bytes.Length)`r`n"
  if ($body) { $h += "Content-Type: application/json`r`n" }
  if ($origin -and ($Origins -contains $origin)) { $h += "Access-Control-Allow-Origin: $origin`r`nVary: Origin`r`n" }
  if ($extra) { foreach ($k in $extra.Keys) { $h += "${k}: $($extra[$k])`r`n" } }
  $hb = [Text.Encoding]::ASCII.GetBytes($h + "`r`n")
  $stream.Write($hb, 0, $hb.Length)
  if ($bytes.Length) { $stream.Write($bytes, 0, $bytes.Length) }
  $stream.Flush()
}

function Invoke-Client($client) {
  $client.ReceiveTimeout = 5000
  $client.SendTimeout = 5000
  $stream = $client.GetStream()
  $buf = New-Object byte[] 65536
  $ms = New-Object IO.MemoryStream
  $end = -1
  while ($end -lt 0) {
    $n = $stream.Read($buf, 0, $buf.Length)
    if ($n -le 0) { return }
    $ms.Write($buf, 0, $n)
    $end = $Latin1.GetString($ms.ToArray()).IndexOf("`r`n`r`n")
    if ($end -lt 0 -and $ms.Length -gt 65536) { return }
  }
  $all = $ms.ToArray()
  $lines = $Latin1.GetString($all, 0, $end) -split "`r`n"
  $first = $lines[0] -split ' '
  $method = $first[0]
  $path = ($first[1] -split '\?')[0]
  $headers = @{}
  foreach ($l in $lines[1..($lines.Length - 1)]) {
    $i = $l.IndexOf(':')
    if ($i -gt 0) { $headers[$l.Substring(0, $i).Trim().ToLower()] = $l.Substring($i + 1).Trim() }
  }
  $origin = $headers['origin']
  $allowed = $origin -and ($Origins -contains $origin)

  if ($method -eq 'OPTIONS') {
    if (-not $allowed) { return Send-Reply $stream 403 $null @{ ok = $false; error = 'not allowed' } $null }
    # Chrome asks before a website talks to this computer
    return Send-Reply $stream 204 $origin $null @{ 'Access-Control-Allow-Methods' = 'GET, POST, OPTIONS'; 'Access-Control-Allow-Headers' = 'content-type'; 'Access-Control-Allow-Private-Network' = 'true'; 'Access-Control-Max-Age' = '600' }
  }
  if ($method -eq 'GET' -and $path -eq '/status') {
    return Send-Reply $stream 200 $origin @{ ok = $true; version = $Version; printer = $Printer; printerStatus = (Get-PrinterState) } $null
  }
  if ($method -eq 'POST' -and $path -eq '/print') {
    # only the SGJ app may print (no other website)
    if (-not $allowed) { return Send-Reply $stream 403 $null @{ ok = $false; error = 'not allowed' } $null }
    $len = [int]$headers['content-length']
    if ($len -le 0) { return Send-Reply $stream 400 $origin @{ ok = $false; error = 'empty job' } $null }
    if ($len -gt $MaxBytes) { return Send-Reply $stream 413 $origin @{ ok = $false; error = 'job too big' } $null }
    $job = New-Object byte[] $len
    $have = [Math]::Min($len, $all.Length - ($end + 4))
    [Array]::Copy($all, $end + 4, $job, 0, $have)
    while ($have -lt $len) {
      $n = $stream.Read($job, $have, $len - $have)
      if ($n -le 0) { return }
      $have += $n
    }
    $w = [SgjRawPrinter]::Send($Printer, $job)
    if ($w -ne $len) {
      $msg = if ($w -eq -1) { "printer '$Printer' not found" } elseif ($w -eq -2) { "printer '$Printer' refused the job" } else { 'the printer did not take the job' }
      Write-Log "print failed: $msg"
      return Send-Reply $stream 500 $origin @{ ok = $false; error = "Printer: $msg" } $null
    }
    Write-Log "printed $len bytes"
    return Send-Reply $stream 200 $origin @{ ok = $true; bytes = $len } $null
  }
  Send-Reply $stream 404 $origin @{ ok = $false; error = 'not found' } $null
}

while ($true) {
  $client = $listener.AcceptTcpClient()
  try { Invoke-Client $client } catch { Write-Log "error: $_" } finally { $client.Close() }
}
#==SETUP==
$ErrorActionPreference = 'Stop'
$text = [IO.File]::ReadAllText($env:SGJ_BAT)
$dest = Join-Path $env:LOCALAPPDATA 'SGJ-Tag-Printer'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'SGJ Tag Printer.vbs'
$app = 'https://shreeganeshamjewellersapp.vercel.app'

function Stop-Helper {
  Get-CimInstance Win32_Process | Where-Object {
    $_.ProcessId -ne $PID -and ($_.Name -eq 'node.exe' -or $_.Name -eq 'powershell.exe') -and $_.CommandLine -like '*SGJ-Tag-Printer*server.*'
  } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

Write-Host ''
Write-Host '  SGJ Tag Printer' -ForegroundColor Cyan
Write-Host '  ---------------'

if ($env:SGJ_MODE -eq 'uninstall') {
  Stop-Helper
  Remove-Item $startup -Force -ErrorAction SilentlyContinue
  Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host '  Removed. Tags will print through the print window again.' -ForegroundColor Green
  return
}

# 1. which printer prints the tags
$printers = @(Get-Printer | Sort-Object Name)
if (-not $printers.Count) { Write-Host '  No printer is installed on this computer. Install the label printer first, then run this again.' -ForegroundColor Red; return }
$label = '4BARCODE|4B-|DCODE|D-CODE|DC4|TSC|TSPL|TTP|XPRINTER|XP-|TVS|GODEX|BARCODE|LABEL'
$found = @($printers | Where-Object { ($_.Name + ' ' + $_.DriverName).ToUpper() -match $label })
$old = if (Test-Path (Join-Path $dest 'printer.txt')) { (Get-Content (Join-Path $dest 'printer.txt') -Raw).Trim() } else { '' }
$choice = $null
if ($old -and ($printers.Name -contains $old)) { $choice = $old }
elseif ($found.Count -eq 1) { $choice = $found[0].Name }
if ($choice) {
  Write-Host "  Label printer: $choice"
  $ans = Read-Host '  Press Enter to use it, or type C to choose another'
  if ($ans -match '^[cC]') { $choice = $null }
}
if (-not $choice) {
  Write-Host ''
  Write-Host '  Which printer prints the tags?'
  for ($i = 0; $i -lt $printers.Count; $i++) {
    $mark = if ($found.Name -contains $printers[$i].Name) { '   <- label printer?' } else { '' }
    Write-Host ('   {0}. {1}{2}' -f ($i + 1), $printers[$i].Name, $mark)
  }
  do {
    $n = Read-Host '  Type its number and press Enter'
    $ok = $n -match '^\d+$' -and [int]$n -ge 1 -and [int]$n -le $printers.Count
  } until ($ok)
  $choice = $printers[[int]$n - 1].Name
}

# 2. copy the helper and start it now and with Windows
Stop-Helper
New-Item -ItemType Directory -Force $dest | Out-Null
foreach ($f in 'server.mjs', 'send-raw.ps1') { Remove-Item (Join-Path $dest $f) -Force -ErrorAction SilentlyContinue }
$a = $text.LastIndexOf('#==SER' + 'VER==')
$b = $text.LastIndexOf('#==SET' + 'UP==')
[IO.File]::WriteAllText((Join-Path $dest 'server.ps1'), $text.Substring($a, $b - $a), (New-Object Text.UTF8Encoding($true)))
[IO.File]::WriteAllText((Join-Path $dest 'printer.txt'), $choice)
$server = Join-Path $dest 'server.ps1'
Set-Content -Path $startup -Encoding ASCII -Value ('CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + $server + '""", 0, False')
Start-Process wscript.exe -ArgumentList ('"' + $startup + '"')

$status = $null
for ($i = 0; $i -lt 20 -and -not $status; $i++) {
  Start-Sleep -Milliseconds 500
  try { $status = Invoke-RestMethod -Uri 'http://127.0.0.1:17777/status' -TimeoutSec 2 } catch {}
}
if (-not $status) { Write-Host '  The helper did not start. Run this file again, or ask for help.' -ForegroundColor Red; return }
Write-Host ''
Write-Host "  Ready: tags go to '$($status.printer)' (printer is $($status.printerStatus))." -ForegroundColor Green
Write-Host '  It starts by itself with Windows.'

# 3. let the printer measure the tags (needed once, and after a new roll)
Write-Host ''
$ans = Read-Host '  Measure the tag roll now? The printer feeds a few blank tags. (Y/N)'
if ($ans -match '^[yY]') {
  try {
    $r = Invoke-RestMethod -Uri 'http://127.0.0.1:17777/print' -Method Post -Headers @{ Origin = $app } -ContentType 'application/octet-stream' -Body ([Text.Encoding]::ASCII.GetBytes("GAPDETECT`r`n"))
    Write-Host '  Done: tear off the blank tags it fed.' -ForegroundColor Green
  } catch { Write-Host "  Could not reach the printer: $_" -ForegroundColor Red }
}
Write-Host ''
Write-Host '  In the app: Labels -> folding tag -> Print. The first time, Chrome asks: press Allow.'

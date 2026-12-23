# Installs the SGJ Tag Printer helper for this Windows user: copies it to
# %LOCALAPPDATA%\SGJ-Tag-Printer, starts it with Windows (Startup folder) and starts it now.
# Run again to update. Needs Node.js. To remove: run uninstall.ps1.
$ErrorActionPreference = 'Stop'
$node = (Get-Command node -ErrorAction Stop).Source
$dest = Join-Path $env:LOCALAPPDATA 'SGJ-Tag-Printer'
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'server.mjs') $dest -Force
Copy-Item (Join-Path $PSScriptRoot 'send-raw.ps1') $dest -Force

# stop a copy that is already running (an update), by its command line
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*SGJ-Tag-Printer*server.mjs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

# started hidden (no window) at every sign-in
$vbs = Join-Path ([Environment]::GetFolderPath('Startup')) 'SGJ Tag Printer.vbs'
$server = Join-Path $dest 'server.mjs'
Set-Content -Path $vbs -Encoding ASCII -Value @(
  'Set sh = CreateObject("WScript.Shell")',
  ('sh.CurrentDirectory = "' + $dest + '"'),
  ('sh.Run """' + $node + '"" ""' + $server + '""", 0, False')
)
Start-Process wscript.exe -ArgumentList ('"' + $vbs + '"')
Start-Sleep -Seconds 2
try { (Invoke-RestMethod http://127.0.0.1:17777/status) | Format-List } catch { Write-Warning "The helper did not answer yet: $_" }

# Removes the SGJ Tag Printer helper: stops it, removes it from start-up and deletes its folder.
$ErrorActionPreference = 'Stop'
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like "*SGJ-Tag-Printer*server.mjs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) 'SGJ Tag Printer.vbs') -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $env:LOCALAPPDATA 'SGJ-Tag-Printer') -Recurse -Force -ErrorAction SilentlyContinue
'removed'

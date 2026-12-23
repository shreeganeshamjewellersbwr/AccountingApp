# Sends a file's bytes to a Windows printer as they are (RAW), for the label printer's own language.
param([Parameter(Mandatory)][string]$File, [Parameter(Mandatory)][string]$Printer)
$ErrorActionPreference = 'Stop'
$src = @"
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
if (-not ('SgjRawPrinter' -as [type])) { Add-Type -TypeDefinition $src }
$bytes = [IO.File]::ReadAllBytes($File)
$w = [SgjRawPrinter]::Send($Printer, $bytes)
if ($w -eq -1) { throw "printer '$Printer' not found" }
if ($w -eq -2) { throw "printer '$Printer' refused the job" }
"written $w"

Add-Type -AssemblyName System.Windows.Forms,System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W {
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L,T,R,B; }
}
"@
$p = Get-Process | Where-Object { $_.MainWindowTitle -eq "Rusty's Retirement" } | Select-Object -First 1
if (-not $p) { Write-Error "Game not running"; exit 1 }
[void][W]::SetForegroundWindow($p.MainWindowHandle)
Start-Sleep -Milliseconds 600
$r = New-Object W+RECT
[void][W]::GetWindowRect($p.MainWindowHandle, [ref]$r)
$w,$h = $r.R-$r.L, $r.B-$r.T
$b = New-Object Drawing.Bitmap $w,$h
$g = [Drawing.Graphics]::FromImage($b)
$g.CopyFromScreen($r.L,$r.T,0,0,[Drawing.Size]::new($w,$h))
$out = Join-Path $PSScriptRoot "game-live.png"
$b.Save($out)
$g.Dispose(); $b.Dispose()
Write-Output "OK $out ${w}x${h} pos=$($r.L),$($r.T)"

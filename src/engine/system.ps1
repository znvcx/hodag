# Tout ce qui touche à Windows lui-même. JSON en UTF-8 sur l'entrée et la sortie standard.
# Ce fichier garde son BOM : sans lui, PowerShell 5.1 lirait mal les accents.
#   snapshot  lit l'état actuel        apply  applique des réglages
#   restore   remet un état lu avant   monitors  liste les écrans
#   extras    lit le pointeur et l'écran de verrouillage, au moment où on les demande
param([Parameter(Mandatory)][ValidateSet('monitors', 'snapshot', 'apply', 'restore', 'extras')][string]$Action)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
namespace Riz {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IDesktopWallpaper {
    void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string id, [MarshalAs(UnmanagedType.LPWStr)] string path);
    [return: MarshalAs(UnmanagedType.LPWStr)] string GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string id);
    [return: MarshalAs(UnmanagedType.LPWStr)] string GetMonitorDevicePathAt(uint i);
    uint GetMonitorDevicePathCount();
    RECT GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string id);
    void SetBackgroundColor(uint c);
    uint GetBackgroundColor();
    void SetPosition(int p);
    int GetPosition();
  }
  [ComImport, Guid("C2CF3110-460E-4fc1-B9D0-8A1C0C9CC4BD")] class DesktopWallpaper { }
  public class Mon { public string id; public int x, y, w, h; public string wallpaper; }
  [StructLayout(LayoutKind.Sequential)] struct ABD { public int size; public IntPtr hwnd; public uint msg, edge; public RECT rc; public IntPtr lParam; }
  public static class Win {
    [DllImport("shell32")] static extern IntPtr SHAppBarMessage(uint m, ref ABD d);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, string l, uint f, uint t, out IntPtr r);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint a, uint b, string c, uint d);
    [DllImport("gdi32", CharSet = CharSet.Unicode)] static extern int AddFontResourceEx(string f, uint a, IntPtr p);
    [DllImport("gdi32", CharSet = CharSet.Unicode)] static extern bool RemoveFontResourceEx(string f, uint a, IntPtr p);
    [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    public static void Dpi() { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
    static IDesktopWallpaper W() { return (IDesktopWallpaper)new DesktopWallpaper(); }
    public static List<Mon> Monitors() {
      var w = W(); var l = new List<Mon>();
      for (uint i = 0; i < w.GetMonitorDevicePathCount(); i++) {
        try {
          var id = w.GetMonitorDevicePathAt(i); var r = w.GetMonitorRECT(id);
          if (r.R <= r.L) continue;
          string p = ""; try { p = w.GetWallpaper(id); } catch { }
          l.Add(new Mon { id = id, x = r.L, y = r.T, w = r.R - r.L, h = r.B - r.T, wallpaper = p });
        } catch { }   // écran débranché : Windows garde son entrée
      }
      return l;
    }
    public static int Position() { return W().GetPosition(); }
    public static void Position(int p) { W().SetPosition(p); }
    public static void Wallpaper(string id, string path) { W().SetWallpaper(id, path); }
    public static void NoWallpaper() { SystemParametersInfo(0x14, 0, "", 3); }
    public static int Taskbar() { var d = new ABD(); d.size = Marshal.SizeOf(d); return (int)SHAppBarMessage(4, ref d); }
    public static void Taskbar(int state) {
      var d = new ABD(); d.size = Marshal.SizeOf(d); d.hwnd = FindWindow("Shell_TrayWnd", null); d.lParam = new IntPtr(state); SHAppBarMessage(10, ref d);
    }
    static IntPtr View() {
      IntPtr v = FindWindowEx(FindWindow("Progman", null), IntPtr.Zero, "SHELLDLL_DefView", null), w = IntPtr.Zero;
      while (v == IntPtr.Zero && (w = FindWindowEx(IntPtr.Zero, w, "WorkerW", null)) != IntPtr.Zero) v = FindWindowEx(w, IntPtr.Zero, "SHELLDLL_DefView", null);
      return v;
    }
    public static bool IconsHidden() {
      var v = View(); if (v == IntPtr.Zero) return false;
      return !IsWindowVisible(FindWindowEx(v, IntPtr.Zero, "SysListView32", null));
    }
    // 0x7402 : la commande « Afficher les éléments du Bureau » du clic droit.
    public static void ToggleIcons() { IntPtr r; SendMessageTimeout(View(), 0x111, new IntPtr(0x7402), null, 2, 2000, out r); }
    public static void ColorsChanged() {
      IntPtr r;
      foreach (var s in new[] { "ImmersiveColorSet", "WindowsThemeElement" }) SendMessageTimeout(new IntPtr(0xffff), 0x1A, IntPtr.Zero, s, 2, 1000, out r);
    }
    // 0x57 : relire les pointeurs du registre. 0x2029 : leur taille, que Windows oublie sinon.
    [DllImport("user32", EntryPoint = "SystemParametersInfoW")] static extern bool Spi(uint a, uint b, IntPtr c, uint d);
    public static void Cursors(int size) { Spi(0x57, 0, IntPtr.Zero, 2); if (size > 32) Spi(0x2029, 0, new IntPtr(size), 1); }
    public static void Font(string f, bool add) {
      IntPtr r;
      if (add) AddFontResourceEx(f, 0, IntPtr.Zero); else RemoveFontResourceEx(f, 0, IntPtr.Zero);
      SendMessageTimeout(new IntPtr(0xffff), 0x1D, IntPtr.Zero, null, 2, 500, out r);
    }
  }
}
'@
[Riz.Win]::Dpi()

$Registry = @(
  @('HKCU:\Software\Microsoft\Windows\DWM', 'AccentColor'), @('HKCU:\Software\Microsoft\Windows\DWM', 'ColorizationColor'), @('HKCU:\Software\Microsoft\Windows\DWM', 'ColorizationAfterglow'),
  @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent', 'AccentColorMenu'), @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent', 'StartColorMenu'), @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Accent', 'AccentPalette'),
  @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize', 'AppsUseLightTheme'), @('HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize', 'SystemUsesLightTheme'),
  @('HKCU:\Control Panel\Desktop', 'AutoColorization')
)
$FontKey = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'

function Get-Reg($path, $name) {
  $k = Get-Item -LiteralPath $path -ErrorAction SilentlyContinue
  if (-not $k -or $k.GetValueNames() -notcontains $name) { return @{ path = $path; name = $name; exists = $false } }
  $v = $k.GetValue($name); if ($v -is [byte[]]) { $v = [Convert]::ToBase64String($v) }
  @{ path = $path; name = $name; exists = $true; kind = [string]$k.GetValueKind($name); value = $v }
}
function Set-Reg($e) {
  if (-not $e.exists) { Remove-ItemProperty -LiteralPath $e.path -Name $e.name -ErrorAction SilentlyContinue; return }
  $v = $e.value; if ($e.kind -eq 'Binary') { $v = [Convert]::FromBase64String($v) }
  if (-not (Test-Path -LiteralPath $e.path)) { New-Item -Path $e.path -Force | Out-Null }
  New-ItemProperty -LiteralPath $e.path -Name $e.name -PropertyType $e.kind -Value $v -Force | Out-Null
}
function Snapshot {
  $bg = Get-Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Wallpapers' 'BackgroundType'
  @{
    monitors = @([Riz.Win]::Monitors()); position = [Riz.Win]::Position(); backgroundType = $bg.value
    taskbar = [Riz.Win]::Taskbar(); iconsHidden = [Riz.Win]::IconsHidden()
    registry = @($Registry | ForEach-Object { Get-Reg $_[0] $_[1] })
  }
}
function Set-Taskbar([int]$state) { if ([Riz.Win]::Taskbar() -ne $state) { [Riz.Win]::Taskbar($state) } }
function Set-Icons([bool]$hidden) { if ([Riz.Win]::IconsHidden() -ne $hidden) { [Riz.Win]::ToggleIcons() } }

# La valeur sans nom est celle du modèle choisi : PowerShell ne sait pas l'écrire, .NET si.
$CursorRoles = 'Arrow', 'Help', 'AppStarting', 'Wait', 'Crosshair', 'IBeam', 'NWPen', 'No', 'SizeNS', 'SizeWE', 'SizeNWSE', 'SizeNESW', 'SizeAll', 'UpArrow', 'Hand', '', 'Scheme Source'
function Get-Cursors {
  $k = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Control Panel\Cursors')
  try {
    foreach ($n in $CursorRoles) {
      if ($k -and $k.GetValueNames() -contains $n) { @{ name = $n; exists = $true; kind = [string]$k.GetValueKind($n); value = $k.GetValue($n, $null, 'DoNotExpandEnvironmentNames') } }
      else { @{ name = $n; exists = $false } }
    }
  } finally { if ($k) { $k.Close() } }
}
function Set-Cursors($values) {
  $k = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey('Control Panel\Cursors')
  try {
    foreach ($v in $values) { if ($v.exists) { $k.SetValue($v.name, $v.value, $v.kind) } else { $k.DeleteValue($v.name, $false) } }
    $size = [int]$k.GetValue('CursorBaseSize', 32)
  } finally { $k.Close() }
  [Riz.Win]::Cursors($size)
}
function Open-Lock {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.System.UserProfile.LockScreen, Windows.System.UserProfile, ContentType = WindowsRuntime]
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
}
# `$base` : le chemin sans extension, choisie d'après le contenu.
function Save-Lock($base) {
  Open-Lock
  $in = [IO.WindowsRuntimeStreamExtensions]::AsStreamForRead([Windows.System.UserProfile.LockScreen]::GetImageStream())
  $m = New-Object IO.MemoryStream
  try { $in.CopyTo($m) } finally { $in.Close() }
  $bytes = $m.ToArray()
  if ($bytes.Length -lt 4) { throw 'image actuelle illisible' }
  $file = $base + $(if ($bytes[0] -eq 0x89) { '.png' } elseif ($bytes[0] -eq 0x42) { '.bmp' } else { '.jpg' })
  [IO.File]::WriteAllBytes($file, $bytes)
  $mode = if ((Get-Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager' 'RotatingLockScreenEnabled').value -eq 1) { 'spotlight' }
    elseif ((Get-Reg 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Lock Screen' 'SlideshowEnabled').value -eq 1) { 'slideshow' } else { 'image' }
  @{ file = $file; mode = $mode }
}
function Set-Lock($file) {
  Open-Lock
  $as = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
  $typed = ($as | Where-Object { $_.IsGenericMethod -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0].MakeGenericMethod([Windows.Storage.StorageFile])
  $plain = @($as | Where-Object { -not $_.IsGenericMethod })[0]
  $open = $typed.Invoke($null, @([Windows.Storage.StorageFile]::GetFileFromPathAsync([IO.Path]::GetFullPath($file))))
  if (-not $open.Wait(10000)) { throw 'Windows ne répond pas' }
  $done = $plain.Invoke($null, @([Windows.System.UserProfile.LockScreen]::SetImageFileAsync($open.Result)))
  if (-not $done.Wait(15000)) { throw 'Windows ne répond pas' }
}

function New-Link($file, $exe, $arguments, $folder) {
  $l = (New-Object -ComObject WScript.Shell).CreateShortcut($file)
  $l.TargetPath = $exe; $l.Arguments = $arguments; if ($folder) { $l.WorkingDirectory = $folder }; $l.Save()
}

$result = @{ ok = $true; warnings = @() }
function Try-Step($label, [scriptblock]$body) {
  try { & $body } catch { $script:result.warnings += "$label : $($_.Exception.GetBaseException().Message)" }
}
$data = (New-Object IO.StreamReader([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
$Shortcut = Join-Path ([Environment]::GetFolderPath('Startup')) $(if ($data.shortcut) { $data.shortcut } else { 'Hodag.lnk' })
$ShortcutFond = Join-Path ([Environment]::GetFolderPath('Startup')) $(if ($data.shortcutFond) { $data.shortcutFond } else { 'Hodag fond.lnk' })
$ActionsDir = Join-Path ([Environment]::GetFolderPath('Programs')) $(if ($data.actionsDir) { $data.actionsDir } else { 'Hodag - actions' })

$null = . { switch ($Action) { # rien d'autre que la réponse ne doit sortir
  'monitors' { $result.monitors = @([Riz.Win]::Monitors()) }
  'snapshot' { $result.snapshot = Snapshot }
  'extras' {
    if ($data.cursor) { Try-Step 'Pointeur de souris' { $script:result.cursor = @(Get-Cursors) } }
    if ($data.lock) { Try-Step 'Écran de verrouillage' { $script:result.lock = Save-Lock $data.lock } }
  }
  'apply' {
    if ($data.fonts) { Try-Step 'Polices' {
      $dir = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'
      New-Item -ItemType Directory -Force $dir | Out-Null
      if (-not (Test-Path $FontKey)) { New-Item -Path $FontKey -Force | Out-Null }
      $new = @()
      foreach ($f in $data.fonts) {
        $dest = Join-Path $dir (Split-Path $f.file -Leaf)
        if (-not (Test-Path -LiteralPath $dest)) { Copy-Item -LiteralPath $f.file $dest; $new += @{ name = $f.name; file = $dest } }
        # Déjà inscrite : Windows l'a chargée à l'ouverture de session. La recharger ferait tout redessiner à toutes les applis.
        if ((Get-Reg $FontKey $f.name).value -ne $dest) {
          New-ItemProperty -LiteralPath $FontKey -Name $f.name -Value $dest -PropertyType String -Force | Out-Null
          [Riz.Win]::Font($dest, $true)
        }
      }
      $script:result.fontsAdded = @($new)
    } }
    if ($data.wallpapers) { Try-Step "Fond d’écran" {
      foreach ($w in $data.wallpapers) { [Riz.Win]::Wallpaper($w.id, $w.file) }
      [Riz.Win]::Position(4)
    } }
    if ($data.registry) { Try-Step 'Couleurs de Windows' {
      $changed = @($data.registry | Where-Object { $now = Get-Reg $_.path $_.name; $now.exists -ne $_.exists -or [string]$now.value -ne [string]$_.value })
      if ($changed.Count) { $changed | ForEach-Object { Set-Reg $_ }; [Riz.Win]::ColorsChanged() }
    } }
    if ($data.cursor) { Try-Step 'Pointeur de souris' { Set-Cursors $data.cursor } }
    if ($data.lock) { Try-Step 'Écran de verrouillage' { Set-Lock $data.lock.file } }
    if ($null -ne $data.taskbar) { Try-Step 'Barre des tâches' { Set-Taskbar $data.taskbar } }
    if ($null -ne $data.iconsHidden) { Try-Step 'Icônes du bureau' { Set-Icons $data.iconsHidden } }
    if ($data.links) { Try-Step 'Boutons Configurer et Raccourcis' {
      foreach ($s in $data.links) { New-Link $s.file $s.exe $s.args (Split-Path $s.exe) }
    } }
    if ($null -ne $data.actions) { Try-Step 'Actions de la barre magique' {
      if (@($data.actions).Count) { New-Item -ItemType Directory -Force $ActionsDir | Out-Null }
      $names = @($data.actions | ForEach-Object { "$($_.name).lnk" })
      if (Test-Path -LiteralPath $ActionsDir) { Get-ChildItem -LiteralPath $ActionsDir -Filter *.lnk | Where-Object { $names -notcontains $_.Name } | Remove-Item -Force }
      foreach ($a in $data.actions) {
        $file = Join-Path $ActionsDir "$($a.name).lnk"
        if (Test-Path -LiteralPath $file) { continue } # la barre surveille ce dossier : ne rien réécrire pour rien
        $tmp = Join-Path $env:TEMP 'hodag-action.lnk'
        New-Link $tmp ([Environment]::ExpandEnvironmentVariables($a.exe)) ([Environment]::ExpandEnvironmentVariables($a.args))
        Move-Item -LiteralPath $tmp $file -Force
      }
      if (-not $names.Count -and (Test-Path -LiteralPath $ActionsDir) -and -not (Get-ChildItem -LiteralPath $ActionsDir -Force)) { Remove-Item -LiteralPath $ActionsDir }
    } }
    if ($null -ne $data.autostart) { Try-Step 'Démarrage automatique' {
      # Un raccourci et non la clé Run : GlazeWM ne se lance que par le shell.
      if ($data.autostart) {
        New-Link $Shortcut $data.autostart '' (Split-Path $data.autostart)
      } elseif (Test-Path -LiteralPath $Shortcut) { Remove-Item -LiteralPath $Shortcut -Force }
      if ($data.autostartFond) {
        New-Link $ShortcutFond $data.autostartFond.exe $data.autostartFond.args (Split-Path $data.autostartFond.exe)
      } elseif (Test-Path -LiteralPath $ShortcutFond) { Remove-Item -LiteralPath $ShortcutFond -Force }
    } }
  }
  'restore' {
    Try-Step 'Démarrage automatique' { foreach ($s in $Shortcut, $ShortcutFond) { if (Test-Path -LiteralPath $s) { Remove-Item -LiteralPath $s -Force } } }
    Try-Step 'Actions de la barre magique' {
      if (Test-Path -LiteralPath $ActionsDir) {
        Get-ChildItem -LiteralPath $ActionsDir -Filter *.lnk | Remove-Item -Force
        if (-not (Get-ChildItem -LiteralPath $ActionsDir -Force)) { Remove-Item -LiteralPath $ActionsDir }
      }
    }
    Try-Step "Fond d’écran" {
      $with = @($data.monitors | Where-Object { $_.wallpaper -and (Test-Path -LiteralPath $_.wallpaper) })
      if ($with.Count) {
        $now = @([Riz.Win]::Monitors() | ForEach-Object { $_.id })
        [Riz.Win]::Position([int]$data.position)
        foreach ($m in $with) { if ($now -contains $m.id) { [Riz.Win]::Wallpaper($m.id, $m.wallpaper) } }
      } else { [Riz.Win]::NoWallpaper() }
    }
    Try-Step 'Couleurs de Windows' { $data.registry | ForEach-Object { Set-Reg $_ }; [Riz.Win]::ColorsChanged() }
    if ($data.cursor) { Try-Step 'Pointeur de souris' { Set-Cursors $data.cursor } }
    if ($data.lock -and (Test-Path -LiteralPath $data.lock.file)) { Try-Step 'Écran de verrouillage' { Set-Lock $data.lock.file } }
    Try-Step 'Barre des tâches' { Set-Taskbar $data.taskbar }
    Try-Step 'Icônes du bureau' { Set-Icons $data.iconsHidden }
    if ($data.fontsAdded) { Try-Step 'Polices' {
      foreach ($f in $data.fontsAdded) {
        [Riz.Win]::Font($f.file, $false)
        Remove-ItemProperty -LiteralPath $FontKey -Name $f.name -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $f.file -Force -ErrorAction SilentlyContinue   # encore ouverte par une appli : Windows la garde, sans gravité
      }
    } }
  }
} }
$bytes = [Text.Encoding]::UTF8.GetBytes(($result | ConvertTo-Json -Depth 8 -Compress))
$stdout = [Console]::OpenStandardOutput(); $stdout.Write($bytes, 0, $bytes.Length); $stdout.Flush()

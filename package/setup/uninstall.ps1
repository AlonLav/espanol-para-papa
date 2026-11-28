# =====================================================================
#  Espanol para Papa - uninstall: removes the app copy and its shortcuts.
#  It does not remove Windows voices, and it does not touch the learning progress saved inside Chrome.
# =====================================================================
$ErrorActionPreference = 'Continue'
Add-Type -AssemblyName System.Windows.Forms
$opts = ([System.Windows.Forms.MessageBoxOptions]::RtlReading -bor [System.Windows.Forms.MessageBoxOptions]::RightAlign)
$r = [System.Windows.Forms.MessageBox]::Show("להסיר את האפליקציה 'ספרדית לאבא' ואת הקיצורים?`n`nההתקדמות בלימוד שמורה בכרום (ובחשבון הגוגל אם חיברת) ולא תימחק. כדאי לשמור גיבוי מתוך האפליקציה לפני כן.", 'ספרדית לאבא', 'YesNo', 'Question', 'Button2', $opts)
if ("$r" -ne 'Yes') { exit 0 }
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  foreach ($name in @('ספרדית לאבא.lnk', 'Espanol para Papa.lnk', 'ספרדית לאבא (בלי אינטרנט).lnk')) { Remove-Item -LiteralPath (Join-Path $dir $name) -ErrorAction SilentlyContinue }
}
$Dest = Join-Path $env:LOCALAPPDATA 'EspanolParaPapa'
Remove-Item -LiteralPath (Join-Path $Dest 'espanol-para-papa.html') -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path $Dest 'voices-result.txt') -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path $Dest 'logo.ico') -ErrorAction SilentlyContinue
foreach ($d in @('audio', 'piper')) { Remove-Item -LiteralPath (Join-Path $Dest $d) -Recurse -Force -ErrorAction SilentlyContinue }
Get-ChildItem -LiteralPath $Dest -Filter 'piper-*.txt' -ErrorAction SilentlyContinue | Remove-Item -ErrorAction SilentlyContinue
[System.Windows.Forms.MessageBox]::Show('האפליקציה הוסרה.', 'ספרדית לאבא', 'OK', 'Information', 'Button1', $opts) | Out-Null

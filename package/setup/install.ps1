# =====================================================================
#  Espanol para Papa - installer / updater (readable, no hidden steps)
#  What it does:
#   1. Creates "ספרדית לאבא" shortcuts (Desktop + Start menu) that open the app in its own Chrome window.
#      The app lives at its website, so it updates by itself and can sync with the phone through your Google account.
#   2. Keeps an offline copy too: Start menu > "ספרדית לאבא (בלי אינטרנט)".
#   3. With your approval (Windows admin prompt), asks Windows Update to add the official Microsoft
#      Spanish (Mexico, Spain) and Hebrew text-to-speech voices.
#  What it does NOT do: no services, no scheduled tasks, no firewall or network changes, no remote access,
#  no passwords or keys, nothing sent anywhere by this installer.
# =====================================================================
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$Title = 'ספרדית לאבא'
function Msg([string]$Text, [string]$Buttons = 'OK', [string]$Icon = 'Information') {
  return [System.Windows.Forms.MessageBox]::Show($Text, $Title,
    [System.Windows.Forms.MessageBoxButtons]$Buttons, [System.Windows.Forms.MessageBoxIcon]$Icon,
    [System.Windows.Forms.MessageBoxDefaultButton]::Button1,
    ([System.Windows.Forms.MessageBoxOptions]::RtlReading -bor [System.Windows.Forms.MessageBoxOptions]::RightAlign))
}

try {
  $Root = Split-Path -Parent $PSScriptRoot
  $Src = Join-Path $Root 'app\espanol-para-papa.html'
  if (-not (Test-Path -LiteralPath $Src)) {
    Msg "לא נמצא קובץ האפליקציה.`n`nלחץ על קובץ ה-ZIP בכפתור הימני ← 'חלץ הכול', ואז הפעל שוב את INSTALL מתוך התיקייה שחולצה." 'OK' 'Error' | Out-Null
    exit 1
  }

  # ---- 1. copy the app ----
  $Dest = Join-Path $env:LOCALAPPDATA 'EspanolParaPapa'
  New-Item -ItemType Directory -Force -Path $Dest | Out-Null
  $App = Join-Path $Dest 'espanol-para-papa.html'
  $Updating = Test-Path -LiteralPath $App
  Copy-Item -LiteralPath $Src -Destination $App -Force
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'uninstall.ps1') -Destination (Join-Path $Dest 'uninstall.ps1') -Force
  $IconSrc = Join-Path $Root 'app\logo.ico'
  $Icon = Join-Path $Dest 'logo.ico'
  if (Test-Path -LiteralPath $IconSrc) { Copy-Item -LiteralPath $IconSrc -Destination $Icon -Force }
  Write-Host "App copied to $App"

  # ---- 2. find Google Chrome ----
  $Chrome = $null
  foreach ($k in @('HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
                   'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
                   'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe')) {
    try { $p = (Get-ItemProperty -Path $k -ErrorAction Stop).'(default)'; if ($p -and (Test-Path -LiteralPath $p)) { $Chrome = $p; break } } catch { }
  }
  if (-not $Chrome) {
    foreach ($p in @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
                     "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
                     "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")) {
      if ($p -and (Test-Path -LiteralPath $p)) { $Chrome = $p; break }
    }
  }
  if (-not $Chrome) {
    $r = Msg "לא נמצא Google Chrome במחשב. האפליקציה עובדת הכי טוב בכרום (הקראה, מיקרופון וזיהוי דיבור).`n`nלפתוח את דף ההורדה הרשמי של כרום? (אחרי ההתקנה של כרום, הפעל שוב את INSTALL)" 'YesNo' 'Warning'
    if ($r -eq 'Yes') { Start-Process 'https://www.google.com/chrome/' }
  }
  $Site = 'https://alonlav.github.io/espanol-para-papa-web/'
  $Offline = ([System.Uri]$App).AbsoluteUri

  # ---- 3. shortcuts: the main one opens the website as an app window; the offline copy is in the Start menu ----
  $Shell = New-Object -ComObject WScript.Shell
  function Make-Link([string]$dir, [string]$name, [string]$target, [string]$args1) {
    $lnk = $Shell.CreateShortcut((Join-Path $dir $name))
    $lnk.TargetPath = $target; if ($args1) { $lnk.Arguments = $args1 }
    if (Test-Path -LiteralPath $Icon) { $lnk.IconLocation = "$Icon,0" }
    $lnk.WorkingDirectory = $Dest; $lnk.Description = 'Español para Papá - ספרדית לאבא'; $lnk.Save()
  }
  foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    if (-not $dir) { continue }
    Remove-Item -LiteralPath (Join-Path $dir 'Espanol para Papa.lnk') -ErrorAction SilentlyContinue
    try {
      if ($Chrome) { Make-Link $dir 'ספרדית לאבא.lnk' $Chrome ('--app="' + $Site + '"') }
      else { Make-Link $dir 'ספרדית לאבא.lnk' 'explorer.exe' ('"' + $Site + '"') }
    } catch { Write-Host "Shortcut failed in $dir" }
  }
  try {
    $prog = [Environment]::GetFolderPath('Programs')
    if ($Chrome) { Make-Link $prog 'ספרדית לאבא (בלי אינטרנט).lnk' $Chrome ('"' + $Offline + '"') } else { Make-Link $prog 'ספרדית לאבא (בלי אינטרנט).lnk' $App '' }
  } catch { }
  Write-Host 'Shortcuts created.'

  # ---- 4. Windows voices (optional, needs admin approval + internet) ----
  $VoiceNote = ''
  $r = Msg "להתקין עכשיו את הקולות הרשמיים של Windows?`n`n• ספרדית (מקסיקו) וספרדית (ספרד): הקראה ברורה במחשב`n• עברית: לשיעורי השמע`n`nדרוש חיבור לאינטרנט. Windows יבקש אישור מנהל, וזה יכול לקחת כמה דקות.`n(אם כבר מותקן, זה יסתיים מהר)" 'YesNo' 'Question'
  if ($r -eq 'Yes') {
    $Out = Join-Path $Dest 'voices-result.txt'
    Remove-Item -LiteralPath $Out -ErrorAction SilentlyContinue
    try {
      $args1 = '-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $PSScriptRoot 'voices.ps1') + '" -Out "' + $Out + '"'
      Start-Process -FilePath 'powershell.exe' -ArgumentList $args1 -Verb RunAs -Wait
      if (Test-Path -LiteralPath $Out) {
        $res = Get-Content -LiteralPath $Out -Encoding UTF8
        $ok = @($res | Where-Object { $_ -like 'OK*' }).Count
        $bad = @($res | Where-Object { $_ -like 'FAIL*' -or $_ -like 'MISSING*' }).Count
        if ($bad -eq 0) { $VoiceNote = "הקולות מוכנים ($ok מתוך 3)." }
        else { $VoiceNote = "חלק מהקולות לא הותקנו ($bad). אפשר להתקין ידנית: הגדרות ← זמן ושפה ← שפה ואזור ← הוסף שפה. מסך ההכנה באפליקציה מסביר." }
      } else { $VoiceNote = 'התקנת הקולות לא הושלמה. אפשר להשלים דרך מסך ההכנה באפליקציה.' }
    } catch { $VoiceNote = 'התקנת הקולות בוטלה (לא אושרה הרשאת מנהל). אפשר להפעיל שוב את INSTALL מתי שרוצים.' }
    # Chrome only sees newly installed voices after a full restart
    if ($Chrome -and (Get-Process -Name chrome -ErrorAction SilentlyContinue)) {
      Msg "כדי שכרום יכיר את הקולות החדשים, צריך לסגור את כל חלונות כרום.`n`nסגור עכשיו את כרום (כל החלונות), ואז לחץ אישור." 'OK' 'Information' | Out-Null
    }
  }

  # ---- 5. open the app ----
  if ($Chrome) { Start-Process -FilePath $Chrome -ArgumentList ('--app="' + $Site + '"') } else { Start-Process $Site }
  $done = if ($Updating) { 'העדכון הותקן.' } else { 'ההתקנה הסתיימה.' }
  Msg "$done`n$VoiceNote`n`nהאפליקציה נפתחת עכשיו בחלון משלה.`nבפעם הראשונה: במסך 'סנכרון' לחץ 'התחבר עם גוגל', עם אותו חשבון גוגל שמחובר בטלפון. מאז ההתקדמות עוברת לבד.`n`nבפעם הבאה: לחיצה כפולה על 'ספרדית לאבא' בשולחן העבודה.`n`nאם למדת בגרסה הקודמת במחשב: פתח מתפריט התחל את 'ספרדית לאבא (בלי אינטרנט)', שמור גיבוי לקובץ (במסך ההתקדמות), ואז באפליקציה החדשה: סנכרון ← קבל ← בחר את הקובץ." 'OK' 'Information' | Out-Null
  exit 0
}
catch {
  Msg ("משהו השתבש בהתקנה:`n" + $_.Exception.Message + "`n`nאפשר גם פשוט לפתוח בכרום את הכתובת: https://alonlav.github.io/espanol-para-papa-web/") 'OK' 'Error' | Out-Null
  exit 1
}

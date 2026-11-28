# =====================================================================
#  Espanol para Papa - installer / updater (readable, no hidden steps)
#  What it does:
#   1. Copies the app (one HTML file) to %LOCALAPPDATA%\EspanolParaPapa  (current user only)
#   2. Creates "ספרדית לאבא" shortcuts on the Desktop and in the Start menu that open the app in Google Chrome
#   3. With your approval (Windows admin prompt), asks Windows Update to add the official Microsoft
#      Spanish (Mexico, Spain) and Hebrew text-to-speech voices
#   4. Optional, with your approval: downloads Piper (open-source offline speech engine) and a natural
#      Spanish (Spain) voice, and pre-records every phrase of the app into the 'audio' folder
#   5. Opens the app on its first-time setup page (microphone + Chrome speech-recognition pack)
#  What it does NOT do: no services, no scheduled tasks, no firewall or network changes, no remote access,
#  no accounts, no passwords or keys, nothing sent anywhere.
#  Downloads (only if you approve): github.com/rhasspy/piper and huggingface.co/rhasspy/piper-voices. Learning progress stays inside Chrome on this PC.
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
  $Uri = ([System.Uri]$App).AbsoluteUri
  $AudioDirEarly = Join-Path $Dest 'audio'
  if (@(Get-ChildItem -LiteralPath $AudioDirEarly -Filter *.wav -ErrorAction SilentlyContinue).Count -gt 0) { $Uri = $Uri + '?audio=1' }

  # ---- 3. shortcuts (Desktop + Start menu) ----
  $Shell = New-Object -ComObject WScript.Shell
  foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
    if (-not $dir) { continue }
    foreach ($name in @('ספרדית לאבא.lnk', 'Espanol para Papa.lnk')) {
      try {
        $lnk = $Shell.CreateShortcut((Join-Path $dir $name))
        if ($Chrome) { $lnk.TargetPath = $Chrome; $lnk.Arguments = '"' + $Uri + '"'; $lnk.IconLocation = "$Chrome,0" }
        else { $lnk.TargetPath = $App }
        if (Test-Path -LiteralPath $Icon) { $lnk.IconLocation = "$Icon,0" }
        $lnk.WorkingDirectory = $Dest
        $lnk.Description = 'Español para Papá - ספרדית לאבא'
        $lnk.Save()
        break
      } catch { Write-Host "Shortcut name '$name' failed, trying another name." }
    }
  }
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

  # ---- 5. natural recorded Spanish (Spain) voice: Piper, open-source text-to-speech that runs offline on this PC ----
  $AudioDir = Join-Path $Dest 'audio'
  $List = Join-Path $Root 'app\audio-list.jsonl'
  $AudioNote = ''
  if (Test-Path -LiteralPath $List) {
    $all = [System.IO.File]::ReadAllLines($List, [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() }
    New-Item -ItemType Directory -Force -Path $AudioDir | Out-Null
    $todo = @($all | Where-Object { $_ -match '"output_file":\s*"audio/([0-9a-f]{8})\.wav"' -and -not (Test-Path -LiteralPath (Join-Path $AudioDir ($Matches[1] + '.wav'))) })
    if ($todo.Count -gt 0) {
      $first = -not (Test-Path -LiteralPath (Join-Path $Dest 'piper\piper.exe'))
      $q = if ($first) { "להוסיף לאפליקציה קול ספרדי טבעי מספרד?`n`n• הורדה חד-פעמית של כ-90MB: מנוע הדיבור הפתוח Piper וקול ספרדי (ספרד).`n• אחר כך המחשב מקליט את כל $($todo.Count) הביטויים (בערך 5–15 דקות).`n• מאותו רגע הקול עובד בלי אינטרנט, וכלום לא נשלח לשום מקום.`n`nאפשר לדלג ולהשתמש בקול של Windows." } else { "יש $($todo.Count) ביטויים חדשים בגרסה הזאת. להקליט אותם עכשיו בקול הספרדי הטבעי? (כמה דקות, בלי אינטרנט)" }
      if ((Msg $q 'YesNo' 'Question') -eq 'Yes') {
        try {
          $ProgressPreference = 'SilentlyContinue'
          [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
          $Exe = Join-Path $Dest 'piper\piper.exe'
          if (-not (Test-Path -LiteralPath $Exe)) {
            Write-Host 'Downloading the Piper speech engine (open source)...'
            $zip = Join-Path $env:TEMP 'piper_windows_amd64.zip'
            Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip' -OutFile $zip
            Expand-Archive -LiteralPath $zip -DestinationPath $Dest -Force
            Remove-Item -LiteralPath $zip -ErrorAction SilentlyContinue
          }
          if (-not (Test-Path -LiteralPath $Exe)) { $f = Get-ChildItem -LiteralPath $Dest -Recurse -Filter 'piper.exe' -ErrorAction SilentlyContinue | Select-Object -First 1; if ($f) { $Exe = $f.FullName } }
          $VoiceDir = Join-Path $Dest 'piper\voices'
          New-Item -ItemType Directory -Force -Path $VoiceDir | Out-Null
          $Model = Join-Path $VoiceDir 'es_ES-davefx-medium.onnx'
          $Base = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx'
          if (-not (Test-Path -LiteralPath $Model)) {
            Write-Host 'Downloading the Spanish (Spain) voice...'
            Invoke-WebRequest -UseBasicParsing -Uri ($Base + '.json') -OutFile ($Model + '.json')
            Invoke-WebRequest -UseBasicParsing -Uri $Base -OutFile ($Model + '.part')
            Move-Item -LiteralPath ($Model + '.part') -Destination $Model -Force
          }
          if (-not (Test-Path -LiteralPath $Exe)) { throw 'piper.exe was not found after download.' }
          $In = Join-Path $Dest 'audio-todo.jsonl'
          [System.IO.File]::WriteAllLines($In, [string[]]$todo, (New-Object System.Text.UTF8Encoding $false))
          Write-Host "Recording $($todo.Count) phrases with the natural Spanish voice. Please wait..."
          $Log = Join-Path $Dest 'piper-log.txt'
          $pr = Start-Process -FilePath $Exe -ArgumentList ('--model "' + $Model + '" --json-input --length_scale 1.08 --sentence_silence 0.15') `
                -WorkingDirectory $Dest -RedirectStandardInput $In -RedirectStandardError $Log -RedirectStandardOutput (Join-Path $Dest 'piper-out.txt') -NoNewWindow -PassThru
          $total = $all.Count
          while (-not $pr.HasExited) {
            $n = @(Get-ChildItem -LiteralPath $AudioDir -Filter *.wav -ErrorAction SilentlyContinue).Count
            Write-Host ("`r  {0} / {1}" -f $n, $total) -NoNewline
            Start-Sleep -Seconds 2
          }
          Write-Host ''
          Remove-Item -LiteralPath $In -ErrorAction SilentlyContinue
          $n = @(Get-ChildItem -LiteralPath $AudioDir -Filter *.wav -ErrorAction SilentlyContinue).Count
          if ($n -ge [Math]::Floor($total * 0.9)) { $AudioNote = "הקול הספרדי הטבעי מוכן ($n ביטויים)." }
          else { $AudioNote = "הוקלטו $n מתוך $total ביטויים. אפשר להריץ שוב את INSTALL כדי להשלים. (פרטים: piper-log.txt)" }
        } catch {
          $AudioNote = 'הקול הטבעי לא הותקן (' + $_.Exception.Message + '). האפליקציה תשתמש בקול של Windows. אפשר לנסות שוב מאוחר יותר עם INSTALL.'
        }
      }
    } else { $AudioNote = 'הקול הספרדי הטבעי כבר מותקן.' }
  }

  # ---- 6. open the app on its setup page (and refresh shortcuts if the natural voice was just added) ----
  if (-not $Uri.Contains('?audio=1') -and @(Get-ChildItem -LiteralPath $AudioDir -Filter *.wav -ErrorAction SilentlyContinue).Count -gt 0) {
    $Uri = $Uri + '?audio=1'
    foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
      foreach ($name in @('ספרדית לאבא.lnk', 'Espanol para Papa.lnk')) {
        $path = Join-Path $dir $name
        if ($Chrome -and (Test-Path -LiteralPath $path)) { try { $l = $Shell.CreateShortcut($path); $l.Arguments = '"' + $Uri + '"'; $l.Save() } catch { } }
      }
    }
  }
  $Open = $Uri + '#/setup'
  if ($Chrome) { Start-Process -FilePath $Chrome -ArgumentList ('"' + $Open + '"') } else { Start-Process -FilePath $App }

  $done = if ($Updating) { 'העדכון הותקן. ההתקדמות נשמרה.' } else { 'ההתקנה הסתיימה.' }
  Msg "$done`n`n$VoiceNote`n$AudioNote`n`nהאפליקציה נפתחת עכשיו במסך 'הכנה ראשונה': שם מאשרים מיקרופון ומורידים את חבילת זיהוי הדיבור של כרום.`n`nבפעם הבאה: לחיצה כפולה על 'ספרדית לאבא' בשולחן העבודה." 'OK' 'Information' | Out-Null
  exit 0
}
catch {
  Msg ("משהו השתבש בהתקנה:`n" + $_.Exception.Message + "`n`nאפשר גם פשוט לפתוח את הקובץ app\espanol-para-papa.html בכרום.") 'OK' 'Error' | Out-Null
  exit 1
}

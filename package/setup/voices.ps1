# =====================================================================
#  Espanol para Papa - adds official Microsoft text-to-speech voices (runs with admin approval)
#  Uses only the built-in Windows command Add-WindowsCapability (downloads from Windows Update).
# =====================================================================
param([string]$Out)
$ErrorActionPreference = 'Continue'
$names = @('Language.TextToSpeech~~~es-MX~0.0.1.0', 'Language.TextToSpeech~~~es-ES~0.0.1.0', 'Language.TextToSpeech~~~he-IL~0.0.1.0')
$lines = @()
foreach ($n in $names) {
  try {
    $c = Get-WindowsCapability -Online -Name $n -ErrorAction Stop | Select-Object -First 1
    if (-not $c -or -not $c.Name) { $lines += "MISSING $n"; continue }
    if ("$($c.State)" -eq 'Installed') { $lines += "OK-ALREADY $n"; Write-Host "Already installed: $n"; continue }
    Write-Host "Installing $n (this can take a few minutes)..."
    Add-WindowsCapability -Online -Name $n -ErrorAction Stop | Out-Null
    $lines += "OK-INSTALLED $n"
  } catch { $lines += ("FAIL $n " + $_.Exception.Message) }
}
if ($Out) { $lines | Set-Content -LiteralPath $Out -Encoding UTF8 }

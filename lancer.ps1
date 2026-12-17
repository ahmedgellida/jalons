# Lance l'application StepsTime.
# Google Drive ne supporte pas node_modules (erreur EBADF) : le projet est synchronisé
# vers un dossier local (%LOCALAPPDATA%\stepstime) d'où il est installé et exécuté.
#
#   .\lancer.ps1          -> serveur de développement (http://localhost:5173)
#   .\lancer.ps1 -Build   -> régénère dist\index.html (fichier unique, ouvrable par double-clic)
param([switch]$Build)

$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$dst = Join-Path $env:LOCALAPPDATA 'stepstime'
New-Item -ItemType Directory -Force $dst | Out-Null

foreach ($f in 'package.json', 'vite.config.js', 'tailwind.config.js', 'postcss.config.js', 'index.html') {
  Copy-Item (Join-Path $src $f) $dst -Force
}
robocopy (Join-Path $src 'src') (Join-Path $dst 'src') /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
robocopy (Join-Path $src 'public') (Join-Path $dst 'public') /MIR /NFL /NDL /NJH /NJS /NP | Out-Null

Push-Location $dst
try {
  if (-not (Test-Path 'node_modules')) { npm install }
  if ($Build) {
    $env:OUT_DIR = Join-Path $src 'dist'
    npx vite build
    Write-Host "Build terminé : $($env:OUT_DIR)\index.html"
  } else {
    npx vite --open
  }
} finally {
  Pop-Location
}

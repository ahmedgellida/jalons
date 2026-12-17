# Publie la dernière version sur GitHub Pages : https://ahmedgellida.github.io/stepstime/
# 1. reconstruit dist\ (via lancer.ps1 -Build)
# 2. met à jour le dépôt source (branche main) et la version en ligne (branche gh-pages)
# Les dépôts git sont gardés hors de Google Drive (%LOCALAPPDATA%), git y étant peu fiable.
param([string]$Message = "Mise à jour de l'application")

$ErrorActionPreference = 'Stop'
$src = $PSScriptRoot
$repo = Join-Path $env:LOCALAPPDATA 'stepstime-repo'
$pages = Join-Path $env:LOCALAPPDATA 'stepstime-pages'
$trailer = "`n`nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"

& (Join-Path $src 'lancer.ps1') -Build

# Sources (sans dist, sauvegardes ni node_modules)
foreach ($d in 'src', 'public', 'supabase') { robocopy (Join-Path $src $d) (Join-Path $repo $d) /MIR /NFL /NDL /NJH /NJS /NP | Out-Null }
foreach ($f in 'index.html', 'package.json', 'vite.config.js', 'tailwind.config.js', 'postcss.config.js', 'README.md', 'CHARTE.md', 'lancer.ps1', 'publier.ps1') {
  Copy-Item (Join-Path $src $f) $repo -Force
}
Push-Location $repo
git add -A
git diff --cached --quiet; if (-not $?) { git commit -q -m "$Message$trailer"; git push -q origin main }
Pop-Location

# Version en ligne
robocopy (Join-Path $src 'dist') $pages /MIR /XD .git /XF .nojekyll /NFL /NDL /NJH /NJS /NP | Out-Null
Push-Location $pages
git add -A
git diff --cached --quiet; if (-not $?) { git commit -q -m "$Message (build)$trailer"; git push -q origin gh-pages }
Pop-Location

Write-Host "Publié : https://ahmedgellida.github.io/stepstime/ (mise en ligne sous 1 à 2 minutes)"

# Publie une version bêta pour les bêta-testeurs qui ont activé « Mises à jour bêta » (Réglages › Bêta de l'app).
# À lancer après « npm run beta -- x.y.z-beta.n ». Ne touche ni latest.yml ni latest.json (version publique).
# Usage (depuis la racine du projet) : powershell -File server\deploy\release-beta.ps1 -Version 2.1.0-beta.1
param(
  [Parameter(Mandatory = $true)][string]$Version,
  # Adresse SSH du serveur : paramètre -Host_, variable TLI_DEPLOY_HOST ou fichier deploy\host.txt (non publié).
  [string]$Host_ = $env:TLI_DEPLOY_HOST,
  [string]$Key = "$env:USERPROFILE\.ssh\tli_deploy"
)
$ErrorActionPreference = "Stop"
if ($Version -notmatch '^\d+\.\d+\.\d+-beta\.\d+$') { throw "Version attendue : x.y.z-beta.n (ex. 2.1.0-beta.1)" }
if (-not $Host_) { $hostFile = Join-Path $PSScriptRoot "host.txt"; if (Test-Path $hostFile) { $Host_ = (Get-Content $hostFile -Raw).Trim() } }
if (-not $Host_) { throw "Adresse du serveur inconnue : cree server\deploy\host.txt (ex. root@1.2.3.4) ou definis TLI_DEPLOY_HOST." }
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$exe = Join-Path $root "dist\TLI-Companion-Setup-$Version.exe"
$yml = Join-Path $root "dist\beta.yml"
if (-not (Test-Path $exe)) { throw "Installateur introuvable : $exe (lance d'abord npm run beta -- $Version)" }
if (-not (Test-Path $yml)) { throw "beta.yml introuvable dans dist\ (electron-builder l'écrit pour une version x.y.z-beta.n)" }
if (-not ((Get-Content $yml -Raw) -match "version:\s*$([regex]::Escape($Version))")) { throw "dist\beta.yml ne correspond pas à $Version" }
$name = Split-Path $exe -Leaf

$ssh = @("-i", $Key, "-o", "IdentitiesOnly=yes")
$dir = "/var/lib/tli-server/downloads"
ssh @ssh $Host_ "mkdir -p $dir"
scp @ssh $exe "${Host_}:$dir/$name"
if (Test-Path "$exe.blockmap") { scp @ssh "$exe.blockmap" "${Host_}:$dir/$name.blockmap" }
scp @ssh $yml "${Host_}:$dir/beta.yml"
ssh @ssh $Host_ "chown -R tli:tli $dir && curl -s http://127.0.0.1:8080/download/beta.yml | head -3"
Write-Output "`nBêta publiée : $name (seuls les bêta-testeurs avec « Mises à jour bêta » la reçoivent)"

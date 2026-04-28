param(
  [string]$RemoteHost = "45.39.210.21",
  [string]$RemoteRoot = "/opt/holyoficialcelso",
  [string]$RemoteUser = "root",
  [switch]$SkipChecks,
  [switch]$SkipSmoke
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$commitSha = (git -C $repoRoot rev-parse --short HEAD).Trim()
$releaseId = "release-$timestamp-$commitSha"
$archivePath = Join-Path $env:TEMP "$releaseId.tgz"
$remoteArchivePath = "$RemoteRoot/releases/$releaseId.tgz"
$remoteScriptPath = "$RemoteRoot/releases/$releaseId-deploy.sh"

function Invoke-Step([string]$Label, [scriptblock]$Script) {
  Write-Host "==> $Label"
  & $Script
}

function Assert-Tool([string]$Name) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Missing required tool: $Name"
  }
}

Assert-Tool git
Assert-Tool tar
Assert-Tool scp
Assert-Tool ssh
Assert-Tool npm.cmd

if (-not $SkipChecks) {
  Invoke-Step "Root check" { npm.cmd run check | Out-Host }
  Invoke-Step "Root build" { npm.cmd run build | Out-Host }
  Invoke-Step "Site check" {
    Push-Location (Join-Path $repoRoot "site")
    try {
      npm.cmd run check | Out-Host
    } finally {
      Pop-Location
    }
  }
  Invoke-Step "Site build" {
    Push-Location (Join-Path $repoRoot "site")
    try {
      npm.cmd run build | Out-Host
    } finally {
      Pop-Location
    }
  }
}

$packageItems = @(
  "client",
  "server",
  "dist",
  "scripts",
  "Docs",
  "Memory",
  "Ops/local-secrets.example.md",
  "shared",
  "drizzle",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "vitest.config.ts",
  "drizzle.config.ts",
  "components.json",
  "README.md",
  ".env.example",
  ".github",
  ".gitignore",
  ".prettierrc",
  ".prettierignore",
  "site/client",
  "site/server",
  "site/dist",
  "site/drizzle",
  "site/shared",
  "site/package.json",
  "site/package-lock.json",
  "site/tsconfig.json",
  "site/vite.config.ts",
  "site/vitest.config.ts",
  "site/drizzle.config.ts",
  "site/components.json",
  "site/README.md",
  "site/.gitignore",
  "site/.gitkeep",
  "site/.prettierrc",
  "site/.prettierignore"
)

Invoke-Step "Create release archive" {
  if (Test-Path $archivePath) {
    Remove-Item $archivePath -Force
  }
  Push-Location $repoRoot
  try {
    & tar -czf $archivePath @packageItems
  } finally {
    Pop-Location
  }
  if (-not (Test-Path $archivePath)) {
    throw "Failed to create archive: $archivePath"
  }
}

Invoke-Step "Prepare remote directories" {
  ssh "$RemoteUser@$RemoteHost" "mkdir -p $RemoteRoot/releases $RemoteRoot/deployments"
}

Invoke-Step "Upload release archive" {
  scp $archivePath "$RemoteUser@${RemoteHost}:$remoteArchivePath"
}

Invoke-Step "Upload deploy script" {
  scp (Join-Path $repoRoot "scripts/deploy-vps.sh") "$RemoteUser@${RemoteHost}:$remoteScriptPath"
}

Invoke-Step "Deploy on VPS" {
  ssh "$RemoteUser@$RemoteHost" "bash $remoteScriptPath $remoteArchivePath $releaseId $commitSha; rm -f $remoteScriptPath"
}

if (-not $SkipSmoke) {
  Invoke-Step "Public smoke: site" {
    curl.exe -fsSI "https://holywaterbeer.com/" | Out-Host
    curl.exe -fsSI "https://holywaterbeer.com/cardapio-hw" | Out-Host
  }

  Invoke-Step "Public smoke: app" {
    curl.exe -fsSI "https://app.meugerenciador.pro/login" | Out-Host
  }
}

Write-Host ""
Write-Host "Release deployed successfully."
Write-Host "  Release ID : $releaseId"
Write-Host "  Commit     : $commitSha"
Write-Host "  Archive    : $remoteArchivePath"

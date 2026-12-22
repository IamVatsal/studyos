# StudyOS setup for Windows PowerShell 5.1+
# Run from the repository root: .\setup.ps1
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

function Write-Step($Message) { Write-Host "`n==> $Message" -ForegroundColor Cyan }
function Fail($Message) { Write-Host "ERROR: $Message" -ForegroundColor Red; exit 1 }
function Require-Command($Name, $InstallHint) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        Fail "$Name was not found. $InstallHint"
    }
}
function Get-Secret {
    $bytes = New-Object byte[] 48
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}
function Set-EnvIfMissing($Path, $Key, $Value) {
    if (-not (Test-Path $Path)) { New-Item -ItemType File -Path $Path -Force | Out-Null }
    $lines = @(Get-Content $Path -ErrorAction SilentlyContinue)
    $pattern = '^\s*' + [regex]::Escape($Key) + '\s*='
    if ($lines -notmatch $pattern) {
        Add-Content -Path $Path -Value "$Key=`"$Value`""
        Write-Host "  Added $Key to $Path"
    } else {
        Write-Host "  Preserved existing $Key in $Path"
    }
}
function Invoke-Npm($WorkingDirectory, [string[]]$Arguments) {
    Push-Location $WorkingDirectory
    try {
        & npm @Arguments
        if ($LASTEXITCODE -ne 0) { Fail "npm $($Arguments -join ' ') failed in $WorkingDirectory" }
    } finally { Pop-Location }
}

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root
Write-Host "StudyOS setup — $Root" -ForegroundColor Green

Write-Step "Checking prerequisites"
Require-Command "node" "Install Node.js 20 or newer from https://nodejs.org/"
Require-Command "npm" "Install Node.js 20 or newer from https://nodejs.org/"
Require-Command "python" "Install Python 3.11 or newer and enable it on PATH."
Require-Command "docker" "Install and start Docker Desktop: https://www.docker.com/products/docker-desktop/"
$nodeMajor = [int]((node -p "process.versions.node.split('.')[0]").Trim())
if ($nodeMajor -lt 20) { Fail "Node.js 20+ is required. Found $(node --version)." }
$pyVersion = python -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')" 2>$null
if ($LASTEXITCODE -ne 0) { Fail "Python could not run." }
$pyParts = $pyVersion.Split('.')
if ([int]$pyParts[0] -lt 3 -or ([int]$pyParts[0] -eq 3 -and [int]$pyParts[1] -lt 11)) {
    Fail "Python 3.11+ is required. Found $pyVersion."
}
docker info *> $null
if ($LASTEXITCODE -ne 0) { Fail "Docker is installed but its engine is not running. Start Docker Desktop and retry." }
if (-not (Test-Path (Join-Path $Root "docker-compose.yml"))) { Fail "docker-compose.yml was not found in the repository root." }
foreach ($dir in @("backend", "ai-api", "Frontend")) {
    if (-not (Test-Path (Join-Path $Root $dir))) { Fail "Expected project directory '$dir' was not found." }
}
Write-Host "Node $(node --version); Python $pyVersion; Docker available."

Write-Step "Creating environment files (existing values are preserved)"
$backendEnv = Join-Path $Root "backend/.env"
$aiEnv = Join-Path $Root "ai-api/.env"
$frontendEnv = Join-Path $Root "Frontend/.env"
$internalKey = $null
if (Test-Path $backendEnv) {
    $match = Select-String -Path $backendEnv -Pattern '^\s*INTERNAL_SERVICE_KEY\s*=\s*"?([^"]+)"?' | Select-Object -First 1
    if ($match) { $internalKey = $match.Matches[0].Groups[1].Value.Trim() }
}
if (-not $internalKey -and (Test-Path $aiEnv)) {
    $match = Select-String -Path $aiEnv -Pattern '^\s*INTERNAL_SERVICE_KEY\s*=\s*"?([^"]+)"?' | Select-Object -First 1
    if ($match) { $internalKey = $match.Matches[0].Groups[1].Value.Trim() }
}
if (-not $internalKey) { $internalKey = Get-Secret }
$jwtSecret = Get-Secret

$backendDefaults = [ordered]@{
    PORT = "4000"
    DATABASE_URL = "postgresql://studyos:123@localhost:5439/studyos?schema=public"
    REDIS_URL = "redis://localhost:6379"
    JWT_SECRET = $jwtSecret
    JWT_EXPIRES_IN = "7d"
    CORS_ORIGIN = "http://localhost:3000"
    AI_API_URL = "http://localhost:8000"
    INTERNAL_SERVICE_KEY = $internalKey
}
foreach ($entry in $backendDefaults.GetEnumerator()) { Set-EnvIfMissing $backendEnv $entry.Key $entry.Value }

$geminiKey = $env:GEMINI_API_KEY
if (-not $geminiKey -and (Test-Path $aiEnv)) {
    $match = Select-String -Path $aiEnv -Pattern '^\s*GEMINI_API_KEY\s*=\s*"?([^"]*)' | Select-Object -First 1
    if ($match) { $geminiKey = $match.Matches[0].Groups[1].Value.Trim() }
}
if (-not $geminiKey) {
    $secure = Read-Host "Enter your Google Gemini API key (leave blank to configure later)"
    if ($secure) { $geminiKey = $secure }
}
if (-not $geminiKey) { $geminiKey = "REPLACE_WITH_GEMINI_API_KEY" }
$aiDefaults = [ordered]@{
    GEMINI_API_KEY = $geminiKey
    DATABASE_URL = "postgresql://studyos:123@localhost:5439/studyos"
    INTERNAL_SERVICE_KEY = $internalKey
    DEFAULT_MODEL = "gemini-3.8-flash"
    EMBEDDING_MODEL = "gemini-embedding-2"
}
foreach ($entry in $aiDefaults.GetEnumerator()) { Set-EnvIfMissing $aiEnv $entry.Key $entry.Value }
Set-EnvIfMissing $frontendEnv "VITE_API_URL" "http://localhost:4000/api"

# Keep the internal key synchronized if one file existed but the other was missing it.
Set-EnvIfMissing $backendEnv "INTERNAL_SERVICE_KEY" $internalKey
Set-EnvIfMissing $aiEnv "INTERNAL_SERVICE_KEY" $internalKey
$backendKeyLine = (Select-String -Path $backendEnv -Pattern '^\s*INTERNAL_SERVICE_KEY\s*=\s*"?([^"]+)"?' | Select-Object -First 1)
$aiKeyLine = (Select-String -Path $aiEnv -Pattern '^\s*INTERNAL_SERVICE_KEY\s*=\s*"?([^"]+)"?' | Select-Object -First 1)
if ($backendKeyLine.Matches[0].Groups[1].Value.Trim() -ne $aiKeyLine.Matches[0].Groups[1].Value.Trim()) {
    Fail "INTERNAL_SERVICE_KEY differs between backend/.env and ai-api/.env. Set both to the same value, then rerun."
}

Write-Step "Starting PostgreSQL/pgvector and Redis"
docker compose up -d
if ($LASTEXITCODE -ne 0) { Fail "docker compose up failed. Check Docker Desktop and docker-compose.yml." }

Write-Step "Waiting for database and Redis ports"
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    $pg = $false; $redis = $false
    try {
        $c = [System.Net.Sockets.TcpClient]::new()
        $ar = $c.BeginConnect("127.0.0.1", 5439, $null, $null)
        $pg = $ar.AsyncWaitHandle.WaitOne(500) -and $c.Connected
        $c.Close()
    } catch {}
    try {
        $c = [System.Net.Sockets.TcpClient]::new()
        $ar = $c.BeginConnect("127.0.0.1", 6379, $null, $null)
        $redis = $ar.AsyncWaitHandle.WaitOne(500) -and $c.Connected
        $c.Close()
    } catch {}
    if ($pg -and $redis) { $ready = $true; break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { Fail "PostgreSQL (5439) and Redis (6379) did not both become reachable within 120 seconds." }

Write-Step "Installing backend dependencies and preparing Prisma"
if (-not (Test-Path (Join-Path $Root "backend/package.json"))) { Fail "backend/package.json not found." }
if (-not (Test-Path (Join-Path $Root "backend/prisma/schema.prisma"))) { Fail "backend/prisma/schema.prisma not found." }
Invoke-Npm (Join-Path $Root "backend") @("install")
Invoke-Npm (Join-Path $Root "backend") @("run", "prisma:generate")
Invoke-Npm (Join-Path $Root "backend") @("run", "prisma:migrate", "--", "--name", "init")
Invoke-Npm (Join-Path $Root "backend") @("run", "prisma:seed")

Write-Step "Installing AI API dependencies"
$aiDir = Join-Path $Root "ai-api"
if (-not (Test-Path (Join-Path $aiDir "requirements.txt"))) { Fail "ai-api/requirements.txt not found." }
if (-not (Test-Path (Join-Path $aiDir "app/main.py"))) { Fail "ai-api/app/main.py not found." }
if (-not (Test-Path (Join-Path $aiDir ".venv"))) {
    python -m venv (Join-Path $aiDir ".venv")
    if ($LASTEXITCODE -ne 0) { Fail "Could not create ai-api virtual environment." }
}
$pythonExe = Join-Path $aiDir ".venv/Scripts/python.exe"
& $pythonExe -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { Fail "Could not upgrade pip." }
& $pythonExe -m pip install -r (Join-Path $aiDir "requirements.txt")
if ($LASTEXITCODE -ne 0) { Fail "AI API dependency installation failed." }

Write-Step "Installing frontend dependencies"
if (-not (Test-Path (Join-Path $Root "Frontend/package.json"))) { Fail "Frontend/package.json not found." }
Invoke-Npm (Join-Path $Root "Frontend") @("install")

Write-Host "`nStudyOS setup completed." -ForegroundColor Green
if ($geminiKey -eq "REPLACE_WITH_GEMINI_API_KEY") {
    Write-Host "IMPORTANT: Add a valid GEMINI_API_KEY to ai-api/.env before using AI features." -ForegroundColor Yellow
}
Write-Host "`nStart each service in a separate PowerShell window:"
Write-Host "  Backend : cd `"$Root\backend`"; npm run dev"
Write-Host "  AI API  : cd `"$Root\ai-api`"; .\.venv\Scripts\Activate.ps1; uvicorn app.main:app --reload --port 8000"
Write-Host "  Frontend: cd `"$Root\Frontend`"; npm run dev"
Write-Host "`nURLs: Frontend http://localhost:3000 | Backend http://localhost:4000 | AI docs http://localhost:8000/docs"

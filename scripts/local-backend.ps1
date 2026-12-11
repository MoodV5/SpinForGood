param([switch]$Stop)

$ErrorActionPreference = 'Stop'
$docker = Get-Command docker.exe -ErrorAction SilentlyContinue
if (!$docker) {
    throw 'Install and start Docker Desktop for Windows, then run this script again.'
}

& $docker.Source info --format '{{.OSType}}' 2>$null | ForEach-Object { $engineType = $_ }
if ($LASTEXITCODE -ne 0 -or $engineType -ne 'linux') {
    throw 'Start Docker Desktop and select the Linux containers engine.'
}

$projectRoot = Split-Path -Parent $PSScriptRoot
$composeFile = Join-Path $projectRoot 'server/compose.local.yaml'
$settingsDirectory = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'SpinForGood'
$settingsFile = Join-Path $settingsDirectory 'local-backend.env'

if (!(Test-Path -LiteralPath $settingsFile)) {
    if ($Stop) {
        Write-Host 'The local backend has not been initialized.'
        exit 0
    }

    New-Item -ItemType Directory -Path $settingsDirectory -Force | Out-Null
    $randomBytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $random.GetBytes($randomBytes)
    } finally {
        $random.Dispose()
    }
    $password = [BitConverter]::ToString($randomBytes).Replace('-', '').ToLowerInvariant()
    $settingsStream = [IO.File]::Open($settingsFile, [IO.FileMode]::CreateNew)
    try {
        $settingsBytes = [Text.Encoding]::ASCII.GetBytes("SPINFORGOOD_LOCAL_DB_PASSWORD=$password`n")
        $settingsStream.Write($settingsBytes, 0, $settingsBytes.Length)
    } finally {
        $settingsStream.Dispose()
    }
}

$composeArgs = @('compose', '--env-file', $settingsFile, '-f', $composeFile)
if ($Stop) {
    & $docker.Source @composeArgs stop
    exit $LASTEXITCODE
}

& $docker.Source @composeArgs up --detach --build --wait
if ($LASTEXITCODE -ne 0) {
    & $docker.Source @composeArgs logs --tail 30 api
    throw 'The backend did not start. Check the error above and run this script again.'
}

Write-Host 'SpinForGood API is running at http://localhost:8000/api/v1/health'

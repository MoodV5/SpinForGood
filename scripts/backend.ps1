param([Parameter(Position = 0)][ValidateSet('setup', 'serve', 'test', 'admin', 'admin-reset')][string]$Action = 'serve')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolsDirectory = Join-Path $projectRoot '.expo\php-tools'
$backendDirectory = Join-Path $projectRoot 'backend'
$portablePhp = Join-Path $toolsDirectory 'php\php.exe'
$phpCommand = Get-Command php -ErrorAction SilentlyContinue

if ((Test-Path $portablePhp)) { $phpRuntime = $portablePhp }
elseif ($phpCommand) { $phpRuntime = $phpCommand.Source }
elseif ($Action -eq 'setup') {
    & (Join-Path $PSScriptRoot 'install-backend-tools.ps1')
    $phpRuntime = $portablePhp
} else { throw 'Run npm.cmd run backend:setup first, or install PHP 8.4+.' }

$env:PATH = (Split-Path -Parent $phpRuntime) + ';' + $env:PATH
function Invoke-BackendPhp([string[]]$Arguments) {
    & $phpRuntime @Arguments
    if ($LASTEXITCODE -ne 0) { throw "PHP command failed (exit $LASTEXITCODE)." }
}

Push-Location $backendDirectory
try {
    if ($Action -eq 'setup') {
        $composerCommand = Get-Command composer -ErrorAction SilentlyContinue
        $composerPath = Join-Path $toolsDirectory 'composer.phar'
        if (!(Test-Path $composerPath) -and !$composerCommand) {
            & (Join-Path $PSScriptRoot 'install-backend-tools.ps1')
        }
        $env:COMPOSER_HOME = Join-Path $toolsDirectory 'composer-home'
        $env:COMPOSER_CACHE_DIR = Join-Path $toolsDirectory 'composer-cache'
        if (Test-Path $composerPath) {
            Invoke-BackendPhp -Arguments @($composerPath, 'install', '--no-interaction', '--prefer-dist')
        } else {
            & $composerCommand.Source install --no-interaction --prefer-dist
            if ($LASTEXITCODE -ne 0) { throw 'Composer install failed.' }
        }
        if (!(Test-Path '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
        if ((Get-Content '.env' -Raw) -match '(?m)^APP_KEY=\s*$') {
            Invoke-BackendPhp -Arguments @('artisan', 'key:generate', '--no-interaction')
        }
        if (!(Test-Path 'database\database.sqlite')) { New-Item -ItemType File 'database\database.sqlite' | Out-Null }
        Invoke-BackendPhp -Arguments @('artisan', 'migrate', '--seed', '--no-interaction')

        $expoEnvironment = Join-Path $projectRoot '.env.local'
        if (!(Test-Path $expoEnvironment)) {
            $apiHost = '127.0.0.1'
            try {
                $network = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } | Select-Object -First 1
                if ($network) { $apiHost = @($network.IPv4Address.IPAddress)[0] }
            } catch {
                $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
                if ($nodeCommand) {
                    $apiHost = & $nodeCommand.Source -e "const n = require('os').networkInterfaces(); const a = Object.values(n).flat().find(v => v.family === 'IPv4' && !v.internal && /^(192[.]168[.]|10[.])/.test(v.address)); console.log(a ? a.address : '127.0.0.1');"
                }
            }
            [IO.File]::WriteAllText($expoEnvironment, "EXPO_PUBLIC_API_URL=http://${apiHost}:8000/api/v1`n")
        }
        Write-Host 'Setup complete. Start the API with npm.cmd run backend:serve, then restart Expo.'
        Write-Host 'For iPhone, check EXPO_PUBLIC_API_URL in .env.local uses the PC LAN IP. Use HTTPS for a published API.'
    } elseif ($Action -eq 'admin-reset') {
        Invoke-BackendPhp -Arguments @('artisan', 'migrate', '--no-interaction')
        Invoke-BackendPhp -Arguments @('artisan', 'admin:reset')
    } elseif ($Action -eq 'admin') {
        Invoke-BackendPhp -Arguments @('artisan', 'migrate', '--no-interaction')
        Invoke-BackendPhp -Arguments @('artisan', 'admin:create')
    } elseif ($Action -eq 'test') {
        Invoke-BackendPhp -Arguments @('artisan', 'test', '--compact')
    } else {
        Invoke-BackendPhp -Arguments @('artisan', 'serve', '--host=0.0.0.0', '--port=8000', '--no-interaction')
    }
} finally { Pop-Location }

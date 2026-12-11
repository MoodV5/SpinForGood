Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolsDirectory = Join-Path $projectRoot '.expo\php-tools'
New-Item -ItemType Directory -Force -Path $toolsDirectory | Out-Null

if (!(Test-Path (Join-Path $toolsDirectory 'php\php.exe'))) {
    Write-Host 'Downloading official PHP 8.4 (x64)...'
    $releases = Invoke-RestMethod 'https://windows.php.net/downloads/releases/releases.json'
    $archive = $releases.'8.4'.'nts-vs17-x64'.zip
    $zipPath = Join-Path $toolsDirectory 'php.zip'
    Invoke-WebRequest -Uri ('https://windows.php.net/downloads/releases/' + $archive.path) -OutFile $zipPath -UseBasicParsing
    if ((Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash -ne $archive.sha256) {
        throw 'PHP archive checksum mismatch.'
    }
    Expand-Archive -LiteralPath $zipPath -DestinationPath (Join-Path $toolsDirectory 'php') -Force
}

$certificatePath = Join-Path $toolsDirectory 'cacert.pem'
if (!(Test-Path $certificatePath)) {
    Invoke-WebRequest -Uri 'https://curl.se/ca/cacert.pem' -OutFile $certificatePath -UseBasicParsing
}
$extensionDirectory = Join-Path $toolsDirectory 'php\ext'
$phpIni = @"
extension_dir="$extensionDirectory"
extension=curl
extension=fileinfo
extension=mbstring
extension=openssl
extension=pdo_mysql
extension=pdo_sqlite
extension=sqlite3
extension=zip
extension=intl
curl.cainfo="$certificatePath"
openssl.cafile="$certificatePath"
date.timezone=UTC
memory_limit=512M
"@
[IO.File]::WriteAllText((Join-Path $toolsDirectory 'php\php.ini'), $phpIni)

$composerPath = Join-Path $toolsDirectory 'composer.phar'
if (!(Test-Path $composerPath)) {
    Invoke-WebRequest -Uri 'https://getcomposer.org/composer-stable.phar' -OutFile $composerPath -UseBasicParsing
    $composerHash = (Invoke-WebRequest -Uri 'https://getcomposer.org/download/latest-stable/composer.phar.sha256' -UseBasicParsing).Content.Trim()
    if ((Get-FileHash -LiteralPath $composerPath -Algorithm SHA256).Hash -ne $composerHash) {
        Remove-Item -LiteralPath $composerPath
        throw 'Composer checksum mismatch.'
    }
}
Write-Host 'PHP and Composer are available under .expo/php-tools. System PATH was not changed.'

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$mysqlRoot = Join-Path $projectRoot '.expo/php-tools/mysql/mysql-8.4.11-winx64'
$mysqlData = Join-Path $projectRoot '.expo/php-tools/mysql-data'
$mysqlExecutable = Join-Path $mysqlRoot 'bin/mysqld.exe'
if (!(Test-Path -LiteralPath $mysqlExecutable) -or !(Test-Path -LiteralPath (Join-Path $mysqlData 'auto.cnf'))) {
    throw 'The existing portable MySQL installation was not found. See README.md for Docker or an installed MySQL server.'
}
& $mysqlExecutable --no-defaults "--basedir=$mysqlRoot" "--datadir=$mysqlData" --bind-address=127.0.0.1 --port=33307 --mysqlx=OFF --console
exit $LASTEXITCODE

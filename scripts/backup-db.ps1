[CmdletBinding()]
param (
    [string]$BackupDir = "./backups",
    [string]$MongoUri = $env:MONGO_URI,
    [int]$RetentionDays = 7
)
if ($MongoUri) { $env:MONGO_URI = $MongoUri }
$env:RETENTION_DAYS = "$RetentionDays"
node (Join-Path $PSScriptRoot 'backup-db.js') $BackupDir
exit $LASTEXITCODE

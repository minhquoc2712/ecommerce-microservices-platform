[CmdletBinding()]
param (
    [Parameter(Mandatory = $true)][string]$BackupFile,
    [string]$MongoUri = $env:MONGO_URI
)
if ($MongoUri) { $env:MONGO_URI = $MongoUri }
node (Join-Path $PSScriptRoot 'restore-db.js') $BackupFile
exit $LASTEXITCODE

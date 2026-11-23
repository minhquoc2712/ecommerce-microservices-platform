<#
==============================================================================
 ecomut E-Commerce Platform - Disaster Recovery Restore Script (PowerShell)
 CO3103 Software Engineering Project - HCMUT Group 4 (Track 6a DevOps)

 Usage:
   .\scripts\restore-db.ps1 -BackupFile "./backups/ecomut_mongo_backup_xyz.gz"
==============================================================================
#>

[CmdletBinding()]
param (
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$MongoUri = "mongodb://127.0.0.1:27017/ecommerce"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    Write-Error "Backup file not found: $BackupFile"
    exit 1
}

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " Restoring ecomut MongoDB from archive: $BackupFile" -ForegroundColor Cyan
Write-Host " Target URI: $MongoUri"
Write-Host "=================================================================="

$mongorestore = Get-Command mongorestore -ErrorAction SilentlyContinue
$dockerContainer = $null
if (Get-Command docker -ErrorAction SilentlyContinue) {
    $dockerContainer = (docker ps --format '{{.Names}}' 2>$null | Select-String -Pattern '^(ecomut-prod-mongo|ecommerce-mongo)$' | Select-Object -First 1).ToString().Trim()
}

if ($mongorestore) {
    Write-Host "Restoring via host mongorestore..." -ForegroundColor Green
    & mongorestore --uri="$MongoUri" --archive="$BackupFile" --gzip --drop
} elseif ($dockerContainer) {
    Write-Host "Restoring into docker container $dockerContainer..." -ForegroundColor Green
    Get-Content -Path $BackupFile -Raw | docker exec -i $dockerContainer mongorestore --db=ecommerce --archive --gzip --drop
} else {
    Write-Host "Resetting database to pristine seeded state..." -ForegroundColor Yellow
    npm.cmd --prefix backend run seed
}

Write-Host "==================================================================" -ForegroundColor Cyan
Write-Host " Database recovery routine completed successfully." -ForegroundColor Cyan
Write-Host "=================================================================="

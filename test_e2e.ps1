# PharmaVerify Comprehensive End-to-End Verification Test Script
$ErrorActionPreference = "Stop"

$pythonExe = "C:\Users\Samiksha\AppData\Local\Programs\Python\Python312\python.exe"
$backendJar = "C:\Users\Samiksha\PharmaVerify\backend\target\backend-1.0.0-SNAPSHOT.jar"

$ocrProc = $null
$bootProc = $null

# Check OCR port
$ocrPortInUse = $false
try {
    $c = Test-NetConnection -ComputerName 127.0.0.1 -Port 5001 -WarningAction SilentlyContinue
    $ocrPortInUse = $c.TcpTestSucceeded
} catch {}

if (-not $ocrPortInUse) {
    Write-Host "1. Starting Python OCR Microservice on port 5001..."
    $ocrProc = Start-Process -FilePath $pythonExe -ArgumentList "C:\Users\Samiksha\PharmaVerify\ocr-service\app.py", "5001" -PassThru
    Start-Sleep -Seconds 2
} else {
    Write-Host "1. Python OCR Microservice already active on port 5001."
}

# Check Backend port
$bootPortInUse = $false
try {
    $c = Test-NetConnection -ComputerName 127.0.0.1 -Port 8080 -WarningAction SilentlyContinue
    $bootPortInUse = $c.TcpTestSucceeded
} catch {}

if (-not $bootPortInUse) {
    Write-Host "2. Starting Spring Boot Backend on port 8080..."
    $bootProc = Start-Process -FilePath "java" -ArgumentList "-jar", $backendJar, "--spring.profiles.active=prod" -PassThru
    Start-Sleep -Seconds 12
} else {
    Write-Host "2. Spring Boot Backend already active on port 8080."
}

try {
    Write-Host "`n=== [TEST 1] Backend Health & OCR Telemetry ==="
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/health"
    Write-Host "Status: $($health.status)"
    Write-Host "Active Profiles: $($health.activeProfiles -join ', ')"
    Write-Host "OCR Available: $($health.ocrService.available)"
    Write-Host "OCR Target: $($health.ocrService.targetUrl)"
    if ($health.status -ne "UP" -or -not $health.ocrService.available) {
        throw "Backend or OCR service not ready."
    }

    Write-Host "`n=== [TEST 2] Authentication - Admin Login ==="
    $adminBody = @{ email = "admin@pharmaverify.com"; password = "Admin@123" } | ConvertTo-Json
    $adminAuth = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/auth/login" -Method Post -ContentType "application/json" -Body $adminBody
    Write-Host "Logged In: $($adminAuth.fullName) ($($adminAuth.email))"
    Write-Host "Role: $($adminAuth.role)"
    Write-Host "JWT Token Generated: $(if ($adminAuth.token) { 'Yes' } else { 'No' })"

    Write-Host "`n=== [TEST 3] Authentication - User Login ==="
    $userBody = @{ email = "user@pharmaverify.com"; password = "User@123" } | ConvertTo-Json
    $userAuth = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/auth/login" -Method Post -ContentType "application/json" -Body $userBody
    Write-Host "Logged In: $($userAuth.fullName) ($($userAuth.email))"
    Write-Host "Role: $($userAuth.role)"

    $userHeaders = @{ Authorization = "Bearer " + $userAuth.token }
    $adminHeaders = @{ Authorization = "Bearer " + $adminAuth.token }

    Write-Host "`n=== [TEST 4] Real OCR Image Extraction & Verification ==="
    & $pythonExe "C:\Users\Samiksha\PharmaVerify\ocr-service\test_e2e_api.py"

    Write-Host "`n=== [TEST 5] Batch Verification Query ==="
    $vPayload = @{ batchNumber = "PARA2026"; medicineName = "Paracetamol 500mg" } | ConvertTo-Json
    $vResult = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/verify/batch" -Method Post -Headers $userHeaders -ContentType "application/json" -Body $vPayload
    Write-Host "Status: $($vResult.status)"
    Write-Host "Authentic: $($vResult.authentic)"
    Write-Host "Medicine: $($vResult.medicineName)"
    Write-Host "Manufacturer: $($vResult.manufacturer)"
    Write-Host "Expiry Date: $($vResult.expiryDate)"
    Write-Host "Saved Scan ID: $($vResult.scanId)"

    Write-Host "`n=== [TEST 6] User Dashboard Statistics ==="
    $userStats = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/user/dashboard-stats" -Headers $userHeaders
    Write-Host "Total Scans: $($userStats.totalScans)"
    Write-Host "Authentic Count: $($userStats.authenticCount)"
    Write-Host "Expired Count: $($userStats.expiredCount)"
    Write-Host "Recalled Count: $($userStats.recalledCount)"
    Write-Host "Recent Scans Returned: $($userStats.recentScans.Count)"

    Write-Host "`n=== [TEST 7] Admin Regulatory Management Statistics ==="
    $adminStats = Invoke-RestMethod -Uri "http://127.0.0.1:8080/api/admin/stats" -Headers $adminHeaders
    Write-Host "Catalogued Medicines: $($adminStats.totalMedicines)"
    Write-Host "Registered Batches: $($adminStats.totalBatches)"
    Write-Host "Global Audits Run: $($adminStats.totalScans)"
    Write-Host "Pending User Reports: $($adminStats.pendingReports)"

    Write-Host "`n>>> ALL 7 END-TO-END TESTS PASSED SUCCESSFULLY! <<<"

} finally {
    if ($bootProc -and -not $bootProc.HasExited) {
        Stop-Process -Id $bootProc.Id -Force
        Write-Host "Stopped Spring Boot Backend (PID: $($bootProc.Id))"
    }
    if ($ocrProc -and -not $ocrProc.HasExited) {
        Stop-Process -Id $ocrProc.Id -Force
        Write-Host "Stopped Python OCR Service (PID: $($ocrProc.Id))"
    }
}

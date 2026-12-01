$healthUrl = 'http://127.0.0.1:8080/api/health'
$loginUrl = 'http://127.0.0.1:8080/api/auth/login'

$portInUse = $false
try {
    $conn = Test-NetConnection -ComputerName 127.0.0.1 -Port 8080 -WarningAction SilentlyContinue
    $portInUse = $conn.TcpTestSucceeded
} catch {
    $portInUse = $false
}

$startedProc = $null
if (-not $portInUse) {
    $startedProc = Start-Process -FilePath "java" -ArgumentList "-jar", "C:\Users\Samiksha\PharmaVerify\backend\target\backend-1.0.0-SNAPSHOT.jar" -PassThru
}

try {
    $isHealthy = $false
    for ($i = 0; $i -lt 25; $i++) {
        Start-Sleep -Seconds 1
        try {
            $h = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
            if ($h.status -eq "UP") {
                $isHealthy = $true
                break
            }
        } catch {}
    }

    if (-not $isHealthy) {
        Write-Output "ERROR: Backend health check failed - service did not report status UP within 25 seconds. Skipping login request."
    } else {
        $body = '{"email":"admin@pharmaverify.com","password":"Admin@123"}'
        try {
            $resp = Invoke-RestMethod -Uri $loginUrl -Method Post -ContentType "application/json; charset=utf-8" -Body $body
            Write-Output "SUCCESS: Logged in as $($resp.fullName) ($($resp.role))"
        } catch {
            if ($_.Exception.Response) {
                $stream = $_.Exception.Response.GetResponseStream()
                $reader = New-Object System.IO.StreamReader($stream)
                $errBody = $reader.ReadToEnd()
                Write-Output "HTTP Status: $([int]$_.Exception.Response.StatusCode)"
                Write-Output "Error Response: $errBody"
            } else {
                Write-Output "Exception: $($_.Exception.Message)"
            }
        }
    }
} finally {
    if ($startedProc -and -not $startedProc.HasExited) {
        Stop-Process -Id $startedProc.Id -Force
        Write-Output "Stopped backend process started by this script (PID: $($startedProc.Id))."
    }
}

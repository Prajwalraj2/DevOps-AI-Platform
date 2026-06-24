# DevOps AI Platform - API Test Script
# Run from backend folder: .\scripts\test-api.ps1

$BASE_URL = "http://localhost:3001"
$API_URL = "$BASE_URL/api/v1"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  DevOps AI Platform - API Tests" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Test 1: Health Check
Write-Host "[1] Testing Health Endpoint..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$BASE_URL/health" -Method GET
    Write-Host "    Status: $($health.status)" -ForegroundColor Green
    Write-Host "    Database: $($health.checks.database)" -ForegroundColor Green
    Write-Host "    Redis: $($health.checks.redis)" -ForegroundColor Green
} catch {
    Write-Host "    FAILED: $_" -ForegroundColor Red
}
Write-Host ""

# Test 2: Register a new user
Write-Host "[2] Testing User Registration..." -ForegroundColor Yellow
$timestamp = Get-Date -Format "yyyyMMddHHmmss"
$registerBody = @{
    email = "test$timestamp@example.com"
    password = "TestPassword123!"
    firstName = "Test"
    lastName = "User"
    organizationName = "Test Organization $timestamp"
} | ConvertTo-Json

try {
    $registerResponse = Invoke-RestMethod -Uri "$API_URL/auth/register" -Method POST -Body $registerBody -ContentType "application/json"
    Write-Host "    User Created: $($registerResponse.data.user.email)" -ForegroundColor Green
    Write-Host "    Organization: $($registerResponse.data.organization.name)" -ForegroundColor Green
    $accessToken = $registerResponse.data.tokens.accessToken
    $workspaceId = $registerResponse.data.workspace.id
    Write-Host "    Access Token: Received" -ForegroundColor Green
    Write-Host "    Workspace ID: $workspaceId" -ForegroundColor Green
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "    Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
    exit 1
}
Write-Host ""

# Headers for authenticated requests
$headers = @{
    "Authorization" = "Bearer $accessToken"
    "x-workspace-id" = $workspaceId
    "Content-Type" = "application/json"
}

# Test 3: Get Current User
Write-Host "[3] Testing Get Current User..." -ForegroundColor Yellow
try {
    $me = Invoke-RestMethod -Uri "$API_URL/auth/me" -Method GET -Headers $headers
    Write-Host "    User ID: $($me.data.id)" -ForegroundColor Green
    Write-Host "    Email: $($me.data.email)" -ForegroundColor Green
    Write-Host "    Role: $($me.data.role)" -ForegroundColor Green
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 4: List Workspaces
Write-Host "[4] Testing List Workspaces..." -ForegroundColor Yellow
try {
    $workspaces = Invoke-RestMethod -Uri "$API_URL/workspaces" -Method GET -Headers $headers
    Write-Host "    Total Workspaces: $($workspaces.data.Count)" -ForegroundColor Green
    foreach ($ws in $workspaces.data) {
        Write-Host "    - $($ws.name) ($($ws.id))" -ForegroundColor Gray
    }
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 5: Create a Service
Write-Host "[5] Testing Create Service..." -ForegroundColor Yellow
$serviceBody = @{
    name = "test-api-service"
    description = "Test service created by API test script"
    type = "API"
    tier = "MEDIUM"
    repository = "https://github.com/example/test-service"
} | ConvertTo-Json

try {
    $service = Invoke-RestMethod -Uri "$API_URL/services" -Method POST -Headers $headers -Body $serviceBody
    Write-Host "    Service Created: $($service.data.name)" -ForegroundColor Green
    Write-Host "    Service ID: $($service.data.id)" -ForegroundColor Green
    $serviceId = $service.data.id
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "    Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 6: Create an Incident
Write-Host "[6] Testing Create Incident..." -ForegroundColor Yellow
$incidentBody = @{
    title = "Test Incident - High CPU Usage"
    description = "CPU usage exceeded 90% on production servers"
    severity = "HIGH"
    serviceId = $serviceId
} | ConvertTo-Json

try {
    $incident = Invoke-RestMethod -Uri "$API_URL/incidents" -Method POST -Headers $headers -Body $incidentBody
    Write-Host "    Incident Created: #$($incident.data.number)" -ForegroundColor Green
    Write-Host "    Title: $($incident.data.title)" -ForegroundColor Green
    Write-Host "    Severity: $($incident.data.severity)" -ForegroundColor Green
    $incidentId = $incident.data.id
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "    Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 7: Create an Alert
Write-Host "[7] Testing Create Alert..." -ForegroundColor Yellow
$alertBody = @{
    name = "High Memory Alert"
    message = "Memory usage exceeded threshold on web-server-1"
    severity = "MEDIUM"
    serviceId = $serviceId
} | ConvertTo-Json

try {
    $alert = Invoke-RestMethod -Uri "$API_URL/alerts" -Method POST -Headers $headers -Body $alertBody
    Write-Host "    Alert Created: $($alert.data.name)" -ForegroundColor Green
    Write-Host "    Status: $($alert.data.status)" -ForegroundColor Green
    $alertId = $alert.data.id
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "    Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 8: Create a Deployment
Write-Host "[8] Testing Create Deployment..." -ForegroundColor Yellow
$deploymentBody = @{
    serviceId = $serviceId
    version = "1.0.0"
    environment = "STAGING"
    commitSha = "abc123def456"
    commitMessage = "Initial deployment"
} | ConvertTo-Json

try {
    $deployment = Invoke-RestMethod -Uri "$API_URL/deployments" -Method POST -Headers $headers -Body $deploymentBody
    Write-Host "    Deployment Created: v$($deployment.data.version)" -ForegroundColor Green
    Write-Host "    Environment: $($deployment.data.environment)" -ForegroundColor Green
    Write-Host "    Status: $($deployment.data.status)" -ForegroundColor Green
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "    Response: $($_.ErrorDetails.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 9: List Services
Write-Host "[9] Testing List Services..." -ForegroundColor Yellow
try {
    $services = Invoke-RestMethod -Uri "$API_URL/services" -Method GET -Headers $headers
    Write-Host "    Total Services: $($services.data.Count)" -ForegroundColor Green
    foreach ($svc in $services.data) {
        Write-Host "    - $($svc.name) [$($svc.status)]" -ForegroundColor Gray
    }
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Test 10: Get Incident Stats
Write-Host "[10] Testing Incident Statistics..." -ForegroundColor Yellow
try {
    $stats = Invoke-RestMethod -Uri "$API_URL/incidents/stats" -Method GET -Headers $headers
    Write-Host "    Total Incidents: $($stats.data.total)" -ForegroundColor Green
    Write-Host "    Open: $($stats.data.byStatus.open)" -ForegroundColor Green
} catch {
    Write-Host "    FAILED: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host ""

# Summary
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Test Summary" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Test Credentials:" -ForegroundColor Yellow
Write-Host "  Email: test$timestamp@example.com" -ForegroundColor White
Write-Host "  Password: TestPassword123!" -ForegroundColor White
Write-Host ""
Write-Host "Access Token (for Postman/curl):" -ForegroundColor Yellow
Write-Host "  $accessToken" -ForegroundColor Gray
Write-Host ""
Write-Host "Workspace ID:" -ForegroundColor Yellow
Write-Host "  $workspaceId" -ForegroundColor Gray
Write-Host ""
Write-Host "API Documentation: $BASE_URL/api-docs" -ForegroundColor Cyan
Write-Host ""

# Development Build Helper Script for Windows
Write-Host "=== MarkMe Development Build Helper ===" -ForegroundColor Cyan
Write-Host ""

# Check prerequisites
Write-Host "Checking prerequisites..." -ForegroundColor Yellow

# Check Node.js
$nodeVersion = node --version
Write-Host "✓ Node.js: $nodeVersion" -ForegroundColor Green

# Check npm
$npmVersion = npm --version
Write-Host "✓ npm: $npmVersion" -ForegroundColor Green

# Check Expo CLI
$expoVersion = npx expo --version 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Expo CLI: $expoVersion" -ForegroundColor Green
} else {
    Write-Host "✗ Expo CLI not found" -ForegroundColor Red
    Write-Host "  Installing Expo CLI..." -ForegroundColor Yellow
    npm install -g expo-cli
}

# Check Java (for Android)
$javaVersion = java -version 2>&1 | Select-Object -First 1
if ($javaVersion -match "version") {
    Write-Host "✓ Java: $javaVersion" -ForegroundColor Green
} else {
    Write-Host "✗ Java not found (required for Android builds)" -ForegroundColor Red
}

# Check Android SDK
if ($env:ANDROID_HOME) {
    Write-Host "✓ ANDROID_HOME: $env:ANDROID_HOME" -ForegroundColor Green
} else {
    Write-Host "⚠ ANDROID_HOME not set" -ForegroundColor Yellow
    Write-Host "  Set it to your Android SDK path if you get build errors" -ForegroundColor Gray
}

Write-Host ""
Write-Host "Starting development build..." -ForegroundColor Cyan
Write-Host ""

# Run the build
npx expo run:android

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Build failed! Common solutions:" -ForegroundColor Red
    Write-Host "1. Make sure Android Studio is installed" -ForegroundColor Yellow
    Write-Host "2. Set ANDROID_HOME environment variable" -ForegroundColor Yellow
    Write-Host "3. Try: cd android && ./gradlew clean && cd .." -ForegroundColor Yellow
    Write-Host "4. Check DEV_BUILD_GUIDE.md for more help" -ForegroundColor Yellow
}


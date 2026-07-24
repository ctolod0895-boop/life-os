# ============================================
# GitHub setup script for the Life OS project
# Run this from inside your dashboard-v2 folder:
#   powershell -ExecutionPolicy Bypass -File setup-github.ps1
# ============================================

Write-Host "Cleaning up the broken .git folder from a previous attempt..." -ForegroundColor Cyan
Remove-Item -Recurse -Force ".git" -ErrorAction SilentlyContinue

Write-Host "Initializing git repo..." -ForegroundColor Cyan
git init | Out-Null

Write-Host "Staging files..." -ForegroundColor Cyan
git add -A

Write-Host "Safety check: confirming .env.local is not staged..." -ForegroundColor Cyan
$staged = git status --porcelain
if ($staged -match "\.env\.local") {
    Write-Host "STOP: .env.local appears staged. Do not commit — check your .gitignore before proceeding." -ForegroundColor Red
    exit 1
}
Write-Host ".env.local is safely excluded. Good to go." -ForegroundColor Green

Write-Host "Committing..." -ForegroundColor Cyan
git commit -m "Life OS: personal productivity app (Next.js, Supabase, WHOOP integration)" | Out-Null
git branch -M main

# Try full automation via GitHub CLI if it's installed and logged in
$ghAvailable = Get-Command gh -ErrorAction SilentlyContinue
if ($ghAvailable) {
    gh auth status 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "GitHub CLI detected and logged in — creating the repo and pushing automatically..." -ForegroundColor Cyan
        gh repo create life-os --public --source=. --remote=origin --push
        Write-Host ""
        Write-Host "Done. Your repo is live — run 'gh repo view --web' to open it." -ForegroundColor Green
        exit 0
    }
}

# Fallback: GitHub CLI isn't set up, so this one part needs your hands
Write-Host ""
Write-Host "GitHub CLI isn't installed/logged in, so one manual step:" -ForegroundColor Yellow
Write-Host "1. Go to https://github.com/new"
Write-Host "2. Name it (e.g. life-os) - leave 'Add a README file' UNCHECKED - click Create repository"
Write-Host "3. Copy the repo URL GitHub shows you (the https://github.com/... one)"
$remoteUrl = Read-Host "Paste that URL here and press Enter"

git remote add origin $remoteUrl
git push -u origin main
Write-Host ""
Write-Host "Done. Visit your repo on github.com to confirm everything looks right." -ForegroundColor Green

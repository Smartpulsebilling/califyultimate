# ========================================
# Push CalifyUltimate to GitHub
# ========================================

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " PUSH TO GITHUB - CalifyUltimate" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Change to script directory
Set-Location $PSScriptRoot

# Check if git is initialized
if (-not (Test-Path ".git")) {
    Write-Host "Error: Not a git repository. Run 'git init' first." -ForegroundColor Red
    exit 1
}

# Prompt for GitHub Personal Access Token
Write-Host "You need a GitHub Personal Access Token to continue." -ForegroundColor Yellow
Write-Host "Generate one at: https://github.com/settings/tokens" -ForegroundColor Yellow
Write-Host "Required scope: 'repo' (full control of private repositories)" -ForegroundColor Yellow
Write-Host ""
$token = Read-Host "Enter your GitHub Personal Access Token (ghp_...)" -AsSecureString
$BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($token)
$githubToken = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)

if ([string]::IsNullOrWhiteSpace($githubToken)) {
    Write-Host "Error: Token cannot be empty." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[1/4] Checking GitHub authentication..." -ForegroundColor Green

# Test authentication
$headers = @{
    "Authorization" = "token $githubToken"
    "Accept" = "application/vnd.github.v3+json"
}

try {
    $user = Invoke-RestMethod -Uri "https://api.github.com/user" -Headers $headers -Method Get
    Write-Host "   Authenticated as: $($user.login)" -ForegroundColor White
} catch {
    Write-Host "   Error: Invalid token or authentication failed." -ForegroundColor Red
    Write-Host "   $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "[2/4] Creating repository on GitHub..." -ForegroundColor Green

# Create repository under CalifyUltimate organization
$repoData = @{
    name = "Califyultimateaidialer"
    description = "CalifyUltimate - AI-powered multi-tenant dialer SaaS platform with Twilio integration"
    private = $false
    auto_init = $false
} | ConvertTo-Json

try {
    # Try to create under organization
    $repo = Invoke-RestMethod -Uri "https://api.github.com/orgs/CalifyUltimate/repos" -Headers $headers -Method Post -Body $repoData -ContentType "application/json"
    Write-Host "   Repository created: $($repo.html_url)" -ForegroundColor White
} catch {
    if ($_.Exception.Response.StatusCode -eq 404) {
        # Organization doesn't exist or no permission, create under user account
        Write-Host "   CalifyUltimate organization not found or no permission." -ForegroundColor Yellow
        Write-Host "   Creating repository under your personal account instead..." -ForegroundColor Yellow

        try {
            $repo = Invoke-RestMethod -Uri "https://api.github.com/user/repos" -Headers $headers -Method Post -Body $repoData -ContentType "application/json"
            Write-Host "   Repository created: $($repo.html_url)" -ForegroundColor White

            # Update remote URL to personal account
            $newRemoteUrl = $repo.clone_url
            git remote set-url origin $newRemoteUrl
            Write-Host "   Updated remote URL to: $newRemoteUrl" -ForegroundColor Yellow
        } catch {
            Write-Host "   Error creating repository: $($_.Exception.Message)" -ForegroundColor Red
            exit 1
        }
    } elseif ($_.Exception.Response.StatusCode -eq 422) {
        Write-Host "   Repository already exists. Continuing with push..." -ForegroundColor Yellow
    } else {
        Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "[3/4] Configuring git credentials..." -ForegroundColor Green

# Configure git credential helper for this push
$env:GIT_ASKPASS = "echo"
$remoteUrl = git remote get-url origin
$remoteUrlWithToken = $remoteUrl -replace "https://", "https://${githubToken}@"

Write-Host "   Credentials configured." -ForegroundColor White

Write-Host ""
Write-Host "[4/4] Pushing code to GitHub..." -ForegroundColor Green
Write-Host "   This may take a minute for 105 files..." -ForegroundColor White
Write-Host ""

# Push to GitHub using token in URL
try {
    git push $remoteUrlWithToken main 2>&1 | ForEach-Object { Write-Host "   $_" }

    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host " SUCCESS! Code pushed to GitHub" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Repository URL:" -ForegroundColor Cyan

        # Get the final repository URL
        $finalUrl = git remote get-url origin
        $finalUrl = $finalUrl -replace "\.git$", ""
        Write-Host "   $finalUrl" -ForegroundColor White
        Write-Host ""
        Write-Host "Files pushed: 105 files" -ForegroundColor White
        Write-Host "   - Complete backend (Node.js + TypeScript + Prisma)" -ForegroundColor White
        Write-Host "   - Complete frontend (React + Vite + Tailwind)" -ForegroundColor White
        Write-Host "   - All deployment guides" -ForegroundColor White
        Write-Host "   - All documentation" -ForegroundColor White
        Write-Host ""
        Write-Host "Next steps:" -ForegroundColor Yellow
        Write-Host "   1. View your repository on GitHub" -ForegroundColor White
        Write-Host "   2. Deploy to smartpulsebilling.com (see DEPLOY_TO_SMARTPULSEBILLING.md)" -ForegroundColor White
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "Error: Push failed with exit code $LASTEXITCODE" -ForegroundColor Red
        Write-Host ""
        Write-Host "Trying alternative push method..." -ForegroundColor Yellow

        # Set upstream and push
        git push --set-upstream $remoteUrlWithToken main 2>&1 | ForEach-Object { Write-Host "   $_" }

        if ($LASTEXITCODE -eq 0) {
            Write-Host ""
            Write-Host "SUCCESS! Code pushed to GitHub" -ForegroundColor Green
        } else {
            Write-Host ""
            Write-Host "Push failed. Please try manually:" -ForegroundColor Red
            Write-Host "   git push -u origin main" -ForegroundColor White
            exit 1
        }
    }
} catch {
    Write-Host "Error during push: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

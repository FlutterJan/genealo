param(
  [Parameter(Mandatory = $false)]
  [string]$RepoUrl
)

if (-not $RepoUrl) {
  Write-Host "Podaj URL pustego repozytorium GitHub/GitLab, np.:" -ForegroundColor Yellow
  Write-Host "  npm run git:push -- https://github.com/TWOJ_LOGIN/genealo.git" -ForegroundColor Cyan
  exit 1
}

git branch -M main

$existing = git remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0 -and $existing) {
  git remote set-url origin $RepoUrl
  Write-Host "Zaktualizowano remote 'origin' -> $RepoUrl" -ForegroundColor Green
} else {
  git remote add origin $RepoUrl
  Write-Host "Dodano remote 'origin' -> $RepoUrl" -ForegroundColor Green
}

git push -u origin main --tags
if ($LASTEXITCODE -ne 0) {
  Write-Host "Push nie powiodl sie. Sprawdz logowanie Git (PAT/SSH) lub czy zdalne repozytorium jest puste." -ForegroundColor Red
  exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Gotowe! Na drugim laptopie wykonaj:" -ForegroundColor Green
Write-Host "  git clone $RepoUrl" -ForegroundColor Cyan
Write-Host "  cd genealo" -ForegroundColor Cyan
Write-Host "  npm install" -ForegroundColor Cyan
Write-Host "  npm run dev" -ForegroundColor Cyan

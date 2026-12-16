# Run locally from app/. Never put the access token on the command line.
$ErrorActionPreference = "Stop"
Push-Location -LiteralPath (Join-Path $PSScriptRoot "..")
try {
    if (Test-Path Env:TAROTIFY_MP_TEST_TOKEN) {
        throw "A variável TAROTIFY_MP_TEST_TOKEN já existe. Inicie uma nova sessão limpa."
    }
    $secret = Read-Host "Access Token do vendedor de TESTE da Tarotify (nunca use o de produção)" -AsSecureString
    if ($secret.Length -eq 0) { throw "Credencial ausente" }
    try {
        $env:TAROTIFY_MP_TEST_TOKEN = [System.Net.NetworkCredential]::new("",$secret).Password
        node tests/integration/database.mjs --mp-sandbox
        if ($LASTEXITCODE -ne 0) { throw "Não foi possível confirmar a compra de teste." }
    } finally {
        Remove-Item Env:TAROTIFY_MP_TEST_TOKEN -ErrorAction SilentlyContinue
        $secret.Dispose()
    }
} finally {
    Pop-Location
}

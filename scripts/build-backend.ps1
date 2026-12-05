$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$Backend = Join-Path $RepoRoot "backend"
$VenvPython = Join-Path $Backend ".venv\Scripts\python.exe"
$ModelDir = Join-Path $Backend "models\faster-whisper-small"

if (!(Test-Path $VenvPython)) {
    throw "Backend virtual environment missing. Create backend\.venv and install requirements-desktop.txt."
}
Push-Location $Backend
try {
    & $VenvPython -m pip install -r requirements-desktop.txt
    if ($LASTEXITCODE -ne 0) { throw "Backend dependencies failed to install." }

    if (!(Test-Path (Join-Path $ModelDir "model.bin")) -or !(Test-Path (Join-Path $ModelDir "config.json"))) {
        Write-Host "Preparing multilingual offline ASR model for Windows installer..."
        & $VenvPython -m scripts.setup_voice_model
        if ($LASTEXITCODE -ne 0) { throw "Offline model download failed; Windows installer will not be labeled voice-ready." }
    }

    $pyinstallerArgs = @(
      "-m", "PyInstaller",
      "--noconfirm", "--clean", "--onefile", "--name", "voicegrocery-backend",
      "--paths", ".",
      "--add-data", "migrations;migrations",
      "--add-data", "alembic.ini;.",
      "--collect-all", "faster_whisper",
      "--collect-all", "ctranslate2",
      "--collect-all", "av",
      "--collect-all", "tokenizers",
      "--collect-all", "tzdata",
      "--hidden-import", "pandas",
      "--hidden-import", "openpyxl",
      "--hidden-import", "app.main",
      "--hidden-import", "app.models",
      "run_server.py"
    )
    & $VenvPython @pyinstallerArgs
    if ($LASTEXITCODE -ne 0) { throw "PyInstaller failed to package the backend." }
} finally {
    Pop-Location
}

$BackendExe = Join-Path $Backend "dist\voicegrocery-backend.exe"
if (!(Test-Path $BackendExe)) { throw "Backend executable was not created." }
Write-Host "Backend executable: $BackendExe"
Write-Host "Bundled offline speech model: $ModelDir"

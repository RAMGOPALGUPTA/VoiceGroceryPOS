$ErrorActionPreference = "Stop"
$resources = Resolve-Path "frontend/release/win-unpacked/resources"
$model = (Resolve-Path "$resources/models/faster-whisper-small").Path
$env:VOICE_MODEL_PATH = $model
$db = (Join-Path $env:RUNNER_TEMP "voicepos-smoke.db").Replace([char]92, [char]47)
$env:DATABASE_URL = "sqlite:///$db"
$executable = (Resolve-Path "$resources/backend/voicegrocery-backend.exe").Path
$backendDir = $env:RUNNER_TEMP
$process = Start-Process -FilePath $executable -WorkingDirectory $backendDir -PassThru -NoNewWindow
try {
  $ready = $false
  for ($i = 0; $i -lt 100; $i++) {
    if ($process.HasExited) { throw "Packaged backend exited during startup with code $($process.ExitCode)" }
    try {
      $health = Invoke-RestMethod "http://127.0.0.1:8000/health" -TimeoutSec 2
      if ($health.database -eq "connected") { $ready = $true; break }
    } catch { Start-Sleep -Seconds 1 }
  }
  if (!$ready) { throw "Packaged backend health check never became ready." }
  $voice = Invoke-RestMethod "http://127.0.0.1:8000/api/v1/voice/status" -TimeoutSec 10
  if (!$voice.enabled) { throw "Bundled offline ASR is not ready: $($voice.message)" }
  $sample = Get-Item "test-audio/spoken.webm"
  $transcript = Invoke-RestMethod `
    -Uri "http://127.0.0.1:8000/api/v1/voice/transcribe" `
    -Method Post -Form @{file = $sample} -TimeoutSec 180
  if ($transcript.text -notmatch "rice" -or $transcript.text -notmatch "sugar") {
    throw "Unexpected offline transcript: $($transcript.text)"
  }
  Write-Host "Bundled speech engine returned: $($transcript.text)"
} finally {
  if (!$process.HasExited) { taskkill.exe /PID $process.Id /T /F }
}

# Windows build and delivery

GitHub Actions runs on pushes and pull requests to main. A maintainer can also
start quality-checks manually. The workflow has read-only repository permissions.

1. The backend job checks Ruff formatting and lint, migrates a fresh SQLite
   database, runs the tests and creates a synthetic WebM/Opus grocery order.
2. The frontend job installs the lockfile with npm ci, checks formatting, builds
   the production renderer and checks both Electron entry points.
3. After both jobs pass, Windows packages the Python API with PyInstaller
   and builds the x64 NSIS installer with Electron Builder.
4. The package test launches the API **from win-unpacked/resources** with an
   isolated database. It checks startup, voice readiness and offline transcription
   of the synthetic order. The returned text must contain rice and sugar.
5. Download VoiceGroceryPOS-Windows-Installer from the successful run's
   Artifacts section. Extract the zip. Compare each installer hash with the
   accompanying .sha256 file using PowerShell.

```powershell
Get-FileHash -Algorithm SHA256 *.exe
```

Artifacts are unsigned test builds. A checksum can detect a corrupt download.
A release for customers still needs publisher signing and testing on the target
counter. No workflow publishes a public release or modifies a store database.

## Build from a Windows checkout

Use Python 3.12, Node 22 and PowerShell. Run from the repository root.

```powershell
py -3.12 -m venv backend/.venv
Set-Location frontend
npm ci
npm run desktop:package
```

The build script installs the desktop dependencies and downloads the model
if absent. The first build needs internet. Keep the entire installer intact.
The installed app uses the local model and stores voicegrocery.db in Electron's
per-user data directory. Development uses a separate database in backend by
default. Close any development server before launching the installed app.

## Before switching a live counter

- Close the app and ensure its backend has exited. Back up the database and
  any companion SQLite files together. Check the backup in a separate folder.
- On a test account, disconnect the network, launch twice and confirm the
  catalog persists. Speak known Hindi, Punjabi and English orders into the
  actual microphone. Review each quantity and price before approving.
- Record a test sale and refund. Compare stock before and after, check the
  daily report and print to the actual thermal printer.
- If an upgrade fails, close the app, preserve the failed database for
  diagnosis and restore a compatible installer and matching verified backup.
  Reconcile any sales since the backup before resuming checkout.

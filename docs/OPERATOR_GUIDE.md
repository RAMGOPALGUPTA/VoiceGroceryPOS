# SmartVoice POS – Windows operator guide

## What this pilot supports

SmartVoice POS is an offline-first, single-counter retail POS. It includes:

- Product catalogue with local SKU/barcode search, category filters and manual creation
- Inventory adjustment with a stock movement ledger, archive and restore
- CSV/XLSX import preview and transactional commit
- Cart quantity controls, bill drafts, payment-method selection and confirmed checkout
- Transactional sales, idempotent checkout, receipt reprinting and full-sale refund records
- Revenue, recorded cost of goods sold (COGS), gross profit, gross margin and daily trend chart
- Optional push-to-talk speech-to-text that proposes item/quantity matches for cashier review
- Light/dark interface themes

### Data guarantees and limits

- Every checkout re-reads product prices and stock from SQLite on the server. The browser does **not** set authoritative sale prices.
- Pressing **Take payment** opens a confirmation; the sale is written only after operator confirmation.
- A refund marks the full receipt refunded, restores stock and reverses its sales contribution. It does **not** initiate a cash, card or UPI money transfer; the cashier must repay the customer separately.
- Gross profit equals **net sales excluding tax – recorded COGS**. It is **not** net profit: rent, wages, electricity, wastage and financing costs are not tracked.
- Product costs are snapshots taken at checkout. When cost is unknown, the report marks profit **Incomplete** instead of assuming cost is zero. Sales before the snapshot migration do not gain guessed costs.
- Deleting a product archives it; history remains intact, and the stock screen can restore it.
- The pilot uses a local SQLite database and does not sync multiple tills or cloud accounts.
- Receipt printing uses the operating-system print dialog. Direct TVS RP3160 Gold thermal printing, paper calibration and driver behavior must be tested on the actual printer.

## Run locally for development (Windows PowerShell)

From a fresh clone:

```powershell
cd D:\VoicePOS\VoiceGroceryPOS\backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
alembic upgrade head
python -m scripts.seed_sample_data
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The backend applies Alembic schema migrations on startup. Back up the database before importing real stock; the migration process creates an automatic snapshot when a schema upgrade is needed.

In a second PowerShell terminal:

```powershell
cd D:\VoicePOS\VoiceGroceryPOS\frontend
npm install
npm run desktop:dev
```

The Electron app probes an already-running backend before spawning another one.

## Enable local voice in development

```powershell
cd D:\VoicePOS\VoiceGroceryPOS\backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements-voice.txt
python -m scripts.setup_voice_model
```

The last command downloads a multilingual Faster-Whisper Small model **once** into `backend/models/faster-whisper-small`. The model and `faster-whisper` library must both be present for recording to work. Runtime inference makes no network requests. Confirm installation at:

`http://127.0.0.1:8000/api/v1/voice/status`

The Windows installer build also downloads and bundles the model and required inference libraries. Building the installer therefore needs internet access; running the installed application does not.

### Voice-to-bill workflow

1. Click **Voice entry**; the control becomes **Stop recording** and shows a listening indicator.
2. Say a concise item/quantity phrase in Hindi, Punjabi or English, for example: “do kilo chawal aur ek packet namak”.
3. Click **Stop recording**. Recognition runs *after* recording ends; it is not word-by-word streaming transcription.
4. Review the text and correct any speech-recognition errors before selecting **Match transcript with inventory**.
5. Compare suggested products, quantities and prices. Add selected items or choose **Add all reviewed items to bill**.
6. Review the bill and explicitly confirm payment. Voice never bypasses cashier approval.

If the local model is not ready, the Voice Entry button opens a text-testing panel, not an imaginary microphone transcription result.

Actual Punjabi/Hindi code-mixing accuracy, speed and noise tolerance remain **unverified** until measured on the target Windows machine. Any low-confidence or unmatched phrase must be reviewed manually.

## Inventory and reports

In **Stock**, Edit changes product name, selling and purchase prices; Adjust records signed quantity movements; Delete archives. Open **Archived products** to reactivate them. Do not invent cost prices: enter actual purchase costs from supplier invoices.

In **Sales**, open receipts to print/reprint. **Refund** records a full-sale refund only after entering a reason.

In **Reports**, inspect receipts, net ex-tax sales, recorded COGS, gross profit, margin, missing-cost warnings and the 14-day trend. Older completed sales may be uncosted.

## Safe deployment

- The Windows installer is built in GitHub Actions under `quality-checks` after backend/frontend checks.
- The packaged backend and speech model must pass the Windows smoke test before the installer artifact is considered validated.
- The SQLite DB lives in Electron's writable application data directory, separate from the installed binaries. Do not remove it on upgrade.
- A local SQLite backup is generated when schema migrations are needed. To restore one, **close the app first**, copy the database to a safe location, then replace the inactive database with the chosen backup.
- Local runtime and Windows printer/microphone tests are still needed before shop deployment.

# VoiceGroceryPOS (SmartVoice POS)

Offline-first, voice-assisted grocery billing and inventory management for a single Windows counter.

[Quality checks and Windows builds](https://github.com/RAMGOPALGUPTA/VoiceGroceryPOS/actions/workflows/quality.yml) · [API setup](backend/README.md) · [Desktop setup](frontend/README.md) · [Offline voice](docs/VOICE_PIPELINE.md)

The desktop app supports manual and voice-assisted checkout, spreadsheet
imports, receipts, full refunds, stock tracking and gross profit reporting.
The Windows build bundles the offline model. Validate shop speech and printer
output before live use.

## Overview

VoiceGroceryPOS is designed to let a grocery counter operator create a proposed bill by speaking product names and quantities in Punjabi, Hindi, English, or mixed speech. Audio is processed locally. The application transcribes speech, extracts product names/quantities/units, resolves items against the store's inventory, validates price and stock, calculates the bill deterministically, and prints only after operator confirmation.

The first release is a controlled pilot using 10–15 illustrative sample products. It must pass functional and accuracy tests before any real store inventory is imported.

## Goals

- Windows desktop application; one store and one counter initially.
- Offline operation for normal billing, speech processing, inventory, and printing.
- Push-to-talk voice capture.
- Punjabi + Hindi + English mixed-speech support, measured on real evaluation samples.
- Excel/CSV inventory import with column mapping, validation, preview, and explicit stock update modes.
- Deterministic prices, unit conversion, stock validation, and billing.
- Operator confirmation before sale commit.
- Thermal receipt printing, print retry, and reprint support.
- Local database, audit history, backup/restore, and Windows installer.

## Non-goals for the pilot

- Multi-store SaaS or multi-counter synchronization.
- Cloud ASR or cloud database dependency.
- Payment gateway integration.
- Unattended auto-checkout.
- Demand prediction and advanced analytics.
- Barcode integration (future enhancement).

## Finalized technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Desktop shell | Electron | Windows app lifecycle and secure process management |
| Frontend | React + Vite | Billing and inventory UI |
| Styling | Tailwind CSS | UI styling |
| Backend | Python 3.11+ + FastAPI/Uvicorn | Local APIs and application services |
| Validation | Pydantic | Request/response schemas |
| Database | SQLite | Local persistent store |
| ORM/migrations | SQLAlchemy 2.x + Alembic | Data access and schema evolution |
| ASR | Replaceable offline adapter | Punjabi/Hindi/English transcription |
| ASR candidates | Whisper multilingual Small; AI4Bharat Indic-Transcribe; optional IndicConformer comparison | Benchmark before final selection |
| NLP | Custom deterministic Python parser | Numbers, fractions, units, product phrases, commands |
| Product matching | Exact aliases + normalization + RapidFuzz | Catalog product resolution |
| Excel | Pandas + OpenPyXL | XLSX/CSV import/export |
| Money | Python Decimal; integer paise for persisted totals | Financial correctness |
| Printing | Windows spooler first; ESC/POS adapter after hardware verification | Receipt printing |
| Packaging | PyInstaller + Electron Builder | Offline Windows installer |
| Version control | Git + GitHub | Source control and collaboration |

The current model is multilingual Whisper Small running through faster-whisper.
Benchmark on the store PC before changing model size or compute settings.

## Architecture

```mermaid
flowchart TD
    OP[Shopkeeper] --> UI[Electron Desktop App]
    UI --> REACT[React Billing / Inventory UI]
    REACT --> API[Local FastAPI API<br/>127.0.0.1]
    API --> AUDIO[Audio Capture / Preprocessing]
    AUDIO --> ASR[Offline ASR Adapter]
    ASR --> NLU[Normalizer + Quantity / Unit Parser]
    NLU --> MATCH[Alias + Product Matcher]
    MATCH --> REVIEW[Operator Review]
    REVIEW --> BILL[Deterministic Billing Service]
    BILL --> DB[(SQLite)]
    BILL --> STOCK[Stock Movement Service]
    STOCK --> DB
    BILL --> PRINT[Receipt Builder / Print Queue]
    PRINT --> SPOOL[Windows Spooler / Verified ESC-POS]
    XLS[Excel / CSV] --> IMPORT[Import Preview + Validation]
    IMPORT --> DB
```

### Responsibility boundaries

- ASR produces transcript; it never changes inventory.
- NLP extracts candidate items, quantities, units, and commands; it never chooses a price.
- Product matcher resolves to product IDs from the local catalog.
- Ambiguous, low-confidence, inactive, or unavailable items require operator action.
- Backend retrieves authoritative prices and stock from SQLite.
- Billing uses Decimal and explicit unit conversions.
- Sale, invoice snapshots, payment, stock movements, and stock balance changes are committed atomically.
- Printing occurs after sale commit; print failure does not undo the sale.
- Reprinting never deducts stock again.

## Initial runtime

- FastAPI binds to loopback only: `127.0.0.1`.
- Electron manages the backend process in production.
- SQLite is the source of truth.
- Normal operation requires no internet.
- Customer data lives outside the installation directory, e.g. under `%ProgramData%\VoiceGroceryPOS\`.
- Source code and documentation live in GitHub; customer inventory, invoices, audio, and database do not.

## Main workflows

### 1. Inventory import

1. Upload XLSX/CSV.
2. Select worksheet and map columns.
3. Validate required fields, duplicate SKUs, prices, quantities, units, and conversion factors.
4. Preview new, updated, unchanged, and conflicting rows.
5. Choose explicit mode: **replace stock count** or **add incoming stock**.
6. Confirm and commit in a transaction.
7. Save import batch and row-level results.

Missing rows never delete products. Existing rows are matched by SKU, not fuzzy product name. Price changes are recorded. Stock changes create stock movements.

### 2. Voice-to-cart

1. Press/hold microphone.
2. Capture audio locally; release/stop to finish.
3. Run local ASR.
4. Normalize text and parse product phrases, quantities, fractions, and units.
5. Resolve aliases and catalog candidates.
6. Show transcript and matches for review.
7. Add approved products to the uncommitted cart.

### 3. Checkout

1. Backend reloads current price and stock.
2. Validate unit conversion and available stock.
3. Calculate subtotal, discounts, configured tax, and grand total.
4. Display preview.
5. Operator confirms payment method and checkout.
6. Backend revalidates and atomically writes sale, invoice snapshots, payment, and stock movements.
7. Queue receipt printing after commit.

### 4. Cart corrections

Initial supported intents: add item, remove item, change quantity, clear cart (with confirmation), show total, and request checkout/print. Cart corrections never modify inventory before sale commit.

## Logical database schema

| Table | Purpose / key fields |
|---|---|
| `categories` | id, name, parent_id |
| `products` | id, sku, name, brand, category_id, selling_price, cost_price, stock_quantity, stock_unit, sale_unit, conversion factor, barcode, tax_rate, reorder_level, is_active |
| `product_aliases` | id, product_id, alias, normalized_alias, language |
| `sales` | id, invoice_number, idempotency_key, status, subtotal, discount, tax, grand_total, timestamps |
| `sale_items` | id, sale_id, product_id, name/sku/unit/price/tax snapshots, quantity, line_total |
| `payments` | id, sale_id, method, amount, reference, status |
| `stock_movements` | id, product_id, quantity_delta, movement_type, reference, note, timestamp |
| `price_history` | id, product_id, old_price, new_price, source, changed_at |
| `inventory_imports` | id, filename, file_hash, worksheet, stock_mode, status, row counts |
| `inventory_import_rows` | id, import_id, row_number, SKU, status, message |
| `print_jobs` | id, sale_id, printer_name, status, attempts, last_error |
| `audit_logs` | id, actor, action, entity_type, entity_id, details, timestamp |
| `app_settings` | key, value, updated_at |

### Data integrity rules

- Use Python Decimal for calculations; store money as integer paise where practical.
- Never use binary float for money.
- Store quantities with decimal precision.
- Distinguish stock unit from sale unit; only configured conversion factors are allowed.
- A packet is not converted to grams unless its pack size is configured.
- Every stock change creates a stock movement in the same transaction.
- Invoice snapshots remain unchanged after catalog edits.
- Sale confirmation uses a unique idempotency key.
- Enable SQLite foreign keys and use explicit transaction boundaries.
- Back up before imports and schema migrations; test restore.

## API and repository layout

Check the [live route reference](http://127.0.0.1:8000/docs) while the API
is running. Health is served at /health. Other routes use /api/v1.

| Area | Routes |
|---|---|
| Voice | GET /voice/status, POST /voice/transcribe, POST /voice/interpret |
| Products | GET or POST /products, PATCH or DELETE /products/{id} |
| Inventory | GET /inventory/summary, GET /inventory/movements |
| Import | POST /inventory/import/preview, POST /inventory/import/{import_id}/commit |
| Billing | POST /sales/checkout, GET /sales, POST /sales/{id}/refund |
| Reports | GET /reports/summary, GET /reports/daily |

See [architecture](docs/ARCHITECTURE.md) for the React components, Electron
processes, routers, services and database migration layout.

## Development roadmap

| Milestone | Scope | Exit criteria |
|---|---|---|
| M0 | Architecture and documentation | Decisions/contracts reviewed |
| M1 | FastAPI, SQLite, SQLAlchemy, migrations, 10–15 sample products | CRUD, constraints, migrations tested |
| M2 | Excel import and inventory dashboard | Preview, duplicate handling, stock modes, rollback tested |
| M3 | Manual cart and billing | Decimal, unit conversion, stock, transaction tests pass |
| M4 | Offline ASR benchmark | Candidate selected using target-PC results |
| M5 | Parser, aliases, matching, ambiguity | Evaluation corpus and safe confirmation pass |
| M6 | Voice-to-cart and correction commands | No unresolved match reaches checkout |
| M7 | Printer integration | Print/reprint without duplicate sale |
| M8 | Electron and Windows installer | Clean offline installation passes |
| M9 | Store pilot | Backup, real inventory import, operator sign-off |

## Pilot targets (not yet measured)

- Database price retrieval: 100%.
- Tested arithmetic: 100%.
- Stock transaction consistency: 100%.
- Quantity extraction target: >=99%.
- Product identification target: >=98%.
- No silent selection of ambiguous products.
- Normal billing functions offline.
- Printer failure is retryable without a duplicate sale.

ASR word error rate, end-to-end latency, RAM, CPU, speaker variation, and shop noise must be measured separately. Targets are not claims of current performance.

## Security and privacy

- Bind backend to loopback; no LAN exposure by default.
- Electron context isolation on, Node integration off, restricted preload API, CSP, validated IPC.
- No arbitrary shell commands from voice or UI text.
- Validate spreadsheet file type, size, cells, and structure; never run macros.
- Audio stays local and is deleted after processing by default.
- No cloud ASR/database/telemetry in normal operation.
- Keep customer DB, invoices, audio, and backups out of Git.
- Use audit logs and tested backups.
- App updates must preserve customer data and back up before migrations.

## Windows packaging

- Build Vite frontend.
- Package Python backend using PyInstaller.
- Package Electron using Electron Builder.
- Bundle only ASR models whose license permits redistribution.
- Store customer data under a writable application-data directory outside Program Files.
- Installer must preserve DB and settings on upgrade.
- Customer should not need Python, Node.js, VS Code, or internet for normal use.
- Test on a clean Windows PC with no developer tools installed.

## Development

Use Python 3.12, Node 22 and Git. Follow the [backend guide](backend/README.md)
and [frontend guide](frontend/README.md). See [contributing](docs/CONTRIBUTING.md)
for formatting and test commands.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [API specification](docs/API_SPECIFICATION.md)
- [Voice pipeline](docs/VOICE_PIPELINE.md)
- [Inventory import](docs/INVENTORY_IMPORT.md)
- [Printing](docs/PRINTING.md)
- [Security and privacy](docs/SECURITY_AND_PRIVACY.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Architecture decisions](docs/DECISIONS.md)

## Pilot limitations

- Review speech suggestions and quantities before billing. Shop noise,
  regional accents and code-switching need evaluation on the target laptop.
- Payments and refunds are recorded locally. The cashier handles money transfers.
- The print dialog requires a working printer driver. Verify paper width and
  alignment with the actual thermal printer.
- The installer is unsigned. Back up the shop database before updating.

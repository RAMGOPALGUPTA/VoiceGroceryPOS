import { useState } from "react";
import { Boxes, X } from "lucide-react";
import { api, type ImportPreview } from "../lib/api";
import type { Register } from "../hooks/useRegister";

export function ImportDialog({
  setError,
  refresh,
  setShowImport,
}: Pick<Register, "setError" | "refresh" | "setShowImport">) {
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [stockMode, setStockMode] = useState<"replace" | "add">("replace");
  const [importBusy, setImportBusy] = useState(false);
  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!importBusy) setShowImport(false);
      }}
    >
      <section className="modal import-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <div className="section-kicker">STOCK MANAGEMENT</div>
            <h3>Import inventory</h3>
          </div>
          <button
            className="modal-close"
            onClick={() => setShowImport(false)}
            disabled={importBusy}
          >
            <X size={18} />
          </button>
        </div>
        {!preview ? (
          <div className="upload-area">
            <Boxes size={25} />
            <b>Choose your stock spreadsheet</b>
            <span>CSV or Excel (.xlsx). Up to 10 MB.</span>
            <label className="file-pick">
              Choose file
              <input
                type="file"
                accept=".csv,.xlsx,.xlsm"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setImportBusy(true);
                  try {
                    setPreview(await api.previewImport(file));
                    setError("");
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Import preview failed");
                  } finally {
                    setImportBusy(false);
                    event.target.value = "";
                  }
                }}
              />
            </label>
            <small>Required columns: SKU, product name, selling price.</small>
          </div>
        ) : (
          <>
            <div className="import-summary">
              <b>{preview.filename}</b>
              <span>
                {preview.row_count} rows · {preview.valid_count} valid · {preview.error_count}{" "}
                errors
              </span>
            </div>
            <label className="mode-label">
              How should stock quantities be applied?
              <select
                value={stockMode}
                onChange={(event) => setStockMode(event.target.value as "replace" | "add")}
              >
                <option value="replace">Replace current stock with spreadsheet quantity</option>
                <option value="add">Add spreadsheet quantity to current stock</option>
              </select>
            </label>
            <div className="preview-table">
              <div className="preview-head">
                <span>ROW / SKU</span>
                <span>PRODUCT</span>
                <span>ACTION</span>
                <span>VALIDATION</span>
              </div>
              {preview.rows.slice(0, 80).map((row) => (
                <div className="preview-row" key={row.row_number}>
                  <span>
                    #{row.row_number} · {row.sku || "—"}
                  </span>
                  <b>{row.name || "Unnamed"}</b>
                  <span>{row.action}</span>
                  <span className={row.errors.length ? "row-error" : "row-ok"}>
                    {row.errors.join(", ") || "Ready"}
                  </span>
                </div>
              ))}
            </div>
            {preview.rows.length > 80 && <small>Showing first 80 rows.</small>}
            <div className="import-actions">
              <button
                className="outline-action"
                disabled={importBusy}
                onClick={() => setPreview(null)}
              >
                Choose another file
              </button>
              <button
                className="save-product"
                disabled={importBusy || preview.error_count > 0}
                onClick={async () => {
                  setImportBusy(true);
                  try {
                    await api.commitImport(preview.import_id, stockMode);
                    setShowImport(false);
                    setPreview(null);
                    await refresh();
                  } catch (e) {
                    setError(e instanceof Error ? e.message : "Import could not be committed");
                  } finally {
                    setImportBusy(false);
                  }
                }}
              >
                {importBusy ? "Importing…" : "Commit import"}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

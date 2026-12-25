import { useState } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";
import type { Register } from "../hooks/useRegister";

export function EditProductDialog({
  setInventory,
  setError,
  setStockMovements,
  refresh,
  productAction,
  setProductAction,
  selectedProduct,
  setSelectedProduct,
  editName,
  setEditName,
  editSellingPrice,
  setEditSellingPrice,
  editCostPrice,
  setEditCostPrice,
  stockDelta,
  setStockDelta,
  stockNote,
  setStockNote,
}: Pick<
  Register,
  | "setInventory"
  | "setError"
  | "setStockMovements"
  | "refresh"
  | "productAction"
  | "setProductAction"
  | "selectedProduct"
  | "setSelectedProduct"
  | "editName"
  | "setEditName"
  | "editSellingPrice"
  | "setEditSellingPrice"
  | "editCostPrice"
  | "setEditCostPrice"
  | "stockDelta"
  | "setStockDelta"
  | "stockNote"
  | "setStockNote"
>) {
  const [actionBusy, setActionBusy] = useState(false);
  if (!(productAction && selectedProduct)) return null;
  return (
    <div className="modal-backdrop" onClick={() => !actionBusy && setProductAction(null)}>
      <form
        className="modal product-action-modal"
        onSubmit={async (event) => {
          event.preventDefault();
          setActionBusy(true);
          try {
            if (productAction === "edit") {
              const selling = Number(editSellingPrice);
              const cost = editCostPrice.trim() === "" ? null : Number(editCostPrice);
              if (
                !editName.trim() ||
                !Number.isFinite(selling) ||
                selling < 0 ||
                (cost !== null && (!Number.isFinite(cost) || cost < 0))
              )
                throw new Error("Enter valid product details and non-negative prices.");
              await api.updateProduct(selectedProduct.id, {
                name: editName.trim(),
                selling_price: editSellingPrice,
                cost_price: cost,
              });
            } else {
              const delta = Number(stockDelta);
              if (!Number.isFinite(delta) || delta === 0)
                throw new Error("Enter a non-zero quantity change.");
              await api.adjustStock(
                selectedProduct.id,
                stockDelta,
                stockNote.trim() || "Manual stock adjustment",
              );
            }
            setProductAction(null);
            setSelectedProduct(null);
            setInventory(await api.inventory());
            setStockMovements(await api.stockMovements(12));
            await refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Inventory operation failed");
          } finally {
            setActionBusy(false);
          }
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">INVENTORY MANAGEMENT</div>
            <h3>
              {productAction === "edit" ? "Edit product" : "Adjust stock"} ·{" "}
              {selectedProduct.name}
            </h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={() => setProductAction(null)}
            disabled={actionBusy}
          >
            <X size={18} />
          </button>
        </div>
        {productAction === "edit" ? (
          <>
            <label>
              Product name
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </label>
            <div className="form-grid">
              <label>
                Selling price (₹)
                <input
                  required
                  min="0"
                  type="number"
                  step="0.01"
                  value={editSellingPrice}
                  onChange={(e) => setEditSellingPrice(e.target.value)}
                />
              </label>
              <label>
                Cost price (₹)
                <input
                  min="0"
                  type="number"
                  step="0.01"
                  value={editCostPrice}
                  onChange={(e) => setEditCostPrice(e.target.value)}
                  placeholder="Unknown"
                />
              </label>
            </div>
            <p className="form-hint">
              Cost price is required for accurate gross-profit reporting. Empty means unknown.
            </p>
          </>
        ) : (
          <>
            <p className="form-hint">
              Current on hand: {selectedProduct.stock_quantity} {selectedProduct.stock_unit}.
              Positive quantity adds stock; negative quantity removes stock.
            </p>
            <label>
              Stock change
              <input
                required
                type="number"
                step="0.001"
                value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)}
                placeholder="e.g. 10 or -2"
              />
            </label>
            <label>
              Adjustment reason
              <input
                required
                value={stockNote}
                onChange={(e) => setStockNote(e.target.value)}
              />
            </label>
          </>
        )}
        <div className="import-actions">
          <button
            type="button"
            className="outline-action"
            onClick={() => setProductAction(null)}
            disabled={actionBusy}
          >
            Cancel
          </button>
          <button className="save-product" type="submit" disabled={actionBusy}>
            {actionBusy
              ? "Saving…"
              : productAction === "edit"
                ? "Save product"
                : "Apply stock adjustment"}
          </button>
        </div>
      </form>
    </div>
  );
}

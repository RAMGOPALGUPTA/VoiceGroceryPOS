import { X } from "lucide-react";
import { api } from "../lib/api";
import type { Register } from "../hooks/useRegister";

export function ArchiveDialog({
  setInventory,
  setError,
  setArchivedProducts,
  refresh,
  deleteCandidate,
  setDeleteCandidate,
}: Pick<
  Register,
  | "setInventory"
  | "setError"
  | "setArchivedProducts"
  | "refresh"
  | "deleteCandidate"
  | "setDeleteCandidate"
>) {
  if (!deleteCandidate) return null;
  return (
    <div className="modal-backdrop" onClick={() => setDeleteCandidate(null)}>
      <section
        className="modal receipt-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Delete product"
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">INVENTORY · DEACTIVATE</div>
            <h3>{deleteCandidate.name}</h3>
          </div>
          <button className="modal-close" onClick={() => setDeleteCandidate(null)}>
            <X size={18} />
          </button>
        </div>
        <p className="form-hint">
          The product will disappear from billing and active inventory. Historical sales and
          stock movements remain available. It can be restored from Archived Products.
        </p>
        <div className="import-actions">
          <button className="outline-action" onClick={() => setDeleteCandidate(null)}>
            Cancel
          </button>
          <button
            className="save-product"
            onClick={async () => {
              try {
                await api.deactivateProduct(deleteCandidate.id);
                setDeleteCandidate(null);
                setInventory(await api.inventory());
                setArchivedProducts(await api.archivedProducts());
                await refresh();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Product could not be archived");
              }
            }}
          >
            Deactivate product
          </button>
        </div>
      </section>
    </div>
  );
}

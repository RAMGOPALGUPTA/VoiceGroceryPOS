import { useState } from "react";
import { Plus, X } from "lucide-react";
import { api } from "../lib/api";
import type { Register } from "../hooks/useRegister";

export function NewProductDialog({
  setError,
  refresh,
  showAdd,
  setShowAdd,
}: Pick<Register, "setError" | "refresh" | "showAdd" | "setShowAdd">) {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [newCost, setNewCost] = useState("");
  const [newUnit, setNewUnit] = useState("piece");
  async function saveProduct(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api.createProduct({
        sku,
        name,
        selling_price: price,
        cost_price: newCost.trim() ? newCost : null,
        stock_quantity: stock,
        stock_unit: newUnit,
        sale_unit: newUnit,
      });
      setShowAdd(false);
      setName("");
      setSku("");
      setPrice("");
      setStock("");
      setNewCost("");
      setNewUnit("piece");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save product");
    }
  }

  if (!showAdd) return null;
  return (
    <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
      <form
        className="modal"
        onSubmit={saveProduct}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">PRODUCT CATALOGUE</div>
            <h3>Add a product</h3>
          </div>
          <button type="button" className="modal-close" onClick={() => setShowAdd(false)}>
            <X size={18} />
          </button>
        </div>
        <label>
          Product name
          <input
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Aashirvaad Atta 5kg"
          />
        </label>
        <label>
          SKU / item code
          <input
            required
            value={sku}
            onChange={(event) => setSku(event.target.value)}
            placeholder="e.g. ATT-005"
          />
        </label>
        <div className="form-grid">
          <label>
            Selling price (₹)
            <input
              required
              min="0"
              step="0.01"
              type="number"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </label>
          <label>
            Opening stock
            <input
              required
              min="0"
              step="0.001"
              type="number"
              value={stock}
              onChange={(event) => setStock(event.target.value)}
            />
          </label>
        </div>
        <div className="form-grid">
          <label>
            Purchase / cost price (₹)
            <input
              type="number"
              min="0"
              step="0.01"
              value={newCost}
              onChange={(event) => setNewCost(event.target.value)}
              placeholder="Needed for profit reporting"
            />
          </label>
          <label>
            Stock and sale unit
            <select
              className="form-select"
              value={newUnit}
              onChange={(event) => setNewUnit(event.target.value)}
            >
              <option value="piece">Piece</option>
              <option value="packet">Packet</option>
              <option value="kg">Kilogram</option>
              <option value="g">Gram</option>
              <option value="litre">Litre</option>
              <option value="ml">Millilitre</option>
            </select>
          </label>
        </div>
        <p className="form-hint">
          Set the cost price per stock unit. The system snapshots this figure when items are
          sold.
        </p>
        <button className="save-product" type="submit">
          <Plus size={16} /> Save product
        </button>
      </form>
    </div>
  );
}

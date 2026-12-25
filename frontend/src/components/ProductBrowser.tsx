import { useMemo, useState } from "react";
import { Barcode, Boxes, PackagePlus, Plus, Search, Command } from "lucide-react";
import { money, categoryFor, categories } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function ProductBrowser({
  products,
  add,
  setShowAdd,
  setShowImport,
  searchRef,
}: Pick<Register, "products" | "add" | "setShowAdd" | "setShowImport" | "searchRef">) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All items");
  const filtered = useMemo(
    () =>
      products.filter((product) => {
        const matches = (
          product.name +
          " " +
          product.sku +
          " " +
          (product.barcode || "") +
          " " +
          (product.brand || "")
        )
          .toLowerCase()
          .includes(search.toLowerCase());
        return matches && (category === "All items" || categoryFor(product) === category);
      }),
    [products, search, category],
  );
  return (
    <section className="browse-area">
      <div className="section-heading">
        <div>
          <div className="section-kicker">PRODUCTS</div>
          <h2>What are we selling?</h2>
        </div>
        <div className="heading-actions">
          <button
            className="outline-action"
            onClick={() => {
              setShowImport(true);
            }}
          >
            <Boxes size={15} /> Import sheet
          </button>
          <button className="outline-action" onClick={() => setShowAdd(true)}>
            <PackagePlus size={16} /> New item
          </button>
        </div>
      </div>
      <div className="search-row">
        <Search size={18} />
        <input
          ref={searchRef}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              const exact = products.find(
                (p) =>
                  p.sku.toLowerCase() === search.trim().toLowerCase() ||
                  p.barcode === search.trim(),
              );
              if (exact) {
                add(exact);
                setSearch("");
              } else if (filtered.length === 1) {
                add(filtered[0]);
                setSearch("");
              }
            }
          }}
          placeholder="Scan barcode or search product name…"
        />
        <kbd>
          <Command size={11} /> K
        </kbd>
      </div>
      <div className="category-strip">
        {categories.map((item) => (
          <button
            key={item}
            className={category === item ? "category-tab active" : "category-tab"}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="catalog-meta">
        <span>{filtered.length} ITEMS FOUND</span>
        <span>SELECT AN ITEM TO ADD TO BILL</span>
      </div>
      <div className="product-grid">
        {filtered.map((product, index) => (
          <button className="product-tile" key={product.id} onClick={() => add(product)}>
            <span className={"tile-mark mark-" + (index % 5)}>
              <Barcode size={21} />
            </span>
            <span className="tile-copy">
              <b>{product.name}</b>
              <small>
                {product.sku} · {product.stock_quantity} {product.stock_unit}
              </small>
            </span>
            <span className="tile-bottom">
              <strong>{money(Number(product.selling_price))}</strong>
              <i>
                <Plus size={15} />
              </i>
            </span>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="catalog-empty">
            <div className="empty-mark">
              <Boxes size={23} />
            </div>
            <b>
              {products.length === 0 ? "Your product shelf is empty" : "No matching products"}
            </b>
            <span>
              {products.length === 0
                ? "Add your first item or import your stock list."
                : "Try another search or category."}
            </span>
            {products.length === 0 && (
              <button onClick={() => setShowAdd(true)}>Add first product</button>
            )}
          </div>
        )}
      </div>
      <div className="catalog-footer">
        <span>
          <span className="key-dot" /> LOCAL CATALOGUE
        </span>
        <span>PRICES IN INR</span>
      </div>
    </section>
  );
}

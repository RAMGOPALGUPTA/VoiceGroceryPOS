import {
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  ShoppingCart,
  Store,
  CircleHelp,
} from "lucide-react";

import type { Register } from "../hooks/useRegister";

export function Sidebar({
  page,
  setPage,
  setShowHelp,
}: Pick<Register, "page" | "setPage" | "setShowHelp">) {
  return (
    <aside className="rail">
      <div className="rail-brand">
        <span className="brand-symbol">
          <Store size={19} />
        </span>
        <span>SV</span>
      </div>
      <div className="rail-rule" />
      <button
        className={page === "sale" ? "rail-link selected" : "rail-link"}
        title="Point of sale"
        onClick={() => setPage("sale")}
      >
        <ShoppingCart size={19} />
        <small>Sale</small>
      </button>
      <button
        className={page === "stock" ? "rail-link selected" : "rail-link"}
        title="Inventory"
        onClick={() => setPage("stock")}
      >
        <Boxes size={19} />
        <small>Stock</small>
      </button>
      <button
        className={page === "sales" ? "rail-link selected" : "rail-link"}
        title="Sales history"
        onClick={() => setPage("sales")}
      >
        <ClipboardList size={19} />
        <small>Sales</small>
      </button>
      <button
        className={page === "reports" ? "rail-link selected" : "rail-link"}
        title="Reports"
        onClick={() => setPage("reports")}
      >
        <ChartNoAxesCombined size={19} />
        <small>Reports</small>
      </button>
      <div className="rail-spacer" />
      <button className="rail-link" title="Help and setup" onClick={() => setShowHelp(true)}>
        <CircleHelp size={18} />
        <small>Help</small>
      </button>
      <div className="rail-user">RG</div>
    </aside>
  );
}

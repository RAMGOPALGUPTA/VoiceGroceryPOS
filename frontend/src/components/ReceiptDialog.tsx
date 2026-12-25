import { X } from "lucide-react";

import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function ReceiptDialog({
  lastSale,
  setLastSale,
}: Pick<Register, "lastSale" | "setLastSale">) {
  if (!lastSale) return null;
  return (
    <div className="modal-backdrop">
      <section className="modal receipt-modal">
        <div className="modal-heading">
          <div>
            <div className="section-kicker">PAYMENT COMPLETE</div>
            <h3>{lastSale.receipt_number}</h3>
          </div>
          <button className="modal-close" onClick={() => setLastSale(null)}>
            <X size={18} />
          </button>
        </div>
        <p>
          {lastSale.status === "refunded"
            ? "This sale has been refunded."
            : "Sale saved. Stock was deducted and payment recorded."}
        </p>
        <div className="receipt-lines">
          {lastSale.items.map((item, index) => (
            <div key={index}>
              <span>
                {item.name_snapshot} × {item.quantity}
              </span>
              <b>{money(Number(item.line_total))}</b>
            </div>
          ))}
        </div>
        <div className="receipt-total">
          <span>Total paid</span>
          <b>{money(Number(lastSale.grand_total))}</b>
        </div>
        <button className="save-product" onClick={() => window.print()}>
          Print receipt
        </button>
      </section>
    </div>
  );
}

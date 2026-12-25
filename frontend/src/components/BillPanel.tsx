import { useState } from "react";
import { CloudOff, Plus, Trash2, Minus, ReceiptText } from "lucide-react";
import { money, type CartLine } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function BillPanel({
  products,
  health,
  setError,
  paymentMethod,
  setPaymentMethod,
  checkoutBusy,
  cart,
  setCart,
  setShowConfirmCheckout,
  checkoutKeyRef,
  subtotal,
  itemCount,
  taxTotal,
  amountDue,
  changeQty,
}: Pick<
  Register,
  | "products"
  | "health"
  | "setError"
  | "paymentMethod"
  | "setPaymentMethod"
  | "checkoutBusy"
  | "cart"
  | "setCart"
  | "setShowConfirmCheckout"
  | "checkoutKeyRef"
  | "subtotal"
  | "itemCount"
  | "taxTotal"
  | "amountDue"
  | "changeQty"
>) {
  const [hasDraft, setHasDraft] = useState(() =>
    Boolean(window.localStorage.getItem("voicepos-draft")),
  );
  return (
    <aside className="bill-panel">
      <div className="bill-topline">
        <div>
          <div className="section-kicker">CURRENT TRANSACTION</div>
          <h2>New sale</h2>
        </div>
        <span className="bill-status">DRAFT</span>
      </div>
      <div className="bill-reference">
        <span>RECEIPT NO.</span>
        <b>NEW · AUTO ASSIGNED</b>
        <span className="bill-clock">COUNTER 01</span>
      </div>
      <div className="bill-column-head">
        <span>ITEM / DESCRIPTION</span>
        <span>QTY</span>
        <span>AMOUNT</span>
      </div>
      <div className="bill-items">
        {cart.map((line) => (
          <div className="bill-line" key={line.product.id}>
            <div className="bill-item-name">
              <b>{line.product.name}</b>
              <small>
                {money(Number(line.product.selling_price))} / {line.product.sale_unit}
              </small>
            </div>
            <div className="bill-qty">
              <button
                onClick={() => changeQty(line.product.id, -1)}
                aria-label="Decrease quantity"
              >
                <Minus size={12} />
              </button>
              <span>{line.quantity}</span>
              <button
                onClick={() => changeQty(line.product.id, 1)}
                aria-label="Increase quantity"
              >
                <Plus size={12} />
              </button>
            </div>
            <strong>{money(Number(line.product.selling_price) * line.quantity)}</strong>
          </div>
        ))}
        {cart.length === 0 && (
          <div className="bill-empty">
            <ReceiptText size={25} />
            <b>No items yet</b>
            <span>Choose products from the list to build this bill.</span>
          </div>
        )}
      </div>
      <div className="bill-calculation">
        <div>
          <span>Items</span>
          <b>{itemCount}</b>
        </div>
        <div>
          <span>Subtotal</span>
          <b>{money(subtotal)}</b>
        </div>
        <div>
          <span>Tax</span>
          <b>{money(taxTotal)}</b>
        </div>
        <div className="bill-total">
          <span>Amount due</span>
          <strong>{money(amountDue)}</strong>
        </div>
      </div>
      <button
        className="charge-button"
        disabled={cart.length === 0 || checkoutBusy || health !== "Connected"}
        onClick={() => setShowConfirmCheckout(true)}
      >
        <span>{checkoutBusy ? "Processing…" : "Take payment"}</span>
        <b>{money(amountDue)}</b>
      </button>
      <div className="payment-method">
        <label>
          Payment
          <select
            value={paymentMethod}
            onChange={(event) =>
              setPaymentMethod(event.target.value as "cash" | "upi" | "card" | "other")
            }
          >
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>
      <div className="bill-actions">
        <button
          onClick={() => {
            setCart([]);
            checkoutKeyRef.current = crypto.randomUUID();
          }}
          disabled={cart.length === 0}
        >
          <Trash2 size={14} /> Clear bill
        </button>
        <button
          disabled={cart.length === 0}
          onClick={() => {
            window.localStorage.setItem(
              "voicepos-draft",
              JSON.stringify(
                cart.map((line) => ({
                  product_id: line.product.id,
                  quantity: line.quantity,
                })),
              ),
            );
            setHasDraft(true);
            setCart([]);
            checkoutKeyRef.current = crypto.randomUUID();
          }}
        >
          <ReceiptText size={14} /> Save draft
        </button>
      </div>
      {hasDraft && (
        <button
          className="draft-restore"
          onClick={() => {
            try {
              const saved = JSON.parse(
                window.localStorage.getItem("voicepos-draft") || "[]",
              ) as { product_id: number; quantity: number }[];
              const found = saved
                .map((line) => ({
                  product: products.find((p) => p.id === line.product_id),
                  quantity: line.quantity,
                }))
                .filter((x): x is CartLine => Boolean(x.product) && x.quantity > 0);
              setCart(found);
              window.localStorage.removeItem("voicepos-draft");
              setHasDraft(false);
              checkoutKeyRef.current = crypto.randomUUID();
            } catch (e) {
              setError("Saved draft is invalid and cannot be restored.");
            }
          }}
        >
          Restore previously saved bill
        </button>
      )}
      <div className="bill-footnote">
        <CloudOff size={13} /> Local checkout · validates stock and prices before payment.
        Printing uses the Windows print dialog.
      </div>
    </aside>
  );
}

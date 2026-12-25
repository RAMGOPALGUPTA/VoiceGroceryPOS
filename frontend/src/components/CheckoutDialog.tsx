import { X } from "lucide-react";
import { api } from "../lib/api";
import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function CheckoutDialog({
  health,
  setError,
  refresh,
  paymentMethod,
  setLastSale,
  checkoutBusy,
  setCheckoutBusy,
  cart,
  setCart,
  showConfirmCheckout,
  setShowConfirmCheckout,
  checkoutKeyRef,
  amountDue,
}: Pick<
  Register,
  | "health"
  | "setError"
  | "refresh"
  | "paymentMethod"
  | "setLastSale"
  | "checkoutBusy"
  | "setCheckoutBusy"
  | "cart"
  | "setCart"
  | "showConfirmCheckout"
  | "setShowConfirmCheckout"
  | "checkoutKeyRef"
  | "amountDue"
>) {
  if (!showConfirmCheckout) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={() => !checkoutBusy && setShowConfirmCheckout(false)}
    >
      <section
        className="modal receipt-modal checkout-confirm"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Confirm payment"
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">CHECKOUT · FINAL REVIEW</div>
            <h3>Confirm customer payment</h3>
          </div>
          <button
            className="modal-close"
            disabled={checkoutBusy}
            onClick={() => setShowConfirmCheckout(false)}
          >
            <X size={18} />
          </button>
        </div>
        <p className="form-hint">
          This action records a completed sale and deducts stock. Check item quantities and the
          actual payment before confirming.
        </p>
        <div className="receipt-lines">
          {cart.map((line) => (
            <div key={line.product.id}>
              <span>
                {line.product.name} × {line.quantity}
              </span>
              <b>{money(Number(line.product.selling_price) * line.quantity)}</b>
            </div>
          ))}
        </div>
        <div className="receipt-total">
          <span>Amount to collect ({paymentMethod.toUpperCase()})</span>
          <b>{money(amountDue)}</b>
        </div>
        <div className="import-actions">
          <button
            className="outline-action"
            disabled={checkoutBusy}
            onClick={() => setShowConfirmCheckout(false)}
          >
            Cancel
          </button>
          <button
            className="save-product"
            disabled={checkoutBusy || !cart.length || health !== "Connected"}
            onClick={async () => {
              setCheckoutBusy(true);
              try {
                const sale = await api.checkout({
                  idempotency_key: checkoutKeyRef.current,
                  payment_method: paymentMethod,
                  discount: "0",
                  items: cart.map((line) => ({
                    product_id: line.product.id,
                    quantity: line.quantity,
                  })),
                });
                setLastSale(sale);
                setCart([]);
                setShowConfirmCheckout(false);
                checkoutKeyRef.current = crypto.randomUUID();
                await refresh();
              } catch (e) {
                setError(
                  e instanceof Error
                    ? e.message
                    : "Checkout failed. Retry safely without double billing.",
                );
              } finally {
                setCheckoutBusy(false);
              }
            }}
          >
            {checkoutBusy ? "Processing payment…" : "Confirm and record payment"}
          </button>
        </div>
      </section>
    </div>
  );
}

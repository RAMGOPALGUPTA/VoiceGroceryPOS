import { useState } from "react";
import { X } from "lucide-react";
import { api } from "../lib/api";
import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function RefundDialog({
  setSales,
  setError,
  refresh,
  refundCandidate,
  setRefundCandidate,
  refundReason,
  setRefundReason,
}: Pick<
  Register,
  | "setSales"
  | "setError"
  | "refresh"
  | "refundCandidate"
  | "setRefundCandidate"
  | "refundReason"
  | "setRefundReason"
>) {
  const [refundBusy, setRefundBusy] = useState(false);
  if (!refundCandidate) return null;
  return (
    <div className="modal-backdrop" onClick={() => !refundBusy && setRefundCandidate(null)}>
      <form
        className="modal receipt-modal"
        onClick={(event) => event.stopPropagation()}
        onSubmit={async (event) => {
          event.preventDefault();
          setRefundBusy(true);
          try {
            await api.refund(refundCandidate.id, refundReason.trim());
            setSales(await api.sales());
            setRefundCandidate(null);
            await refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Refund could not be recorded");
          } finally {
            setRefundBusy(false);
          }
        }}
      >
        <div className="modal-heading">
          <div>
            <div className="section-kicker">REFUND · FULL SALE</div>
            <h3>{refundCandidate.receipt_number}</h3>
          </div>
          <button
            type="button"
            className="modal-close"
            disabled={refundBusy}
            onClick={() => setRefundCandidate(null)}
          >
            <X size={18} />
          </button>
        </div>
        <p className="form-hint">
          This reverses the entire sale in reports and restores its stock. Return money to the
          customer separately; the app does not initiate bank or UPI refunds.
        </p>
        <div className="receipt-total">
          <span>Refund amount</span>
          <b>{money(Number(refundCandidate.grand_total))}</b>
        </div>
        <label>
          Reason for refund
          <input
            required
            minLength={3}
            maxLength={300}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="e.g. Returned items"
          />
        </label>
        <button
          type="submit"
          disabled={refundBusy || refundReason.trim().length < 3}
          className="save-product"
        >
          Confirm full refund and stock restore
        </button>
      </form>
    </div>
  );
}

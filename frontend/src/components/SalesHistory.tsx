import { money, saleProfit } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function SalesHistory({
  page,
  sales,
  setLastSale,
  setRefundCandidate,
  setRefundReason,
}: Pick<
  Register,
  "page" | "sales" | "setLastSale" | "setRefundCandidate" | "setRefundReason"
>) {
  if (!(page === "sales")) return null;
  return (
    <div className="data-table">
      <div className="data-head sales-data-head">
        <span>RECEIPT</span>
        <span>DATE</span>
        <span>PAYMENT</span>
        <span>SALES</span>
        <span>GROSS PROFIT</span>
        <span>STATUS</span>
        <span>ACTION</span>
      </div>
      {sales.map((sale) => (
        <div
          className="data-row clickable-row sales-data-row"
          key={sale.id}
          onClick={() => setLastSale(sale)}
          title="Open receipt details"
        >
          <b>{sale.receipt_number}</b>
          <span>{new Date(sale.created_at).toLocaleString()}</span>
          <span>{sale.payment_method.toUpperCase()}</span>
          <b>{money(Number(sale.grand_total))}</b>
          <b
            className={
              saleProfit(sale) !== null && saleProfit(sale)! < 0
                ? "loss-figure"
                : "profit-figure"
            }
          >
            {sale.status === "refunded"
              ? "Reversed"
              : saleProfit(sale) === null
                ? "Cost missing"
                : money(saleProfit(sale)!)}
          </b>
          <span className={sale.status === "completed" ? "stock-status" : "stock-status low"}>
            {sale.status}
          </span>
          <button
            className="table-action"
            onClick={(event) => {
              event.stopPropagation();
              setRefundCandidate(sale);
              setRefundReason("");
            }}
            disabled={sale.status !== "completed"}
          >
            Refund
          </button>
        </div>
      ))}
      {sales.length === 0 && <p className="module-empty">No completed sales yet.</p>}
    </div>
  );
}

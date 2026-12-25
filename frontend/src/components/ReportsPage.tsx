import { money } from "../lib/catalog";
import type { Register } from "../hooks/useRegister";

export function ReportsPage({
  page,
  reports,
  dailySales,
}: Pick<Register, "page" | "reports" | "dailySales">) {
  const dailyChartMax = Math.max(1, ...dailySales.map((d) => Number(d.net_sales_ex_tax)));
  if (!(page === "reports" && reports)) return null;
  return (
    <>
      <div className="module-stats financial-grid">
        <div>
          <small>TODAY'S RECEIPTS (INCLUDING TAX)</small>
          <b>{money(Number(reports.today_revenue))}</b>
          <span>{reports.today_sales_count} completed transactions</span>
        </div>
        <div>
          <small>TODAY'S GROSS PROFIT</small>
          <b>
            {reports.today_financials.gross_profit === null
              ? "Incomplete"
              : money(Number(reports.today_financials.gross_profit))}
          </b>
          <span>
            {reports.today_financials.gross_margin_percent === null
              ? "Cost data needed"
              : reports.today_financials.gross_margin_percent + "% margin"}
          </span>
        </div>
        <div>
          <small>ALL-TIME GROSS PROFIT</small>
          <b>
            {reports.all_time_financials.gross_profit === null
              ? "Incomplete"
              : money(Number(reports.all_time_financials.gross_profit))}
          </b>
          <span>{reports.all_time_financials.uncosted_lines} sales lines without cost</span>
        </div>
        <div>
          <small>COST OF GOODS SOLD</small>
          <b>{money(Number(reports.all_time_financials.cogs_recorded))}</b>
          <span>Recorded known purchase costs</span>
        </div>
        <div>
          <small>NET SALES EXCLUDING TAX</small>
          <b>{money(Number(reports.all_time_financials.net_sales_ex_tax))}</b>
          <span>{reports.all_time_sales_count} completed sales</span>
        </div>
        <div>
          <small>INVENTORY PURCHASE VALUE</small>
          <b>{money(Number(reports.inventory_cost_value))}</b>
          <span>{reports.products_missing_cost} products missing purchase cost</span>
        </div>
        <div>
          <small>LOW STOCK</small>
          <b>{reports.low_stock_count}</b>
        </div>
        <div>
          <small>STOCK UNITS (MIXED)</small>
          <b>{reports.inventory_units}</b>
          <span>Combined units shown for reference only</span>
        </div>
      </div>
      <section className="daily-chart">
        <div className="section-kicker">SALES TREND · LAST 14 DAYS</div>
        <h3>Daily net sales and gross profit</h3>
        <div className="daily-chart-grid">
          {dailySales.map((day) => (
            <div
              className="daily-chart-col"
              key={day.date}
              title={day.date + ": " + money(Number(day.net_sales_ex_tax))}
            >
              <div className="daily-bar-track">
                <div
                  className="daily-bar"
                  style={{
                    height:
                      (Math.max(0, Number(day.net_sales_ex_tax)) / dailyChartMax) * 100 + "%",
                  }}
                />
              </div>
              <small>{day.date.slice(5)}</small>
              <b>{day.gross_profit === null ? "N/A" : money(Number(day.gross_profit))}</b>
            </div>
          ))}
        </div>
        <p className="form-hint">
          Bars show sales before tax. Labels show gross profit; N/A means purchase costs are
          unavailable for that date.
        </p>
      </section>
      <p className="form-hint report-note">{reports.note}</p>
      {!reports.all_time_financials.profit_complete && (
        <p className="form-hint report-caution">
          Some purchase costs are missing. Gross profit is intentionally not displayed as an
          accurate total until all sales lines have cost snapshots.
        </p>
      )}
    </>
  );
}

import { useRegister } from "./hooks/useRegister";
import { Sidebar } from "./components/Sidebar";
import { StoreHeader } from "./components/StoreHeader";
import { ProductBrowser } from "./components/ProductBrowser";
import { BillPanel } from "./components/BillPanel";
import { InventoryPage } from "./components/InventoryPage";
import { SalesHistory } from "./components/SalesHistory";
import { ReportsPage } from "./components/ReportsPage";
import { VoiceInput } from "./components/VoiceInput";
import { CheckoutDialog } from "./components/CheckoutDialog";
import { RefundDialog } from "./components/RefundDialog";
import { HelpDialog } from "./components/HelpDialog";
import { ReceiptDialog } from "./components/ReceiptDialog";
import { ImportDialog } from "./components/ImportDialog";
import { ArchiveDialog } from "./components/ArchiveDialog";
import { EditProductDialog } from "./components/EditProductDialog";
import { NewProductDialog } from "./components/NewProductDialog";

export default function App() {
  const register = useRegister();
  return (
    <div className={"pos-app" + (register.darkMode ? " dark-theme" : "")}>
      <Sidebar {...register} />
      <main className="pos-main">
        <StoreHeader {...register} />
        <div
          className="pos-layout"
          style={{ display: register.page === "sale" ? "grid" : "none" }}
        >
          <ProductBrowser {...register} />
          <BillPanel {...register} />
        </div>

        {register.page !== "sale" && (
          <section className="module-page">
            <div className="section-kicker">
              {register.page === "stock"
                ? "INVENTORY CONTROL"
                : register.page === "sales"
                  ? "TRANSACTION LEDGER"
                  : "STORE PERFORMANCE"}
            </div>
            <h2>
              {register.page === "stock"
                ? "Stock on hand"
                : register.page === "sales"
                  ? "Sales history"
                  : "Reports overview"}
            </h2>
            <InventoryPage {...register} />
            <SalesHistory {...register} />
            <ReportsPage {...register} />
          </section>
        )}
        <footer className="work-footer">
          <div>
            <span className="footer-live" /> LOCAL MODE{" "}
            <span className="footer-divider">/</span> INVENTORY SYNCED FROM THIS DEVICE
          </div>
          <div>
            SMARTVOICE POS <b>0.1.0</b>
          </div>
        </footer>
      </main>
      <VoiceInput {...register} />
      <CheckoutDialog {...register} />
      <RefundDialog {...register} />
      <HelpDialog {...register} />
      <ReceiptDialog {...register} />
      {register.showImport && <ImportDialog {...register} />}
      <ArchiveDialog {...register} />
      <EditProductDialog {...register} />
      <NewProductDialog {...register} />
    </div>
  );
}

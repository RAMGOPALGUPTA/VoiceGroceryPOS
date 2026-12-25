import { useEffect, useState } from "react";
import {
  api,
  type Product,
  type Sale,
  type StockSummary,
  type StockMovement,
  type ReportSummary,
  type DailySales,
} from "../lib/api";

export function useStore() {
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState<"sale" | "stock" | "sales" | "reports">("sale");
  const [sales, setSales] = useState<Sale[]>([]);
  const [inventory, setInventory] = useState<StockSummary | null>(null);
  const [reports, setReports] = useState<ReportSummary | null>(null);
  const [dailySales, setDailySales] = useState<DailySales[]>([]);
  const [voiceReady, setVoiceReady] = useState(false);
  const [health, setHealth] = useState("Checking");
  const [error, setError] = useState("");
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [archivedProducts, setArchivedProducts] = useState<Product[]>([]);
  async function refresh() {
    try {
      const [productList, status] = await Promise.all([api.products(), api.health()]);
      setProducts(productList);
      setHealth(status.database === "connected" ? "Connected" : "Degraded");
      setError("");
      void api
        .voiceStatus()
        .then((value) => setVoiceReady(value.enabled))
        .catch(() => setVoiceReady(false));
    } catch (e) {
      setHealth("Offline");
      setVoiceReady(false);
      setError(e instanceof Error ? e.message : "Could not connect to the local service");
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    if (page === "stock")
      void api
        .inventory()
        .then(setInventory)
        .catch((e) => setError(e.message));
    if (page === "stock")
      void api
        .stockMovements(12)
        .then(setStockMovements)
        .catch((e) => setError(e.message));
    if (page === "stock")
      void api
        .archivedProducts()
        .then(setArchivedProducts)
        .catch((e) => setError(e.message));
    if (page === "sales")
      void api
        .sales()
        .then(setSales)
        .catch((e) => setError(e.message));
    if (page === "reports")
      void api
        .reports()
        .then(setReports)
        .catch((e) => setError(e.message));
    if (page === "reports")
      void api
        .dailyReports(14)
        .then(setDailySales)
        .catch((e) => setError(e.message));
  }, [page]);

  return {
    products,
    page,
    setPage,
    sales,
    setSales,
    inventory,
    setInventory,
    reports,
    dailySales,
    voiceReady,
    health,
    error,
    setError,
    stockMovements,
    setStockMovements,
    archivedProducts,
    setArchivedProducts,
    refresh,
  };
}
export type Store = ReturnType<typeof useStore>;

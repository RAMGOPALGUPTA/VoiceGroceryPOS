import type {
  Product,
  Sale,
  StockMovement,
  StockSummary,
  ReportSummary,
  DailySales,
  VoiceStatus,
  ImportPreview,
  Interpretation,
} from "./types";
export type * from "./types";

export const API_BASE = "http://127.0.0.1:8000/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const api = {
  previewImport: async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    const response = await fetch("http://127.0.0.1:8000/api/v1/inventory/import/preview", {
      method: "POST",
      body,
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || "Import preview failed");
    }
    return response.json() as Promise<ImportPreview>;
  },
  commitImport: (id: string, mode: "replace" | "add") =>
    request<{ status: string; processed_rows: number }>(
      `/inventory/import/${id}/commit?stock_mode=${mode}`,
      { method: "POST" },
    ),
  products: () => request<Product[]>("/products"),
  archivedProducts: () =>
    request<Product[]>("/products?include_inactive=true").then((list) =>
      list.filter((p) => !p.is_active),
    ),
  stockMovements: (limit = 15) =>
    request<StockMovement[]>(`/inventory/movements?limit=${limit}`),
  voiceStatus: () => request<VoiceStatus>("/voice/status"),
  interpretText: (transcript: string) =>
    request<Interpretation>("/voice/interpret", {
      method: "POST",
      body: JSON.stringify({ transcript }),
    }),
  transcribe: async (blob: Blob) => {
    const form = new FormData();
    form.append("file", blob, "voice.webm");
    const response = await fetch(`${API_BASE}/voice/transcribe`, {
      method: "POST",
      body: form,
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.detail || "Voice transcription failed");
    }
    const transcript = (await response.json()) as {
      text: string;
      language: string;
      language_probability: number;
    };
    if (!transcript.text?.trim()) {
      return {
        transcript: "",
        items: [],
        unmatched_text: "",
        confirmation_required: true,
      };
    }
    return request<Interpretation>("/voice/interpret", {
      method: "POST",
      body: JSON.stringify({ transcript: transcript.text }),
    });
  },
  checkout: (payload: {
    idempotency_key: string;
    payment_method: "cash" | "upi" | "card" | "other";
    discount: string;
    items: { product_id: number; quantity: number }[];
  }) =>
    request<Sale>("/sales/checkout", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sales: () => request<Sale[]>("/sales"),
  refund: (id: number, reason: string) =>
    request("/sales/" + id + "/refund", {
      method: "POST",
      body: JSON.stringify({
        idempotency_key: crypto.randomUUID(),
        reason,
        method: "cash",
      }),
    }),
  inventory: () => request<StockSummary>("/inventory/summary"),
  reports: () => request<ReportSummary>("/reports/summary"),
  dailyReports: (days = 14) => request<DailySales[]>(`/reports/daily?days=${days}`),
  updateProduct: (
    id: number,
    patch: Partial<
      Pick<
        Product,
        | "name"
        | "selling_price"
        | "brand"
        | "barcode"
        | "tax_rate"
        | "reorder_level"
        | "cost_price"
        | "is_active"
      >
    >,
  ) =>
    request<Product>("/products/" + id, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deactivateProduct: async (id: number) => {
    const response = await fetch(API_BASE + "/products/" + id, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.detail || "Product could not be deactivated");
    }
  },
  adjustStock: (id: number, delta: string, note: string) =>
    request("/inventory/products/" + id + "/adjustments", {
      method: "POST",
      body: JSON.stringify({ quantity_delta: delta, note }),
    }),
  createProduct: (product: Omit<Product, "id" | "is_active">) =>
    request<Product>("/products", {
      method: "POST",
      body: JSON.stringify(product),
    }),
  health: () =>
    fetch("http://127.0.0.1:8000/health").then((r) => r.json()) as Promise<{
      status: string;
      database: string;
    }>,
};

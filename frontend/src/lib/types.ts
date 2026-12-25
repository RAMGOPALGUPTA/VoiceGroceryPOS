export type Product = {
  id: number;
  sku: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
  selling_price: string | number;
  cost_price?: string | number | null;
  stock_quantity: string | number;
  stock_unit: string;
  sale_unit: string;
  reorder_level?: string | number;
  tax_rate?: string | number | null;
  is_active: boolean;
};

export type Sale = {
  id: number;
  receipt_number: string;
  status: string;
  subtotal: string;
  tax_total: string;
  discount_total: string;
  grand_total: string;
  payment_method: string;
  created_at: string;
  items: {
    product_id: number;
    name_snapshot: string;
    sku_snapshot: string;
    quantity: string;
    unit_price: string;
    unit_cost_snapshot?: string | null;
    line_cost_snapshot?: string | null;
    line_total: string;
    unit_snapshot: string;
  }[];
};
export type StockMovement = {
  id: number;
  product_id: number;
  quantity_delta: string;
  stock_unit: string;
  movement_type: string;
  reference_type: string | null;
  reference_id: string | null;
  note: string | null;
};
export type StockSummary = {
  product_count: number;
  low_stock_count: number;
  products: Product[];
};
export type FinancialTotals = {
  net_sales_ex_tax: string;
  cogs_recorded: string;
  gross_profit: string | null;
  gross_margin_percent: string | null;
  costed_lines: number;
  uncosted_lines: number;
  profit_complete: boolean;
};
export type ReportSummary = {
  today_sales_count: number;
  today_revenue: string;
  all_time_sales_count: number;
  all_time_revenue: string;
  low_stock_count: number;
  inventory_units: string;
  today_financials: FinancialTotals;
  all_time_financials: FinancialTotals;
  inventory_cost_value: string;
  products_missing_cost: number;
  note: string;
};
export type DailySales = {
  date: string;
  sales_count: number;
  receipts: string;
  net_sales_ex_tax: string;
  recorded_cogs: string;
  gross_profit: string | null;
  missing_cost_lines: number;
};
export type VoiceStatus = {
  enabled: boolean;
  package_available: boolean;
  model_available: boolean;
  model_path: string;
  message: string;
};
export type ImportRow = {
  row_number: number;
  sku?: string | null;
  name?: string | null;
  selling_price?: string | null;
  stock_quantity?: string | null;
  action: string;
  errors: string[];
};
export type ImportPreview = {
  import_id: string;
  filename: string;
  row_count: number;
  valid_count: number;
  error_count: number;
  rows: ImportRow[];
  stock_modes: string[];
};
export type Interpretation = {
  transcript: string;
  items: {
    product_id: number;
    name: string;
    quantity: string;
    unit: string;
    selling_price: string;
    confidence: number;
    requires_confirmation: boolean;
  }[];
  unmatched_text: string;
  confirmation_required: boolean;
};

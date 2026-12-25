import type { Product, Sale } from "./api";
export type CartLine = { product: Product; quantity: number };
export const categories = [
  "All items",
  "Staples",
  "Dairy",
  "Snacks",
  "Beverages",
  "Personal care",
  "Household",
];

export function categoryFor(product: Product) {
  const value = product.name.toLowerCase();
  if (/milk|curd|paneer|butter|cheese|ghee|yogurt/.test(value)) return "Dairy";
  if (/biscuit|chips|namkeen|chocolate|wafer|snack/.test(value)) return "Snacks";
  if (/juice|water|cola|drink|tea|coffee/.test(value)) return "Beverages";
  if (/soap|shampoo|toothpaste|brush|cream/.test(value)) return "Personal care";
  if (/clean|detergent|phenyl|dishwash|floor/.test(value)) return "Household";
  return "Staples";
}
export const saleProfit = (sale: Sale): number | null => {
  if (sale.status !== "completed") return null;
  if (sale.items.some((item) => item.line_cost_snapshot == null)) return null;
  return (
    Number(sale.subtotal) -
    Number(sale.discount_total) -
    sale.items.reduce((sum, item) => sum + Number(item.line_cost_snapshot), 0)
  );
};
export const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

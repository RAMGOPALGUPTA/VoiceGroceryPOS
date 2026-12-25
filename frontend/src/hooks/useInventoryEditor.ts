import { useState } from "react";
import { type Product } from "../lib/api";

export function useInventoryEditor() {
  const [productAction, setProductAction] = useState<"edit" | "adjust" | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editSellingPrice, setEditSellingPrice] = useState("");
  const [editCostPrice, setEditCostPrice] = useState("");
  const [stockDelta, setStockDelta] = useState("");
  const [stockNote, setStockNote] = useState("");
  const [deleteCandidate, setDeleteCandidate] = useState<Product | null>(null);

  function openEditor(product: Product, action: "edit" | "adjust") {
    setSelectedProduct(product);
    setEditName(product.name);
    setEditSellingPrice(String(product.selling_price));
    setEditCostPrice(product.cost_price == null ? "" : String(product.cost_price));
    setStockDelta("");
    setStockNote("Manual stock adjustment");
    setProductAction(action);
  }

  return {
    openEditor,
    productAction,
    setProductAction,
    selectedProduct,
    setSelectedProduct,
    editName,
    setEditName,
    editSellingPrice,
    setEditSellingPrice,
    editCostPrice,
    setEditCostPrice,
    stockDelta,
    setStockDelta,
    stockNote,
    setStockNote,
    deleteCandidate,
    setDeleteCandidate,
  };
}

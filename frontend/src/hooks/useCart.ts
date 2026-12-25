import type { Store } from "./useStore";
import { useState, useRef } from "react";
import { type Product, type Sale } from "../lib/api";
import { type CartLine } from "../lib/catalog";

export function useCart(setError: Store["setError"]) {
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card" | "other">("cash");
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [showConfirmCheckout, setShowConfirmCheckout] = useState(false);
  const checkoutKeyRef = useRef(crypto.randomUUID());
  const subtotal = cart.reduce(
    (sum, line) => sum + Number(line.product.selling_price) * line.quantity,
    0,
  );
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const taxTotal = cart.reduce(
    (sum, line) =>
      sum +
      (Number(line.product.selling_price) *
        line.quantity *
        Number(line.product.tax_rate || 0)) /
        100,
    0,
  );
  const amountDue = subtotal + taxTotal;

  function add(product: Product) {
    if (Number(product.stock_quantity) <= 0) {
      setError(product.name + " is out of stock");
      return;
    }
    setCart((current) => {
      const found = current.find((line) => line.product.id === product.id);
      return found
        ? current.map((line) =>
            line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
          )
        : [...current, { product, quantity: 1 }];
    });
  }
  function changeQty(id: number, delta: number) {
    setCart((current) =>
      current
        .map((line) =>
          line.product.id === id ? { ...line, quantity: line.quantity + delta } : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }

  return {
    paymentMethod,
    setPaymentMethod,
    lastSale,
    setLastSale,
    checkoutBusy,
    setCheckoutBusy,
    cart,
    setCart,
    showConfirmCheckout,
    setShowConfirmCheckout,
    checkoutKeyRef,
    subtotal,
    itemCount,
    taxTotal,
    amountDue,
    add,
    changeQty,
  };
}

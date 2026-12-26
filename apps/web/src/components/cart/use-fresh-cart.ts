"use client";

import { refreshCart } from "@sarhad/core";
import { useEffect, useState } from "react";

import { loadCartMenu, type CartBranch } from "@/app/[locale]/cart/actions";

import { useOrderStart } from "@/components/order-start/order-start-provider";

import { useCart } from "./cart-provider";

/**
 * Loads the cart's branch and re-prices the saved cart against today's menu
 * once per page view, and again when the visitor switches between delivery and
 * pickup (their prices can differ). Dishes that sold out or changed are dropped.
 */
export function useFreshCart() {
  const { cart, ready, replace } = useCart();
  const [branch, setBranch] = useState<CartBranch | null>(null);
  const [removed, setRemoved] = useState(0);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const { start } = useOrderStart();
  const type = start?.type ?? "delivery";
  const branchId = cart.branchId;
  const key = `${branchId}:${type}`;

  useEffect(() => {
    if (!ready || !branchId || checkedFor === key) return;
    let cancelled = false;
    loadCartMenu(branchId, type).then((res) => {
      if (cancelled) return;
      setCheckedFor(key);
      if (!res) {
        setRemoved(cart.lines.length);
        replace({ branchId: null, lines: [] });
        return;
      }
      setBranch(res.branch);
      const fresh = refreshCart(cart, res.items);
      setRemoved(fresh.removed);
      replace(fresh.cart);
    });
    return () => {
      cancelled = true;
    };
    // Re-check only when the branch or order type changes, not on every quantity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return {
    cart,
    ready,
    branch,
    removed,
    checked: !branchId || checkedFor === key,
  };
}

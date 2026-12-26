import { refreshCart, type BranchMenu, type OrderType } from "@sarhad/core";
import { useEffect, useState } from "react";

import { useCart } from "./cart";
import { supabase } from "./supabase";

export type CartBranch = {
  id: string;
  name_en: string;
  name_ar: string;
  accepts_delivery: boolean;
  accepts_pickup: boolean;
  open: boolean;
};

/**
 * Re-price the saved cart against the branch's live menu once per screen, and
 * again when the order type changes (delivery and pickup prices can differ).
 */
export function useFreshCart(wanted: OrderType = "delivery") {
  const { cart, ready, replace } = useCart();
  const [branch, setBranch] = useState<CartBranch | null>(null);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const [removed, setRemoved] = useState(0);
  const branchId = cart.branchId;
  const key = `${branchId}:${wanted}`;

  useEffect(() => {
    if (!ready || !branchId || checkedFor === key) return;
    let cancelled = false;
    (async () => {
      const [{ data: b }, { data: open }] = await Promise.all([
        supabase
          .from("branches")
          .select("id, name_en, name_ar, accepts_delivery, accepts_pickup, accepting_orders")
          .eq("id", branchId)
          .eq("is_active", true)
          .maybeSingle(),
        supabase.rpc("branch_is_open", { p_branch_id: branchId }),
      ]);
      // A branch that only delivers or only does pickup decides the type itself.
      const type =
        b && !b.accepts_delivery ? "pickup" : b && !b.accepts_pickup ? "delivery" : wanted;
      const { data: menu } = await supabase.rpc("get_branch_menu", {
        p_branch_id: branchId,
        p_type: type,
      });
      if (cancelled) return;
      setCheckedFor(key);
      if (!b) {
        setRemoved(cart.lines.length);
        replace({ branchId: null, lines: [] });
        return;
      }
      setBranch({ ...b, open: !!open && b.accepting_orders });
      const items = ((menu ?? []) as unknown as BranchMenu).flatMap((c) => c.items);
      const fresh = refreshCart(cart, items);
      setRemoved(fresh.removed);
      replace(fresh.cart);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return { cart, branch, removed, checked: ready && (!branchId || checkedFor === key) };
}

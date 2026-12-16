"use client";

import type { DeliveryAreaOption } from "@sarhad/core";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { usePathname, useRouter } from "@/i18n/navigation";
import {
  encodeOrderStart,
  ORDER_START_COOKIE,
  orderStartBranchId,
  type OrderStart,
  type StartBranch,
} from "@/lib/order-start-shared";

import { OrderStartDialog } from "./order-start-dialog";

type Ctx = {
  start: OrderStart | null;
  /** Branch whose menu applies to the current choice. */
  branchId: string | null;
  /** False when that branch is paused or outside its opening hours right now. */
  branchOpen: boolean;
  /** The saved choice stopped working (branch paused or area removed). */
  lost: boolean;
  openChooser: () => void;
};

const OrderStartCtx = createContext<Ctx | null>(null);

/** Pages where the chooser does not pop up on its own. */
const QUIET_PATHS = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/privacy",
  "/terms",
  "/orders",
  "/pay",
  "/account",
];

function saveCookie(start: OrderStart) {
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${ORDER_START_COOKIE}=${encodeURIComponent(encodeOrderStart(start))}; path=/; max-age=${oneYear}; samesite=lax`;
}

export function OrderStartProvider({
  initial,
  lost: initialLost = false,
  areas,
  branches,
  closedBranchIds = [],
  children,
}: {
  initial: OrderStart | null;
  lost?: boolean;
  areas: DeliveryAreaOption[];
  branches: StartBranch[];
  closedBranchIds?: string[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { cart, ready, replace } = useCart();
  const [start, setStart] = useState<OrderStart | null>(initial);
  const [open, setOpen] = useState(false);
  const [lost, setLost] = useState(initialLost);

  // First visit: ask delivery or pickup before anything else.
  useEffect(() => {
    if (start || (!lost && QUIET_PATHS.some((p) => pathname.startsWith(p)))) return;
    // Opening the dialog has to wait for the browser (it is a modal <dialog>).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(true);
    // Only on arrival, not on every page change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The cart follows the branch that will make the order; prices are checked again there.
  const startBranchId = orderStartBranchId(start);
  useEffect(() => {
    if (ready && startBranchId && cart.lines.length > 0 && cart.branchId !== startBranchId) {
      replace({ branchId: startBranchId, lines: cart.lines });
    }
  }, [ready, startBranchId, cart, replace]);

  const choose = useCallback(
    (next: OrderStart) => {
      saveCookie(next);
      setStart(next);
      setLost(false);
      setOpen(false);
      if (pathname === "/menu" || pathname === "/cart" || pathname === "/checkout") {
        router.refresh();
      } else {
        router.push("/menu");
      }
    },
    [pathname, router],
  );

  const closedKey = closedBranchIds.join(",");
  const value = useMemo<Ctx>(() => {
    const branchId = orderStartBranchId(start);
    return {
      start,
      branchId,
      branchOpen: !branchId || !closedKey.split(",").includes(branchId),
      lost,
      openChooser: () => setOpen(true),
    };
  }, [start, lost, closedKey]);

  return (
    <OrderStartCtx.Provider value={value}>
      {children}
      <OrderStartDialog
        open={open}
        onClose={() => setOpen(false)}
        areas={areas}
        branches={branches}
        current={start}
        lost={lost}
        onChoose={choose}
      />
    </OrderStartCtx.Provider>
  );
}

export function useOrderStart(): Ctx {
  const ctx = useContext(OrderStartCtx);
  if (!ctx) throw new Error("useOrderStart must be used inside OrderStartProvider");
  return ctx;
}

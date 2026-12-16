import "server-only";

import { isOpenAt, type DeliveryAreaOption } from "@sarhad/core";
import { cookies } from "next/headers";
import { cache } from "react";

import { hasSupabaseEnv } from "./env";
import { getBranches } from "./menu";
import {
  decodeOrderStart,
  ORDER_START_COOKIE,
  type OrderStart,
  type StartBranch,
} from "./order-start-shared";
import { createClient } from "./supabase/server";

/** Areas customers can order delivery to, one row per area, grouped later by city. */
export const getAreaOptions = cache(async (): Promise<DeliveryAreaOption[]> => {
  if (!hasSupabaseEnv()) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_delivery_areas");
  return data ?? [];
});

/**
 * Branches customers can pick up from. A branch that is paused in the back
 * office ("Stop orders") is left out until it takes orders again.
 */
export const getPickupBranches = cache(async (): Promise<StartBranch[]> => {
  const now = new Date();
  return (await getBranches())
    .filter((b) => b.accepts_pickup && b.accepting_orders)
    .map((b) => ({
      id: b.id,
      slug: b.slug,
      name_en: b.name_en,
      name_ar: b.name_ar,
      address_en: b.address_en,
      address_ar: b.address_ar,
      open: b.accepting_orders && isOpenAt(b.opening_hours, now, b.timezone),
    }));
});

/** Branches that cannot take an order right now: paused, or outside opening hours. */
export const getClosedBranchIds = cache(async (): Promise<string[]> => {
  const now = new Date();
  return (await getBranches())
    .filter((b) => !b.accepting_orders || !isOpenAt(b.opening_hours, now, b.timezone))
    .map((b) => b.id);
});

/** Everything the delivery or pickup chooser needs, plus the visitor's saved choice. */
export const getOrderStart = cache(async () => {
  const [areas, branches, closedBranchIds, jar] = await Promise.all([
    getAreaOptions(),
    getPickupBranches(),
    getClosedBranchIds(),
    cookies(),
  ]);
  const saved = jar.get(ORDER_START_COOKIE)?.value;
  const start: OrderStart | null = decodeOrderStart(saved, areas, branches);
  // A saved choice that no longer resolves: its branch stopped taking orders,
  // or the area was removed. The visitor is told and asked to choose again.
  const lost = Boolean(saved) && !start;
  return { areas, branches, closedBranchIds, start, lost };
});

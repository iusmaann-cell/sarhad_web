import { describe, expect, it } from "vitest";

import { staffStatuses } from "./orders";
import { encodePosConnection } from "./pos";

describe("encodePosConnection", () => {
  it("packs the address and keys into one line the POS can read", () => {
    const code = encodePosConnection({
      url: "https://x.supabase.co",
      publishableKey: "pk",
      key: "secret",
    });
    expect(code).toMatch(/^sarhad-pos\.[A-Za-z0-9_-]+$/);
    const json = atob(code.slice("sarhad-pos.".length).replace(/-/g, "+").replace(/_/g, "/"));
    expect(JSON.parse(json)).toEqual({
      v: 1,
      url: "https://x.supabase.co",
      pub: "pk",
      key: "secret",
    });
  });
});

describe("staffStatuses", () => {
  it("is the normal list while the till does not have the order", () => {
    expect(staffStatuses("delivery", "pending", null)).toEqual(["accepted", "cancelled"]);
  });
  it("leaves finishing and cancelling to the till", () => {
    expect(staffStatuses("delivery", "accepted", "DL000001")).toEqual(["preparing"]);
    expect(staffStatuses("pickup", "ready", "T000001")).toEqual([]);
  });
});

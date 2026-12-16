"use client";

import { localized, type Locale } from "@sarhad/i18n";
import { BellRing } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";

import { pendingAlerts } from "@/app/(console)/orders/actions";

import {
  getServerSnapshot,
  getSnapshot,
  initSound,
  ring,
  setPending,
  setSound,
  subscribe,
} from "./alert-store";

const POLL_MS = 10_000;

type Branch = { id: string; name_en: string; name_ar: string };

/**
 * Watches every branch the staff member works in, on every back office page.
 * While an order waits to be accepted the bell rings every 10 seconds (when
 * sound is on) and a banner links to it.
 */
export function NewOrderAlerts({ branches }: { branches: Branch[] }) {
  const t = useTranslations("ops");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const { pending, sound, blocked } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    initSound();
    let stop = false;
    const poll = async () => {
      try {
        const list = await pendingAlerts();
        if (stop) return;
        setPending(list);
        if (list.length) ring();
      } catch {
        // Offline for a moment: try again on the next tick.
      }
    };
    void poll();
    const id = window.setInterval(poll, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  // The live board shows its own orders; elsewhere a banner points to them.
  if (!pending.length || pathname.startsWith("/orders")) {
    return blocked ? <SoundBlocked /> : null;
  }
  const first = pending[0]!;
  const branch = branches.find((b) => b.id === first.branch_id);
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border-2 border-brand-gold bg-brand-maroon p-4 text-brand-cream shadow-2xl print:hidden"
      data-testid="new-order-alert"
    >
      <BellRing className="size-6 shrink-0 animate-bounce text-brand-gold" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t("newOrders", { count: pending.length })}</p>
        {branch ? (
          <p className="text-sm text-brand-cream/80">{localized(branch, "name", locale)}</p>
        ) : null}
        {blocked || !sound ? (
          <button
            type="button"
            onClick={() => setSound(true)}
            className="mt-1 text-sm font-semibold text-brand-gold-light underline"
          >
            {t("soundOff")}
          </button>
        ) : null}
      </div>
      <Link
        href={`/orders?branch=${first.branch_id}`}
        className="rounded-md bg-brand-gold px-4 py-2 text-sm font-bold text-brand-maroon-deep hover:brightness-105"
      >
        {t("view")}
      </Link>
    </div>
  );
}

/** Sound was on, but the browser needs one click on the page before it can play. */
function SoundBlocked() {
  const t = useTranslations("ops");
  return (
    <button
      type="button"
      onClick={() => setSound(true)}
      className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-full border-2 border-brand-gold bg-brand-maroon px-4 py-2 text-sm font-semibold text-brand-cream shadow-xl print:hidden"
    >
      <BellRing className="size-4 text-brand-gold" aria-hidden />
      {t("tapForSound")}
    </button>
  );
}

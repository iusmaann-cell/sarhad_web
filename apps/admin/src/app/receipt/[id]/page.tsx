import { formatAddress, formatPrice } from "@sarhad/core";
import { localized, type Locale } from "@sarhad/i18n";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";

import { getOrderDetail } from "@/lib/orders";
import { requireStaff } from "@/lib/staff";

import { AutoPrint } from "./auto-print";

export async function generateMetadata({ params }: PageProps<"/receipt/[id]">): Promise<Metadata> {
  const t = await getTranslations("receipt");
  const order = await getOrderDetail((await params).id);
  return { title: order ? `${t("title")} #${order.order_number}` : t("title") };
}

/**
 * A receipt sized for an 80 mm thermal printer (it also prints fine on A4).
 * Opens from the live board or the order page and starts printing by itself.
 */
export default async function ReceiptPage({ params }: PageProps<"/receipt/[id]">) {
  await requireStaff();
  const { id } = await params;
  const [t, to, tc, tco, locale, format] = await Promise.all([
    getTranslations("receipt"),
    getTranslations("ops"),
    getTranslations("common"),
    getTranslations("checkout"),
    getLocale() as Promise<Locale>,
    getFormatter(),
  ]);
  const order = await getOrderDetail(id);
  if (!order) notFound();

  const a = order.address;
  const row = "flex justify-between gap-3";
  const rule = "my-2 border-t border-dashed border-black";
  const payment =
    order.payment_status === "paid"
      ? order.payment_method === "online"
        ? to("paidOnline")
        : to("paid")
      : order.payment_method === "online"
        ? to("awaitingPayment")
        : to("unpaid");

  return (
    <div className="min-h-screen bg-white py-6 text-black print:py-0">
      {/* 80 mm roll, no page margins: the printer's own margin is enough. */}
      <style>{`@page { size: 80mm auto; margin: 0; } @media print { body { background: #fff; } }`}</style>
      <AutoPrint printLabel={t("print")} closeLabel={t("close")} />
      <article
        className="mx-auto w-[72mm] font-mono text-[12px] leading-snug"
        data-testid="receipt"
      >
        <header className="grid justify-items-center gap-1 text-center">
          <Image src="/brand/logo.png" alt="" width={90} height={95} className="h-20 w-auto" />
          <p className="text-[15px] font-bold">{tc("brand")}</p>
          {order.branch ? <p>{localized(order.branch, "name", locale)}</p> : null}
          {order.branch && localized(order.branch, "address", locale) ? (
            <p>{localized(order.branch, "address", locale)}</p>
          ) : null}
          {order.branch?.phone ? <p dir="ltr">{order.branch.phone}</p> : null}
        </header>
        <div className={rule} />
        <p className="text-center text-[18px] font-bold">
          {t("orderNo", { number: order.order_number })}
        </p>
        <p className="text-center">
          {to(order.type)} ·{" "}
          {format.dateTime(new Date(order.created_at), { dateStyle: "short", timeStyle: "short" })}
        </p>
        <div className={rule} />
        <p className="font-bold">{order.customer_name}</p>
        <p dir="ltr" className="text-start">
          {order.customer_phone}
        </p>
        {order.type === "delivery" && a ? (
          <>
            <p>
              {formatAddress(a, {
                block: tco("block"),
                street: tco("street"),
                avenue: tco("avenue"),
                building: tco("building"),
                floor: tco("floor"),
                apartment: tco("apartment"),
              })}
            </p>
            {a.notes ? <p>{a.notes}</p> : null}
          </>
        ) : null}
        <div className={rule} />
        <ul className="grid gap-1.5">
          {order.items.map((i) => (
            <li key={i.id}>
              <div className={row}>
                <span className="font-bold">
                  {i.quantity}× {localized(i, "name", locale)}
                </span>
                <span className="tabular-nums">{formatPrice(i.line_total_fils, locale)}</span>
              </div>
              {i.options.length ? (
                <p className="ps-4">
                  {i.options.map((o) => localized(o, "name", locale)).join("، ")}
                </p>
              ) : null}
              {i.notes ? (
                <p className="ps-4">
                  {to("itemNote")}: {i.notes}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        <div className={rule} />
        <div className={row}>
          <span>{to("subtotal")}</span>
          <span className="tabular-nums">{formatPrice(order.subtotal_fils, locale)}</span>
        </div>
        {order.type === "delivery" ? (
          <div className={row}>
            <span>{to("deliveryFee")}</span>
            <span className="tabular-nums">{formatPrice(order.delivery_fee_fils, locale)}</span>
          </div>
        ) : null}
        {order.discount_fils > 0 ? (
          <div className={row}>
            <span>
              {to("discount")}
              {order.promo_code ? ` (${order.promo_code})` : ""}
            </span>
            <span className="tabular-nums">−{formatPrice(order.discount_fils, locale)}</span>
          </div>
        ) : null}
        <div className={`${row} text-[15px] font-bold`}>
          <span>{to("total")}</span>
          <span className="tabular-nums">{formatPrice(order.total_fils, locale)}</span>
        </div>
        <div className={row}>
          <span>{t("payment")}</span>
          <span className="font-bold">{payment}</span>
        </div>
        {order.notes ? (
          <>
            <div className={rule} />
            <p>
              <span className="font-bold">{to("notes")}: </span>
              {order.notes}
            </p>
          </>
        ) : null}
        <div className={rule} />
        <p className="text-center">{t("thanks")}</p>
      </article>
    </div>
  );
}

import { Button } from "@sarhad/ui";
import { UserRound } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { getUser, isGuest } from "@/lib/auth";

import { CartButton } from "./cart/cart-button";
import { LocaleSwitcher } from "./locale-switcher";
import { OrderChip } from "./order-start/order-chip";
import { SignOutButton } from "./sign-out-button";

export async function SiteHeader() {
  const [t, tc, session] = await Promise.all([
    getTranslations("nav"),
    getTranslations("common"),
    getUser(),
  ]);
  // A guest has a session (to follow their orders) but no account.
  const guest = isGuest(session);
  const user = guest ? null : session;
  const navLink =
    "hidden rounded-full px-3 py-2 text-sm font-semibold text-brand-cream/85 hover:bg-white/10 hover:text-brand-gold-light lg:inline-block";

  return (
    <header className="bg-badge sticky top-0 z-40 border-b-2 border-brand-gold shadow-[0_6px_20px_-12px_rgb(42_6_5/0.8)]">
      <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center gap-2 px-4 sm:gap-3">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={tc("brand")}>
          {/* The badge hangs below the bar a little, like a shop sign. */}
          <Image
            src="/brand/logo.png"
            alt=""
            width={96}
            height={102}
            className="relative top-3 h-[4.75rem] w-auto drop-shadow-[0_4px_8px_rgb(0_0_0/0.35)]"
            priority
          />
        </Link>
        <nav className="flex items-center gap-1" aria-label={tc("brand")}>
          <Link href="/menu" className={navLink}>
            {t("menu")}
          </Link>
          <Link href="/branches" className={navLink}>
            {t("branches")}
          </Link>
          {session ? (
            <Link href="/orders" className={navLink}>
              {t("orders")}
            </Link>
          ) : null}
        </nav>
        <OrderChip className="ms-auto max-w-[11rem] sm:max-w-[16rem]" />
        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <CartButton />
          {user ? (
            <>
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="rounded-full text-brand-cream hover:bg-white/10 hover:text-brand-gold-light lg:hidden"
                aria-label={t("account")}
              >
                <Link href="/account">
                  <UserRound className="size-5" />
                </Link>
              </Button>
              <span className="hidden lg:inline-flex">
                <SignOutButton
                  label={t("signOut")}
                  className="rounded-full border-brand-gold/70 bg-transparent text-brand-cream hover:bg-brand-gold hover:text-brand-maroon-deep"
                />
              </span>
            </>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="rounded-full text-brand-cream hover:bg-white/10 hover:text-brand-gold-light sm:hidden"
                aria-label={t("signIn")}
              >
                <Link href="/sign-in">
                  <UserRound className="size-5" />
                </Link>
              </Button>
              <Link
                href="/sign-in"
                className="hidden h-10 items-center rounded-full border border-brand-gold/70 px-4 text-sm font-bold text-brand-cream hover:bg-brand-gold hover:text-brand-maroon-deep sm:inline-flex"
              >
                {t("signIn")}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

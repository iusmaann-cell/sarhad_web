import { Alert } from "@sarhad/ui";
import { UserRound, UserRoundPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { continueAsGuest } from "@/app/[locale]/checkout/actions";
import { Link } from "@/i18n/navigation";

/** Before the address page: sign in for saved details, or order as a guest. */
export async function CheckoutGate({ failed }: { failed: boolean }) {
  const t = await getTranslations("checkout");
  const card = "grid content-start gap-4 rounded-[1.25rem] border border-border bg-card p-6";
  return (
    <div className="grid gap-4">
      {failed ? <Alert variant="destructive">{t("guestFailed")}</Alert> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <section className={card} data-testid="gate-account">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-maroon text-brand-gold">
            <UserRound className="size-6" aria-hidden />
          </span>
          <div className="grid gap-1">
            <h2 className="text-xl font-extrabold">{t("gateAccountTitle")}</h2>
            <p className="text-muted-foreground">{t("gateAccountBody")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/sign-in?next=/checkout"
              className="btn-brand inline-flex h-12 items-center justify-center px-6"
            >
              {t("gateSignIn")}
            </Link>
            <Link
              href="/sign-up?next=/checkout"
              className="inline-flex h-12 items-center justify-center rounded-full border-2 border-input px-6 font-bold hover:border-brand-red"
            >
              {t("gateSignUp")}
            </Link>
          </div>
        </section>
        <section className={card} data-testid="gate-guest">
          <span className="flex size-12 items-center justify-center rounded-2xl text-brand-maroon-deep [background-image:var(--brand-gradient)]">
            <UserRoundPlus className="size-6" aria-hidden />
          </span>
          <div className="grid gap-1">
            <h2 className="text-xl font-extrabold">{t("gateGuestTitle")}</h2>
            <p className="text-muted-foreground">{t("gateGuestBody")}</p>
          </div>
          <form action={continueAsGuest}>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center rounded-full border-2 border-brand-maroon px-6 font-bold text-brand-maroon hover:bg-brand-maroon hover:text-brand-cream"
            >
              {t("gateGuest")}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

import { Button } from "@sarhad/ui";
import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { signOut } from "@/app/actions";
import { ConsoleNav } from "@/components/console-nav";
import { LocaleToggle } from "@/components/locale-toggle";
import { NewOrderAlerts } from "@/components/orders/new-order-alerts";
import { staffBranches } from "@/lib/orders";
import { requireStaff } from "@/lib/staff";

export default async function ConsoleLayout({ children }: LayoutProps<"/">) {
  const staff = await requireStaff();
  const [t, tc, tn, branches] = await Promise.all([
    getTranslations("admin"),
    getTranslations("common"),
    getTranslations("nav"),
    staffBranches(staff),
  ]);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="bg-badge flex print:hidden flex-col gap-6 border-b-4 border-brand-gold p-4 md:sticky md:top-0 md:h-screen md:w-64 md:overflow-y-auto md:border-b-0 md:border-e-4 md:border-double">
        <div className="flex items-center gap-3">
          <Image
            src="/brand/logo.png"
            alt=""
            width={56}
            height={59}
            className="h-14 w-auto drop-shadow-[0_3px_6px_rgb(0_0_0/0.35)]"
            priority
          />
          <div>
            <p className="text-lg leading-tight font-bold text-brand-cream">{tc("brand")}</p>
            <p className="text-xs text-brand-gold-light">{t("title")}</p>
          </div>
        </div>
        <ConsoleNav isAdmin={staff.isAdmin} />
        <div className="mt-auto grid gap-2 border-t border-brand-gold/30 pt-4 text-sm">
          <div>
            <p className="font-medium text-brand-cream">{staff.name}</p>
            <p className="text-xs text-brand-cream/70">{t(`roles.${staff.primaryRole}`)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LocaleToggle buttonClassName="text-brand-cream hover:bg-white/10 hover:text-brand-gold-light" />
            <form action={signOut}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="border-brand-gold/70 bg-transparent text-brand-cream hover:bg-brand-gold hover:text-brand-maroon-deep"
              >
                {tn("signOut")}
              </Button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8 print:p-0">{children}</main>
      <NewOrderAlerts
        branches={branches.map(({ id, name_en, name_ar }) => ({ id, name_en, name_ar }))}
      />
    </div>
  );
}

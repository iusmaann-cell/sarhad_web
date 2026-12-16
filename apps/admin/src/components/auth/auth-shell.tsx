import Image from "next/image";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { LocaleToggle } from "../locale-toggle";
import { AuthCard } from "./auth-card";

export async function AuthShell(props: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const tc = await getTranslations("common");
  const t = await getTranslations("admin");
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-badge flex items-center justify-between border-b-2 border-brand-gold px-4 py-3">
        <span className="font-bold text-brand-cream">
          {tc("brand")} · <span className="text-brand-gold-light">{t("title")}</span>
        </span>
        <LocaleToggle buttonClassName="text-brand-cream hover:bg-white/10 hover:text-brand-gold-light" />
      </header>
      <main className="flex-1">
        <Image
          src="/brand/logo.png"
          alt={tc("brand")}
          width={140}
          height={148}
          className="mx-auto mt-10 h-32 w-auto drop-shadow-[0_6px_12px_rgb(74_6_6/0.25)]"
          priority
        />
        <AuthCard {...props} />
      </main>
    </div>
  );
}

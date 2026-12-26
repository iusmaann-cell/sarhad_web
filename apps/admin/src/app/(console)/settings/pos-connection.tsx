"use client";

import { minutesSince } from "@sarhad/core";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from "@sarhad/ui";
import { Copy, MonitorSmartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { createPosCode, disconnectPos } from "./actions";

export type PosStatus = {
  created_at: string;
  last_seen_at: string | null;
  menu_synced_at: string | null;
};

/** The POS server calls every few seconds; silence longer than this is a problem. */
const QUIET_MINUTES = 3;

/** Settings > POS: make the connection code, see whether the till is in touch. */
export function PosConnectionCard({
  status,
  links,
}: {
  status: PosStatus | null;
  links: { id: string; name: string; posName: string }[];
}) {
  const t = useTranslations("pos");
  const format = useFormatter();
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const seen = status?.last_seen_at ?? null;
  const live = seen !== null && minutesSince(seen) < QUIET_MINUTES;
  const when = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  function create() {
    if (status && !confirm(t("confirmNew"))) return;
    startTransition(async () => {
      const res = await createPosCode();
      setFailed(!res.ok);
      setCopied(false);
      setCode(res.ok ? res.code : null);
      router.refresh();
    });
  }

  function disconnect() {
    if (!confirm(t("confirmDisconnect"))) return;
    startTransition(async () => {
      const res = await disconnectPos();
      setFailed(!res.ok);
      setCode(null);
      router.refresh();
    });
  }

  return (
    <Card data-testid="pos-connection">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <MonitorSmartphone className="size-5 text-primary" aria-hidden />
          {t("title")}
          <Badge variant={live ? "success" : "muted"} className="ms-auto">
            <span suppressHydrationWarning>
              {live ? t("connected") : status ? (seen ? t("silent") : t("waiting")) : t("off")}
            </span>
          </Badge>
        </CardTitle>
        <CardDescription>{t("intro")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {failed ? <Alert variant="destructive">{t("failed")}</Alert> : null}
        {status ? (
          <dl className="grid gap-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("lastSeen")}</dt>
              <dd suppressHydrationWarning>{seen ? when(seen) : "-"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("menuSynced")}</dt>
              <dd suppressHydrationWarning>
                {status.menu_synced_at ? when(status.menu_synced_at) : "-"}
              </dd>
            </div>
            {links.map((l) => (
              <div key={l.id} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{l.name}</dt>
                <dd>{t("ordersGoTo", { branch: l.posName })}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {code ? (
          <div className="grid gap-2">
            <Alert>{t("codeHint")}</Alert>
            <div className="flex gap-2">
              <Input
                readOnly
                dir="ltr"
                value={code}
                aria-label={t("code")}
                onFocus={(e) => e.target.select()}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void navigator.clipboard?.writeText(code).then(() => setCopied(true))
                }
              >
                <Copy /> {copied ? t("copied") : t("copy")}
              </Button>
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={status ? "outline" : "default"}
            onClick={create}
            disabled={pending}
          >
            {status ? t("newCode") : t("create")}
          </Button>
          {status ? (
            <Button
              type="button"
              variant="ghost"
              className="ms-auto text-destructive"
              onClick={disconnect}
              disabled={pending}
            >
              {t("disconnect")}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

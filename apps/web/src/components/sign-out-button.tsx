import { Button } from "@sarhad/ui";

import { signOut } from "@/app/[locale]/(auth)/actions";

export function SignOutButton({ label, className }: { label: string; className?: string }) {
  return (
    <form action={signOut}>
      <Button type="submit" variant="outline" size="sm" className={className}>
        {label}
      </Button>
    </form>
  );
}

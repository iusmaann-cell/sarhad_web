import { Button } from "@sarhad/ui";
import { Printer } from "lucide-react";

/** Opens the order's receipt in a new tab, which starts printing by itself. */
export function PrintReceiptButton({
  orderId,
  label,
  size = "default",
}: {
  orderId: string;
  label: string;
  size?: "sm" | "default";
}) {
  return (
    <Button asChild variant="outline" size={size} className="print:hidden">
      <a href={`/receipt/${orderId}`} target="_blank" rel="noopener" data-testid="print-receipt">
        <Printer /> {label}
      </a>
    </Button>
  );
}

import { FileText } from "lucide-react";
import { EmptyState } from "@veyra/ui";

export function BillingChapter() {
  return (
    <EmptyState
      icon={<FileText className="size-5" aria-hidden />}
      title="Matter financials arrive in Stage 6"
      description="Time recording, disbursements and invoices will attach to this matter. Legal trust accounting remains a separate, restricted module requiring independent validation."
      stage="Stage 6"
    />
  );
}

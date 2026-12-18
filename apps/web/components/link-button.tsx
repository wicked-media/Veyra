import Link from "next/link";
import type { ReactNode } from "react";
import { buttonBase, buttonSizes, buttonVariants, cn, trailingIconClass } from "@veyra/ui";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  trailingIcon,
  className,
  children
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  trailingIcon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
    >
      <span className="sheen" aria-hidden="true" />
      {children}
      {trailingIcon ? (
        <span aria-hidden="true" className={cn(trailingIconClass, size === "sm" ? "size-5" : "size-6")}>
          {trailingIcon}
        </span>
      ) : null}
    </Link>
  );
}

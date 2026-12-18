import Link from "next/link";
import type { ReactNode } from "react";
import {
  ButtonTrailingIcon,
  buttonBase,
  buttonSizes,
  buttonVariants,
  cn,
  type ButtonSize
} from "@veyra/ui";

type Variant = "primary" | "secondary" | "ghost";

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
  size?: ButtonSize;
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
      {trailingIcon ? <ButtonTrailingIcon size={size}>{trailingIcon}</ButtonTrailingIcon> : null}
    </Link>
  );
}

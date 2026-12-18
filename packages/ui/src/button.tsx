import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "subtle" | "danger";
export type ButtonSize = "sm" | "md";

const motionEase = "ease-[cubic-bezier(0.32,0.72,0,1)]";

export const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "border border-white/15 bg-[linear-gradient(135deg,#53d8bd_0%,var(--teal)_48%,var(--teal-strong)_100%)] text-navy-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_30px_-14px_rgba(30,155,132,0.55)] hover:brightness-[1.06]",
  secondary:
    "bg-surface text-ink ring-1 ring-line hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-20px_rgba(10,30,40,0.45)] hover:ring-line-strong",
  ghost: "bg-transparent text-muted hover:bg-ink/[0.05] hover:text-ink",
  subtle:
    "bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/20 hover:-translate-y-0.5 hover:bg-teal-500/15",
  danger: "border border-transparent bg-danger text-white hover:brightness-110"
};

export const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[11.5px] gap-1.5",
  md: "h-10 px-4 text-[13px] gap-2"
};

export const buttonBase =
  "group relative inline-flex items-center justify-center overflow-hidden rounded-full font-medium tracking-[-0.01em] " +
  `transition-[transform,background-color,color,box-shadow,border-color,filter] duration-500 ${motionEase} ` +
  "hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const trailingIconClass =
  `ml-0.5 grid shrink-0 place-items-center rounded-full bg-navy-950/10 transition-transform duration-500 ${motionEase} ` +
  "group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-110";

export function ButtonTrailingIcon({ size, children }: { size: ButtonSize; children: ReactNode }) {
  return (
    <span aria-hidden="true" className={cn(trailingIconClass, size === "sm" ? "size-5" : "size-6")}>
      {children}
    </span>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  trailingIcon?: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  trailingIcon,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        buttonBase,
        "disabled:pointer-events-none disabled:opacity-50",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...props}
    >
      <span className="sheen" aria-hidden="true" />
      {children}
      {trailingIcon ? <ButtonTrailingIcon size={size}>{trailingIcon}</ButtonTrailingIcon> : null}
    </button>
  );
}

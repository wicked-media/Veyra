"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, Check, ChevronDown, KeyRound, LogOut, Search, Settings } from "lucide-react";
import { ROLE_LABELS, type Role } from "@veyra/contracts";
import { cn } from "@veyra/ui";
import { signOutAction, switchOrganisationAction } from "@/lib/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { initials } from "@/lib/format";

interface TopbarProps {
  actorName: string;
  actorEmail: string;
  role: Role;
  organisationName: string;
  organisationId: string;
  memberships: { organisationId: string; organisationName: string; role: Role }[];
  canManageFirm: boolean;
  mobileOpen: boolean;
  onOpenMobile: () => void;
  onOpenCommand: () => void;
}

type OpenMenu = "org" | "account" | null;

export function Topbar({
  actorName,
  actorEmail,
  role,
  organisationName,
  organisationId,
  memberships,
  canManageFirm,
  mobileOpen,
  onOpenMobile,
  onOpenCommand
}: TopbarProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const menusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;

    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        menusRef.current &&
        !menusRef.current.contains(event.target)
      ) {
        setOpenMenu(null);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenu(null);
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const triggerClass =
    "flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-line/70 bg-surface/70 px-2.5 text-xs text-muted transition-[transform,border-color,color,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface hover:text-ink active:scale-[0.97]";

  const menuItemClass =
    "flex items-center gap-2 rounded-full px-3 py-2 text-xs transition-[transform,background-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:translate-x-0.5 hover:bg-canvas";

  const panelClass =
    "absolute right-0 top-[calc(100%+10px)] z-50 origin-top-right overflow-hidden rounded-[1.5rem] border border-line/70 bg-surface/95 p-1.5 shadow-[0_28px_70px_-24px_rgba(5,25,35,0.45)] backdrop-blur-xl animate-[menu-in_420ms_cubic-bezier(0.32,0.72,0,1)_both]";

  return (
    <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5 lg:px-6">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 rounded-full border border-line/70 bg-surface/75 px-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_22px_50px_-32px_rgba(8,25,35,0.55)] backdrop-blur-xl dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          aria-controls="primary-navigation"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-line/70 bg-surface/70 text-muted transition-[transform,border-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-line-strong hover:text-ink active:scale-90 lg:hidden"
        >
          <span className="flex flex-col gap-[5px]" aria-hidden="true">
            <span
              className={cn(
                "block h-[1.5px] w-4 rounded-full bg-current transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                mobileOpen ? "translate-y-[3.25px] rotate-45" : ""
              )}
            />
            <span
              className={cn(
                "block h-[1.5px] w-4 rounded-full bg-current transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                mobileOpen ? "-translate-y-[3.25px] -rotate-45" : ""
              )}
            />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCommand}
          className="group flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-line/70 bg-canvas/50 px-3 text-left text-xs text-faint transition-[transform,border-color,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-line-strong hover:bg-surface hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] max-[359px]:justify-center sm:max-w-sm"
        >
          <Search
            className="size-3.5 shrink-0 text-faint transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-rotate-6 group-hover:scale-110 group-hover:text-teal-600"
            aria-hidden
          />
          <span className="hidden min-[360px]:inline flex-1 truncate">
            Search matters, clients and navigation
          </span>
          <span className="hidden items-center gap-0.5 sm:flex" aria-hidden>
            <kbd className="kbd">⌘</kbd>
            <kbd className="kbd">K</kbd>
          </span>
        </button>

        <div ref={menusRef} className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />

          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openMenu === "org"}
              onClick={() => setOpenMenu((value) => (value === "org" ? null : "org"))}
              className={triggerClass}
            >
              <Building2
                className={cn(
                  "size-3.5 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                  openMenu === "org" && "scale-110 text-teal-600"
                )}
                aria-hidden
              />
              <span className="hidden max-w-32 truncate font-medium sm:block">{organisationName}</span>
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                  openMenu === "org" && "rotate-180"
                )}
                aria-hidden
              />
            </button>
            {openMenu === "org" ? (
              <div role="menu" className={cn(panelClass, "w-72")}>
                <div className="px-3 pb-1.5 pt-2.5">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-faint">Your firms</p>
                </div>
                <div className="space-y-0.5">
                  {memberships.map((membership) => (
                    <form action={switchOrganisationAction} key={membership.organisationId}>
                      <input type="hidden" name="organisationId" value={membership.organisationId} />
                      <button
                        type="submit"
                        className={cn(
                          menuItemClass,
                          "w-full text-left",
                          membership.organisationId === organisationId ? "text-ink" : "text-muted"
                        )}
                      >
                        <span className="flex-1 truncate font-medium">{membership.organisationName}</span>
                        <span className="text-[10px] text-faint">{ROLE_LABELS[membership.role]}</span>
                        {membership.organisationId === organisationId ? (
                          <Check className="size-3.5 text-teal-600" aria-hidden />
                        ) : null}
                      </button>
                    </form>
                  ))}
                </div>
                {canManageFirm ? (
                  <div className="mt-1.5 border-t border-line/70 pt-1.5">
                    <Link
                      href="/admin/settings"
                      onClick={() => setOpenMenu(null)}
                      className={cn(menuItemClass, "text-muted hover:text-ink")}
                    >
                      <Settings className="size-3.5" aria-hidden />
                      Firm settings
                    </Link>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openMenu === "account"}
              onClick={() => setOpenMenu((value) => (value === "account" ? null : "account"))}
              className={cn(triggerClass, "pl-1.5 pr-2.5")}
            >
              <span className="grid size-6 place-items-center rounded-full bg-[linear-gradient(135deg,rgba(83,216,189,0.22),rgba(18,118,100,0.18))] text-[10px] font-semibold text-teal-600 ring-1 ring-teal-500/20">
                {initials(actorName)}
              </span>
              <span className="hidden max-w-28 truncate text-xs font-medium text-ink sm:block">
                {actorName}
              </span>
              <ChevronDown
                className={cn(
                  "size-3.5 text-faint transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                  openMenu === "account" && "rotate-180"
                )}
                aria-hidden
              />
            </button>
            {openMenu === "account" ? (
              <div role="menu" className={cn(panelClass, "w-64")}>
                <div className="rounded-[1.1rem] bg-canvas/60 px-3.5 py-3">
                  <p className="truncate text-xs font-semibold text-ink">{actorName}</p>
                  <p className="truncate text-[11px] text-muted">{actorEmail}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-faint">
                    {ROLE_LABELS[role]}
                  </p>
                </div>
                <div className="mt-1.5 space-y-0.5">
                  <Link
                    href="/account/password"
                    onClick={() => setOpenMenu(null)}
                    className={cn(menuItemClass, "text-muted hover:text-ink")}
                  >
                    <KeyRound className="size-3.5" aria-hidden />
                    Change password
                  </Link>
                  {canManageFirm ? (
                    <Link
                      href="/admin/settings"
                      onClick={() => setOpenMenu(null)}
                      className={cn(menuItemClass, "text-muted hover:text-ink")}
                    >
                      <Settings className="size-3.5" aria-hidden />
                      Administration
                    </Link>
                  ) : null}
                </div>
                <form action={signOutAction} className="mt-1.5 border-t border-line/70 pt-1.5">
                  <button
                    type="submit"
                    className={cn(menuItemClass, "w-full text-left text-muted hover:bg-danger/10 hover:text-danger")}
                  >
                    <LogOut className="size-3.5" aria-hidden />
                    Sign out
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

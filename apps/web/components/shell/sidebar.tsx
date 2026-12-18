"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { cn } from "@veyra/ui";
import { BrandLockup } from "@/components/brand";
import type { NavSection } from "./nav";

interface SidebarProps {
  sections: NavSection[];
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  organisationName: string;
  roleLabel: string;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({
  sections,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  organisationName,
  roleLabel
}: SidebarProps) {
  const pathname = usePathname();
  let itemIndex = 0;

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation"
        onClick={onCloseMobile}
        className={cn(
          "fixed inset-0 z-40 bg-navy-950/55 backdrop-blur-sm transition-opacity duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <aside
        id="primary-navigation"
        className={cn(
          "fixed inset-y-3 left-3 z-50 flex flex-col overflow-hidden rounded-[2rem] border border-white/[0.08] bg-sidebar text-sidebar-ink",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_34px_70px_-28px_rgba(3,15,20,0.7)]",
          "transition-[width,transform] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]",
          collapsed ? "w-[84px]" : "w-[268px]",
          mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+1.5rem)] lg:translate-x-0"
        )}
        aria-label="Primary navigation"
      >
        <div
          className="pointer-events-none absolute -left-16 -top-20 size-64 rounded-full bg-[radial-gradient(circle_at_center,rgba(67,201,174,0.22),transparent_68%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-16 size-72 rounded-full bg-[radial-gradient(circle_at_center,rgba(214,165,96,0.14),transparent_68%)]"
          aria-hidden="true"
        />

        <div className="relative flex h-[72px] items-center justify-between gap-2 px-4">
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="rounded-xl focus-visible:outline-offset-4"
          >
            <BrandLockup compact={collapsed} />
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              className="hidden size-8 place-items-center rounded-full text-sidebar-muted transition-[transform,background-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:rotate-[-8deg] hover:bg-white/[0.08] hover:text-sidebar-ink active:scale-90 lg:grid"
            >
              {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="grid size-8 place-items-center rounded-full text-sidebar-muted transition-[transform,background-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:rotate-90 hover:bg-white/[0.08] hover:text-sidebar-ink active:scale-90 lg:hidden"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <nav className="sidebar-scroll relative flex-1 overflow-y-auto px-3 py-3">
          {sections.map((section) => (
            <div key={section.label} className="mb-6 last:mb-0">
              {!collapsed ? (
                <p className="mb-2 px-3 text-[8.5px] font-semibold uppercase tracking-[0.24em] text-sidebar-muted/70">
                  {section.label}
                </p>
              ) : (
                <div className="mx-auto mb-3 h-px w-6 bg-white/10" aria-hidden="true" />
              )}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  const Icon = item.icon;
                  const delay = Math.min(itemIndex * 34, 360);
                  itemIndex += 1;
                  return (
                    <li
                      key={item.href}
                      className="rise-in"
                      style={{ animationDelay: `${delay}ms` }}
                    >
                      <Link
                        href={item.href}
                        onClick={onCloseMobile}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-2.5 rounded-full px-3 py-2.5 text-[12.5px] font-medium",
                          "transition-[transform,background-color,color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                          active
                            ? "bg-white/[0.08] text-sidebar-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                            : "text-sidebar-muted hover:translate-x-0.5 hover:bg-white/[0.04] hover:text-sidebar-ink",
                          collapsed && "justify-center px-0 hover:translate-x-0"
                        )}
                      >
                        <span
                          className={cn(
                            "absolute left-1 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-teal-400 shadow-[0_0_12px_rgba(67,201,174,0.9)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                            active ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
                          )}
                          aria-hidden="true"
                        />
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-[transform,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-rotate-6 group-hover:scale-110",
                            active ? "text-teal-400" : ""
                          )}
                        />
                        {!collapsed ? (
                          <>
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.stage ? (
                              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.12em] text-sidebar-muted">
                                {item.stage === "Stage 6" ? "Soon" : item.stage}
                              </span>
                            ) : null}
                          </>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="relative p-3">
          <div
            className={cn(
              "flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.04] px-2.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]",
              collapsed && "justify-center px-0"
            )}
          >
            <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,rgba(83,216,189,0.9),rgba(18,118,100,0.9))] text-[10px] font-bold uppercase text-navy-950">
              {organisationName.slice(0, 2)}
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-medium text-sidebar-ink">{organisationName}</p>
                <p className="truncate text-[10px] text-sidebar-muted">{roleLabel}</p>
              </div>
            ) : null}
          </div>
          {!collapsed ? (
            <p className="mt-2.5 px-2 text-[9px] leading-relaxed tracking-[0.06em] text-sidebar-muted/60">
              Session secured · activity audited
            </p>
          ) : null}
        </div>
      </aside>
    </>
  );
}

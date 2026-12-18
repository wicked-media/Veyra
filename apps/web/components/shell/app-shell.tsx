"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ROLE_LABELS, type Role } from "@veyra/contracts";
import { cn } from "@veyra/ui";
import { CommandPalette } from "./command-palette";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { flattenNavigation, navigationFor } from "./nav";

interface ShellActor {
  name: string;
  email: string;
  role: Role;
  permissions: readonly string[];
}

interface ShellOrganisation {
  id: string;
  name: string;
  slug: string;
  timezone: string;
}

interface AppShellProps {
  actor: ShellActor;
  organisation: ShellOrganisation;
  memberships: { organisationId: string; organisationName: string; role: Role }[];
  children: ReactNode;
}

export function AppShell({ actor, organisation, memberships, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const sections = navigationFor(actor.permissions);
  const navItems = flattenNavigation(sections);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="relative min-h-dvh bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:border focus:border-line focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>

      <Sidebar
        sections={sections}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        organisationName={organisation.name}
        roleLabel={ROLE_LABELS[actor.role]}
      />

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)]",
          collapsed ? "lg:pl-[112px]" : "lg:pl-[296px]"
        )}
      >
        <Topbar
          actorName={actor.name}
          actorEmail={actor.email}
          role={actor.role}
          organisationName={organisation.name}
          organisationId={organisation.id}
          memberships={memberships}
          canManageFirm={actor.permissions.includes("org:manage")}
          mobileOpen={mobileOpen}
          onOpenMobile={() => setMobileOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
        />

        <main
          id="main"
          key={pathname}
          className="page-enter mx-auto w-full max-w-[1440px] flex-1 px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pt-10"
        >
          {children}
        </main>

        <footer className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 pb-8 text-[9.5px] uppercase tracking-[0.2em] text-faint sm:px-6 lg:px-10">
          <span>Veyra · One platform · Every practice · Every matter</span>
          <span className="font-display text-[12px] normal-case italic tracking-normal text-muted/80">
            Considered counsel, quietly engineered.
          </span>
        </footer>
      </div>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} navItems={navItems} />
    </div>
  );
}

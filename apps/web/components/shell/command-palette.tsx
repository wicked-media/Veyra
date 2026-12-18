"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Loader2, Search } from "lucide-react";
import { cn } from "@veyra/ui";
import type { FlatNavItem } from "./nav";

interface MatterHit {
  id: string;
  matterNumber: string;
  title: string;
  clientName: string;
}

interface ClientHit {
  id: string;
  displayName: string;
  type: string;
}

interface PaletteItem {
  key: string;
  label: string;
  hint: string;
  href: string;
  group: string;
  stage?: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: FlatNavItem[];
}

export function CommandPalette({ open, onClose, navItems }: CommandPaletteProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [matters, setMatters] = useState<MatterHit[]>([]);
  const [clients, setClients] = useState<ClientHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredNav = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return navItems;
    return navItems.filter(
      (item) =>
        item.label.toLowerCase().includes(term) ||
        item.section.toLowerCase().includes(term) ||
        item.href.toLowerCase().includes(term)
    );
  }, [navItems, query]);

  const items = useMemo<PaletteItem[]>(
    () => [
      ...filteredNav.map((item) => ({
        key: `nav:${item.href}`,
        label: item.label,
        hint: item.section,
        href: item.href,
        group: "Navigation",
        ...(item.stage ? { stage: item.stage } : {})
      })),
      ...matters.map((matter) => ({
        key: `matter:${matter.id}`,
        label: matter.title,
        hint: `${matter.matterNumber} · ${matter.clientName}`,
        href: `/matters/${matter.id}`,
        group: "Matters"
      })),
      ...clients.map((client) => ({
        key: `client:${client.id}`,
        label: client.displayName,
        hint: client.type === "organisation" ? "Organisation" : "Individual client",
        href: `/clients/${client.id}`,
        group: "Clients"
      }))
    ],
    [filteredNav, matters, clients]
  );

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setMatters([]);
    setClients([]);
    setFailed(false);
    setActiveIndex(0);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) {
      setMatters([]);
      setClients([]);
      setLoading(false);
      setFailed(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/search?q=${encodeURIComponent(term)}`, {
          signal: controller.signal,
          headers: { accept: "application/json" }
        });
        if (!response.ok) throw new Error("Search failed");
        const payload = (await response.json()) as {
          data?: { matters?: MatterHit[]; clients?: ClientHit[] };
        };
        setMatters(payload.data?.matters ?? []);
        setClients(payload.data?.clients ?? []);
        setFailed(false);
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setFailed(true);
          setMatters([]);
          setClients([]);
        }
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, query]);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((index) => (items.length ? (index + 1) % items.length : 0));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((index) => (items.length ? (index - 1 + items.length) % items.length : 0));
        return;
      }
      if (event.key === "Enter") {
        const item = items[activeIndex];
        if (!item) return;
        event.preventDefault();
        onClose();
        router.push(item.href);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, items, activeIndex, onClose, router]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto bg-navy-950/55 px-4 pb-8 pt-[10vh] backdrop-blur-md animate-[fade-in_360ms_cubic-bezier(0.32,0.72,0,1)_both]"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onMouseDown={onClose}
    >
      <div
        className="mx-auto w-full max-w-2xl rounded-[2rem] bg-white/[0.07] p-1.5 ring-1 ring-white/10 animate-[palette-in_560ms_cubic-bezier(0.32,0.72,0,1)_both]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex max-h-[70vh] flex-col overflow-hidden rounded-[calc(2rem-0.375rem)] border border-line/70 bg-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_40px_90px_-30px_rgba(3,15,20,0.65)]">
          <div className="flex items-center gap-3 border-b border-line/70 px-4 py-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal-500/10 text-teal-600 ring-1 ring-teal-500/15">
              <Search className="size-4" aria-hidden />
            </span>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search matters, clients or jump to a page…"
              aria-label="Search matters, clients and navigation"
              className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
            />
            {loading ? <Loader2 className="size-4 animate-spin text-faint" aria-hidden /> : null}
            <button
              type="button"
              onClick={onClose}
              className="kbd px-2"
              aria-label="Close search"
            >
              Esc
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {items.length === 0 ? (
              <div className="px-4 py-14 text-center">
                <p className="font-display text-[22px] text-ink">
                  {query.trim().length >= 2 ? "No matches" : "Start typing to search"}
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
                  {failed
                    ? "Search is temporarily unavailable. Check your connection and try again."
                    : query.trim().length >= 2
                      ? "Search covers matters and clients you are allowed to see."
                      : "Enter at least two characters, or choose a destination above."}
                </p>
              </div>
            ) : (
              <ul role="listbox" aria-label="Search results">
                {items.map((item, index) => {
                  const showHeader = index === 0 || items[index - 1]?.group !== item.group;
                  const active = index === activeIndex;
                  return (
                    <li
                      key={item.key}
                      role="option"
                      aria-selected={active}
                      className="rise-in"
                      style={{ animationDelay: `${Math.min(index * 26, 220)}ms` }}
                    >
                      {showHeader ? (
                        <p className="px-3 pb-1 pt-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-faint">
                          {item.group}
                        </p>
                      ) : null}
                      <Link
                        href={item.href}
                        onClick={onClose}
                        onMouseEnter={() => setActiveIndex(index)}
                        className={cn(
                          "group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-[transform,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                          active
                            ? "translate-x-0.5 bg-canvas shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
                            : "text-muted hover:bg-canvas/70"
                        )}
                      >
                        <span
                          className={cn(
                            "h-7 w-[2px] shrink-0 rounded-full bg-teal-500 shadow-[0_0_10px_rgba(67,201,174,0.8)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                            active ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
                          )}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-ink">
                            {item.label}
                          </span>
                          <span className="block truncate text-[11px] text-faint">{item.hint}</span>
                        </span>
                        {item.stage ? (
                          <span className="rounded-full border border-line px-2 py-0.5 text-[9px] uppercase tracking-wider text-faint">
                            {item.stage}
                          </span>
                        ) : null}
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink/[0.05] text-faint transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-translate-y-px group-hover:translate-x-0.5 group-hover:scale-110 group-hover:text-teal-600">
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-4 py-2.5 text-[10px] text-faint">
            <span className="flex items-center gap-1">
              <kbd className="kbd">↑</kbd>
              <kbd className="kbd">↓</kbd>
              to navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="kbd">↵</kbd>
              to open
            </span>
            <span className="tracking-[0.08em]">Matter-scoped results only</span>
          </div>
        </div>
      </div>
    </div>
  );
}

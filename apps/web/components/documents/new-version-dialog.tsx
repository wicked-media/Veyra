"use client";

import { useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function NewVersionDialog({
  documentTitle,
  children
}: {
  documentTitle: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        aria-label={`New version of ${documentTitle}`}
        onClick={() => dialogRef.current?.showModal()}
        className="cursor-pointer rounded-lg px-2 py-1.5 text-[11px] font-medium text-muted hover:bg-canvas hover:text-ink"
      >
        New version
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-line bg-surface p-0 text-left text-ink shadow-xl backdrop:bg-navy-950/45"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="text-sm font-semibold text-ink">
              New version
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-faint">{documentTitle}</p>
          </div>
          <button
            type="button"
            aria-label="Close new version dialog"
            onClick={() => dialogRef.current?.close()}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </dialog>
    </>
  );
}

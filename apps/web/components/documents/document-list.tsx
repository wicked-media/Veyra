import Link from "next/link";
import { Archive, Download, FileText } from "lucide-react";
import {
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_SCAN_STATUS_LABELS
} from "@veyra/contracts";
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState } from "@veyra/ui";
import type { DocumentSummary } from "@veyra/core";
import { archiveDocumentAction } from "@/lib/actions/documents";
import { getFirmClock } from "@/lib/firm-clock";
import { DocumentUploadForm } from "./document-upload-form";

function scanTone(status: DocumentSummary["scanStatus"]): "teal" | "amber" | "red" {
  if (status === "clean") return "teal";
  if (status === "infected") return "red";
  return "amber";
}

export async function DocumentList({
  documents,
  canManage,
  returnTo,
  showMatter = true
}: {
  documents: DocumentSummary[];
  canManage: boolean;
  returnTo: string;
  showMatter?: boolean;
}) {
  const clock = await getFirmClock();
  if (documents.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="size-5" aria-hidden />}
        title="No documents yet"
        description="Upload the first document to this matter. Versions are immutable and every download is recorded in the matter audit trail."
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Document register</CardTitle>
        <span className="text-[11px] text-faint">
          {documents.length} document{documents.length === 1 ? "" : "s"}
        </span>
      </CardHeader>
      <CardContent className="p-0">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Document</th>
              {showMatter ? <th className="hidden xl:table-cell">Matter</th> : null}
              <th className="hidden 2xl:table-cell">Category</th>
              <th className="hidden xl:table-cell">Version</th>
              <th className="hidden md:table-cell">Scan</th>
              <th className="hidden 2xl:table-cell">Updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td className="w-full max-w-0">
                  <p className="break-words font-medium text-ink">{document.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-faint">
                    {document.filename} ·{" "}
                    {document.sizeBytes < 1024
                      ? `${document.sizeBytes} B`
                      : `${(document.sizeBytes / 1024).toFixed(1)} KB`}
                  </p>
                  {showMatter ? (
                    <p className="mt-0.5 truncate text-[11px] text-teal-600 xl:hidden">
                      {document.matterNumber} · {document.matterTitle}
                    </p>
                  ) : null}
                </td>
                {showMatter ? (
                  <td className="hidden max-w-48 xl:table-cell">
                    <Link
                      href={`/matters/${document.matterId}?tab=documents`}
                      className="block truncate text-teal-600 hover:text-teal-500"
                    >
                      {document.matterNumber}
                    </Link>
                    <p className="truncate text-[11px] text-faint">{document.matterTitle}</p>
                  </td>
                ) : null}
                <td className="hidden text-muted 2xl:table-cell">
                  {DOCUMENT_CATEGORY_LABELS[document.category]}
                </td>
                <td className="hidden xl:table-cell">
                  <span className="font-mono text-xs text-ink">v{document.latestVersion}</span>
                  <span className="ml-1 text-[10px] text-faint">
                    · {document.versionCount} version{document.versionCount === 1 ? "" : "s"}
                  </span>
                </td>
                <td className="hidden md:table-cell">
                  <Badge tone={scanTone(document.scanStatus)} dot>
                    {DOCUMENT_SCAN_STATUS_LABELS[document.scanStatus]}
                  </Badge>
                </td>
                <td className="hidden whitespace-nowrap text-muted 2xl:table-cell">
                  {clock.formatDate(document.updatedAt)}
                </td>
                <td>
                  <div className="flex flex-wrap items-center justify-end gap-2 max-sm:flex-col max-sm:items-end sm:flex-nowrap">
                      {document.scanStatus === "clean" ? (
                        <a
                          href={`/api/documents/${document.latestVersionId}/download`}
                          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-line/70 bg-surface px-3 text-[11.5px] font-medium text-ink transition-[transform,border-color,background-color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_10px_20px_-16px_rgba(10,30,40,0.5)]"
                        >
                          <Download className="size-3.5" aria-hidden />
                          Download
                        </a>
                      ) : (
                        <span className="text-[10px] text-warning">Quarantined</span>
                      )}
                      {document.status === "active" ? (
                        <details className="relative">
                          <summary className="cursor-pointer list-none whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-medium text-muted transition-[transform,background-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:bg-canvas hover:text-ink">
                            New version
                          </summary>
                          <div className="absolute right-0 z-20 mt-2 w-72 rounded-[1.5rem] border border-line/70 bg-surface p-4 text-left shadow-[0_28px_70px_-24px_rgba(5,25,35,0.45)] animate-[menu-in_420ms_cubic-bezier(0.32,0.72,0,1)_both]">
                            <DocumentUploadForm
                              matterId={document.matterId}
                              returnTo={returnTo}
                              mode="version"
                              document={{
                                id: document.id,
                                title: document.title,
                                description: document.description,
                                category: document.category
                              }}
                            />
                          </div>
                        </details>
                      ) : null}
                      {canManage && document.status === "active" ? (
                        <form action={archiveDocumentAction}>
                          <input type="hidden" name="documentId" value={document.id} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <button
                            type="submit"
                            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[11px] font-medium text-muted transition-[background-color,color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-danger/10 hover:text-danger"
                          >
                            <Archive className="size-3.5" aria-hidden />
                            Archive
                          </button>
                        </form>
                      ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

import { FolderClosed } from "lucide-react";
import type { DocumentSummary } from "@veyra/core";
import { Card, CardContent, CardHeader, CardTitle } from "@veyra/ui";
import { DocumentList } from "@/components/documents/document-list";
import { DocumentUploadForm } from "@/components/documents/document-upload-form";

export function DocumentsChapter({
  matterId,
  documents,
  canManageDocuments,
  canUploadDocuments
}: {
  matterId: string;
  documents: DocumentSummary[];
  canManageDocuments: boolean;
  canUploadDocuments: boolean;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
      <div className="min-w-0">
        <DocumentList
          documents={documents}
          canManage={canManageDocuments}
          returnTo={`/matters/${matterId}?tab=documents`}
          showMatter={false}
        />
      </div>
      {canUploadDocuments ? (
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Add a document</CardTitle>
            <FolderClosed className="size-4 text-teal-600" aria-hidden />
          </CardHeader>
          <CardContent>
            <DocumentUploadForm
              matterId={matterId}
              returnTo={`/matters/${matterId}?tab=documents`}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

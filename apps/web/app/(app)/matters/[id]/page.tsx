import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAppError } from "@veyra/core";
import { getDb } from "@/lib/db";
import { requireAppSession } from "@/lib/session";
import { loadMatterWorkspacePage } from "@/lib/matter-workspace";
import { MatterWorkspaceView } from "./matter-workspace";

export const metadata: Metadata = { title: "Matter" };

export default async function MatterPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; error?: string }>;
}) {
  const session = await requireAppSession();
  const { id } = await params;
  const query = await searchParams;
  const db = await getDb();

  const state = await loadMatterWorkspacePage(db, session.actor, id, query.tab).catch(
    (error: unknown) => {
      if (isAppError(error) && error.code === "NOT_FOUND") notFound();
      throw error;
    }
  );

  return (
    <MatterWorkspaceView
      state={state}
      currentUserId={session.actor.userId}
      error={query.error}
    />
  );
}

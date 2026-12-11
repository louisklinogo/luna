import { getPaymentEvidence } from "@luna/database";
import { z } from "zod";
import { getPrivateFiles } from "@/lib/private-files";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { workspace } = await requireCurrentWorkspace();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || (workspace.role !== "owner" && workspace.role !== "admin")) return new Response(null, { status: 404 });
  const evidence = await getPaymentEvidence(workspace.workspaceId, id.data);
  const prefix = `workspace-${workspace.workspaceId}/payment-evidence/${id.data}/`;
  if (!evidence?.fileKey?.startsWith(prefix)) return new Response(null, { status: 404 });
  const files = await getPrivateFiles();
  if (!files) return new Response(null, { status: 503 });
  const url = await files.url(evidence.fileKey, {
    expiresIn: 60,
    responseContentDisposition: "attachment",
  });
  return new Response(null, { status: 303, headers: { Location: url, "Cache-Control": "private, no-store" } });
}

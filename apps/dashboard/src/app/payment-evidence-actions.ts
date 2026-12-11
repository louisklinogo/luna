"use server";

import { attachPaymentEvidence, getPaymentEvidence, reconcileWorkspacePayment } from "@luna/database";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrivateFiles } from "@/lib/private-files";
import { requireCurrentWorkspace } from "@/lib/workspace-auth";

const maxBytes = 750 * 1024;

async function evidenceType(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => byte === bytes[i])) return { type: "image/png", ext: "png" };
  if (new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-") return { type: "application/pdf", ext: "pdf" };
  return null;
}

export async function attachPaymentEvidenceAction(input: FormData) {
  const { workspace } = await requireCurrentWorkspace();
  if (workspace.role !== "owner" && workspace.role !== "admin") return { error: "Only owners and admins can attach payment evidence." };
  const paymentId = z.uuid().safeParse(input.get("paymentId"));
  const file = input.get("evidence");
  if (!paymentId.success || !(file instanceof File) || file.size === 0 || file.size > maxBytes) {
    return { error: "Choose a PDF, PNG or JPEG up to 750 KB." };
  }
  const format = await evidenceType(file);
  if (!format) return { error: "Choose a PDF, PNG or JPEG." };
  const payment = await getPaymentEvidence(workspace.workspaceId, paymentId.data);
  if (!payment || payment.fileKey) return { error: "The payment is unavailable or already has evidence." };
  const files = await getPrivateFiles();
  if (!files) return { error: "Private file storage has not been configured." };
  const key = `workspace-${workspace.workspaceId}/payment-evidence/${paymentId.data}/${crypto.randomUUID()}.${format.ext}`;
  try {
    await files.upload(key, file, { contentType: format.type });
    const recorded = await attachPaymentEvidence(workspace.workspaceId, paymentId.data, key);
    if (!recorded) {
      await files.delete(key);
      return { error: "Evidence was already attached to this payment." };
    }
  } catch {
    const current = await getPaymentEvidence(workspace.workspaceId, paymentId.data).catch(() => undefined);
    if (current !== undefined && current?.fileKey !== key) await files.delete(key).catch(() => undefined);
    return { error: "Could not save the evidence. Refresh before retrying." };
  }
  revalidatePath("/transactions");
  revalidatePath("/orders");
  return { ok: true };
}

export async function reconcilePaymentAction(input: unknown) {
  const { workspace, user } = await requireCurrentWorkspace();
  if (workspace.role !== "owner" && workspace.role !== "admin") return { error: "Only owners and admins can match payments." };
  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: "The payment is unavailable." };
  try {
    if (!await reconcileWorkspacePayment(workspace.workspaceId, id.data, user.id)) {
      return { error: "The payment is unavailable, already matched, or needs a reference or proof." };
    }
    revalidatePath("/transactions");
    return { ok: true };
  } catch {
    return { error: "Could not match the payment." };
  }
}

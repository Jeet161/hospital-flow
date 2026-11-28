import { prisma } from "@/lib/db";
import { TokenState } from "@/lib/generated/client";

export interface CreateAuditInput {
  actorUserId?: string | null;
  actorRole: string;
  action: string;
  tokenId?: string | null;
  departmentId?: string | null;
  fromState?: TokenState | null;
  toState?: TokenState | null;
  requestId?: string | null;
  metadata?: Record<string, unknown>;
}

// client accepts the global prisma instance (we removed $transaction usage throughout)
export async function recordAuditEvent(
  client: typeof prisma,
  input: CreateAuditInput
) {
  // Ensure no patient identifiers are logged
  const cleanMetadata = input.metadata ? { ...input.metadata } : undefined;
  if (cleanMetadata) {
    delete (cleanMetadata as Record<string, unknown>)["patientName"];
    delete (cleanMetadata as Record<string, unknown>)["patientPhone"];
    delete (cleanMetadata as Record<string, unknown>)["rawLinkToken"];
  }

  return client.auditEvent.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole,
      action: input.action,
      tokenId: input.tokenId ?? null,
      departmentId: input.departmentId ?? null,
      fromState: input.fromState ?? null,
      toState: input.toState ?? null,
      requestId: input.requestId ?? null,
      // Cast to any to satisfy Prisma's InputJsonValue – our metadata is always a plain object
      metadata: cleanMetadata as unknown as Parameters<typeof client.auditEvent.create>[0]["data"]["metadata"],
    },
  });
}

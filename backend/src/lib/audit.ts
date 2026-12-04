import { prisma } from './prisma';

export interface AuditEntry {
  userId?: string | null;
  userEmail?: string;
  userRole?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details: string;
  ipAddress?: string;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        userEmail: entry.userEmail ?? 'system@pranayu.demo',
        userRole: entry.userRole ?? 'SYSTEM',
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        details: entry.details,
        ipAddress: entry.ipAddress ?? '127.0.0.1',
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err);
  }
}

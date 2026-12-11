// ============================================================================
// Admin Authorization & Audit Trail Helper
// Enforces role-based admin permissions and records all moderation actions
// in the audit_events trail.
// ============================================================================

export interface AdminActor {
  id: string;
  email: string;
  isAdmin: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  resourceType: 'user' | 'report' | 'activity' | 'reward';
  resourceId: string;
  createdAt: string;
}

const auditTrail: AuditLogEntry[] = [];

export function assertAdminAuthorized(actor: AdminActor | null): void {
  if (!actor || !actor.isAdmin) {
    throw new Error('Forbidden: Administrator role required to access this endpoint.');
  }
}

export function recordAdminAuditEvent(params: {
  actor: AdminActor;
  action: string;
  resourceType: AuditLogEntry['resourceType'];
  resourceId: string;
}): AuditLogEntry {
  assertAdminAuthorized(params.actor);
  const entry: AuditLogEntry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: params.actor.id,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    createdAt: new Date().toISOString(),
  };
  auditTrail.unshift(entry);
  return entry;
}

export function getAdminAuditTrail(actor: AdminActor): AuditLogEntry[] {
  assertAdminAuthorized(actor);
  return [...auditTrail];
}

export const ROLES = {
  SUPER_ADMIN: ['*'],
  PLATFORM_SUPPORT: ['tenant:read', 'queue:read', 'display:read'],
  TENANT_ADMIN: ['tenant:manage', 'user:manage', 'queue:manage', 'display:manage', 'branch:manage', 'patient:manage', 'appointment:create'],
  BRANCH_ADMIN: ['branch:manage', 'queue:manage', 'display:manage', 'patient:manage', 'appointment:create'],
  RECEPTIONIST: ['patient:manage', 'token:create', 'queue:read', 'appointment:create'],
  DOCTOR: ['queue:read', 'token:call', 'token:start', 'token:complete', 'prescription:write'],
  PHARMACIST: ['queue:read', 'pharmacy:prepare', 'pharmacy:ready', 'pharmacy:dispense'],
  NURSE: ['queue:read', 'token:assist'],
  LAB_TECHNICIAN: ['queue:read', 'lab:collect', 'lab:result'],
  ACCOUNTANT: ['billing:read', 'invoice:manage'],
  PATIENT: ['self:read', 'appointment:create'],
  DISPLAY_CLIENT: ['display:read', 'queue:read'],
  AUDITOR: ['audit:read'],
} as const;

export type Role = keyof typeof ROLES;

export function hasPermission(role: string, permission: string): boolean {
  const rolePermissions = ROLES[role as Role] as readonly string[] | undefined;
  if (!rolePermissions) {
    return false;
  }
  return rolePermissions.includes('*') || rolePermissions.includes(permission);
}

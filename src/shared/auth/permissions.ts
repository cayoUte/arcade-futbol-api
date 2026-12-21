export const PERMISSIONS = {
  MATCHES_PLAY: 'matches.play',
  MATCHES_VOID: 'matches.void',
  REPORTS_READ: 'reports.read',
  AUDIT_READ: 'audit.read',
  USERS_MANAGE: 'users.manage',
  ROLES_ASSIGN: 'roles.assign',
  SEASONS_MANAGE: 'seasons.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly Permission[] = Object.freeze(
  Object.values(PERMISSIONS),
);

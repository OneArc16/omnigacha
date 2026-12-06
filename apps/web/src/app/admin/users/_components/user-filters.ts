import type { AdminUserRecord } from '../../../../lib/api';

export type UserRoleFilter = 'ALL' | AdminUserRecord['role'];
export type UserStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

export type UserFilters = {
  role: UserRoleFilter;
  status: UserStatusFilter;
};

export const DEFAULT_USER_FILTERS: UserFilters = { role: 'ALL', status: 'ALL' };

export const ROLE_FILTER_OPTIONS: { value: UserRoleFilter; label: string }[] = [
  { value: 'ALL', label: 'Todos los roles' },
  { value: 'USER', label: 'USER' },
  { value: 'ADMIN', label: 'ADMIN' },
];

export const STATUS_FILTER_OPTIONS: { value: UserStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Todos los estados' },
  { value: 'ACTIVE', label: 'Activos' },
  { value: 'INACTIVE', label: 'Inactivos' },
];

/** Serializes the filters into the `/admin/users` query; `ALL` adds nothing. */
export function buildUserFilterQuery({ role, status }: UserFilters): string {
  const params = new URLSearchParams();
  if (role !== 'ALL') params.set('role', role);
  if (status !== 'ALL') params.set('isActive', String(status === 'ACTIVE'));
  return params.toString();
}

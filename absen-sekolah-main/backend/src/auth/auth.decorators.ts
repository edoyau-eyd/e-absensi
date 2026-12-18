import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'allowed_roles';
export type AppRole = 'ADMIN' | 'TEACHER';
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);

import type { Request } from 'express';
import type { AppRole } from './auth.decorators.js';

export interface AuthenticatedUser {
  id: number;
  email: string;
  fullName: string;
  role: AppRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

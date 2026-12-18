import { API_URL, apiFetch } from './api';

export type UserRole = 'ADMIN' | 'TEACHER';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
}

async function responseError(response: Response) {
  try {
    const body = await response.json();
    return Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Permintaan gagal (${response.status}).`;
  } catch {
    return `Permintaan gagal (${response.status}).`;
  }
}

export async function login(email: string, password: string) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) throw new Error(await responseError(response));

  const result: { accessToken: string; user: AuthUser } = await response.json();
  sessionStorage.setItem('eabsensi-token', result.accessToken);
  return result.user;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await apiFetch('/auth/me');
  if (!response.ok) throw new Error(await responseError(response));
  return response.json();
}

export function logout() {
  sessionStorage.removeItem('eabsensi-token');
}

export async function getErrorMessage(response: Response) {
  return responseError(response);
}

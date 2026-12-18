import { apiFetch } from './api';

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();

    return Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Request gagal (${response.status}).`;
  } catch {
    return `Request gagal (${response.status}).`;
  }
}

export async function getActiveStudentCount(): Promise<number> {
  const response = await apiFetch('/students/count');

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const count: unknown = await response.json();
  if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
    throw new Error('Jumlah siswa dari server tidak valid.');
  }

  return count;
}

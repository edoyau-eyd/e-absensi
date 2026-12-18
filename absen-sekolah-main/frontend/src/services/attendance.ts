import type { AttendanceRecord, StatusType } from '../types';
import { apiFetch } from './api';

const STATUS_TO_API: Record<StatusType, string> = {
  Hadir: 'HADIR',
  Izin: 'IZIN',
  Sakit: 'SAKIT',
  Alpa: 'ALPA',
};

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();

    if (Array.isArray(body.message)) {
      return body.message.join(', ');
    }

    return body.message ?? `Request gagal (${response.status}).`;
  } catch {
    return `Request gagal (${response.status}).`;
  }
}

export async function getMorningAttendance(
  date?: string,
): Promise<AttendanceRecord[]> {
  const query = date ? `?${new URLSearchParams({ date })}` : '';
  const endpoint = date
    ? `/attendance/morning/by-date${query}`
    : '/attendance/morning';
  const response = await apiFetch(endpoint);

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
}

export async function createMorningAttendance(
  nisn: string,
  status: StatusType,
): Promise<AttendanceRecord> {
  const response = await apiFetch('/attendance/morning', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      nisn: nisn.trim(),
      status: STATUS_TO_API[status],
    }),
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return response.json();
}
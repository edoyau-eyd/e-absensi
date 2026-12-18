export type StatusType = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export interface Student {
  nisn: string;
  name: string;
  kelas: string;
  g?: string;
}

export interface AttendanceRecord extends Student {
  status: StatusType;
  time: string | null;
}
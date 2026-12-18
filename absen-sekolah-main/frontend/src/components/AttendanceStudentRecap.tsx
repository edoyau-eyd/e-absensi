import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMorningAttendance } from '../services/attendance';
import type { AttendanceRecord, StatusType } from '../types';
import './DailyClassRecap.css';

type Period = 'week' | 'month';

interface Props {
  period: Period;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

interface DatedAttendance extends AttendanceRecord {
  date: string;
}

interface StudentSummary {
  nisn: string;
  name: string;
  kelas: string;
  Hadir: number;
  Sakit: number;
  Izin: number;
  Alpa: number;
  total: number;
}

const STATUSES: StatusType[] = ['Hadir', 'Sakit', 'Izin', 'Alpa'];

function formatIsoDate(date: Date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function getMakassarDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return new Date(
    `${values.year}-${values.month}-${values.day}T00:00:00.000Z`,
  );
}

function getMonday(date: Date) {
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return monday;
}

function getCurrentWeek() {
  const monday = getMonday(getMakassarDate());
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);

  const year = thursday.getUTCFullYear();
  const firstMonday = getMonday(new Date(Date.UTC(year, 0, 4)));
  const week =
    Math.round(
      (monday.getTime() - firstMonday.getTime()) / (7 * 24 * 60 * 60 * 1000),
    ) + 1;

  return `${year}-W${String(week).padStart(2, '0')}`;
}

function getCurrentMonth() {
  return formatIsoDate(getMakassarDate()).slice(0, 7);
}

function getWeekDates(weekValue: string) {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekValue);
  if (!match) return [];

  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return [];

  const firstMonday = getMonday(new Date(Date.UTC(year, 0, 4)));
  firstMonday.setUTCDate(firstMonday.getUTCDate() + (week - 1) * 7);
  const thursday = new Date(firstMonday);
  thursday.setUTCDate(firstMonday.getUTCDate() + 3);
  if (thursday.getUTCFullYear() !== year) return [];

  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(firstMonday);
    date.setUTCDate(firstMonday.getUTCDate() + index);
    return formatIsoDate(date);
  });
}

function getMonthDates(monthValue: string) {
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  if (!match) return [];

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: daysInMonth }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, index + 1));
    return date.getUTCDay() === 0 || date.getUTCDay() === 6
      ? null
      : formatIsoDate(date);
  }).filter((date): date is string => date !== null);
}

function formatDate(date: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(new Date(`${date}T00:00:00.000Z`));
}

function summarizeByStudent(records: DatedAttendance[]) {
  const students = new Map<string, StudentSummary>();

  records.forEach((record) => {
    const student = students.get(record.nisn) ?? {
      nisn: record.nisn,
      name: record.name,
      kelas: record.kelas,
      Hadir: 0,
      Sakit: 0,
      Izin: 0,
      Alpa: 0,
      total: 0,
    };

    student[record.status] += 1;
    student.total += 1;
    student.kelas = record.kelas;
    students.set(record.nisn, student);
  });

  return [...students.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'id-ID'),
  );
}

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(
  students: StudentSummary[],
  period: Period,
  value: string,
) {
  const rows = [
    ['No', 'NISN', 'Nama', 'Kelas', ...STATUSES, 'Total Catatan'],
    ...students.map((student, index) => [
      String(index + 1),
      student.nisn,
      student.name,
      student.kelas,
      ...STATUSES.map((status) => String(student[status])),
      String(student.total),
    ]),
  ];
  const csv = rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `rekap-${period === 'week' ? 'mingguan' : 'bulanan'}-${value.toLowerCase()}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AttendanceStudentRecap({
  period,
  theme,
  onToggleTheme,
}: Props) {
  const navigate = useNavigate();
  const [value, setValue] = useState(
    period === 'week' ? getCurrentWeek() : getCurrentMonth(),
  );
  const [records, setRecords] = useState<DatedAttendance[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const dates = useMemo(
    () => (period === 'week' ? getWeekDates(value) : getMonthDates(value)),
    [period, value],
  );

  useEffect(() => {
    let active = true;

    Promise.all(
      dates.map(async (date) => {
        const dailyRecords = await getMorningAttendance(date);
        return dailyRecords.map((record) => ({ ...record, date }));
      }),
    )
      .then((dailyRecords) => {
        if (active) setRecords(dailyRecords.flat());
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : 'Tidak dapat memuat rekap absensi.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dates]);

  const students = useMemo(() => summarizeByStudent(records), [records]);
  const filteredStudents = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
    if (!normalizedQuery) return students;

    return students.filter((student) =>
      [student.nisn, student.name, student.kelas].some((value) =>
        value.toLocaleLowerCase('id-ID').includes(normalizedQuery),
      ),
    );
  }, [students, query]);
  const title =
    period === 'week' ? 'Rekap Mingguan Per Siswa' : 'Rekap Bulanan Per Siswa';
  const periodLabel =
    period === 'week'
      ? dates.length === 5
        ? `${formatDate(dates[0])} – ${formatDate(dates[4])}`
        : 'Pilih minggu yang valid'
      : value
        ? formatDate(`${value}-01`, { month: 'long', year: 'numeric' })
        : 'Pilih bulan';
  const backPath = period === 'week' ? '/rekap-mingguan' : '/';

  function changePeriod(nextValue: string) {
    setValue(nextValue);
    setLoading(true);
    setError('');
    setRecords([]);
  }

  return (
    <div className="wrap daily-class-recap student-attendance-recap">
      <header className="topbar">
        <div>
          <h2>{title}</h2>
          <p>Ringkasan status kehadiran setiap siswa.</p>
        </div>
        <div className="top-actions">
          <button
            className="icon-btn"
            type="button"
            aria-label="Ganti tema terang atau gelap"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => navigate(backPath)}
          >
            Kembali
          </button>
        </div>
      </header>

      {error && (
        <div className="panel daily-class-error" role="alert">
          <strong>Gagal memuat rekap.</strong> {error}
        </div>
      )}

      <section className="panel">
        <div className="daily-class-controls">
          <label className="field">
            {period === 'week' ? 'Pilih minggu' : 'Pilih bulan'}
            <input
              type={period}
              value={value}
              onChange={(event) => changePeriod(event.target.value)}
              aria-label={period === 'week' ? 'Pilih minggu rekap' : 'Pilih bulan rekap'}
            />
          </label>

          <label className="field">
            Cari siswa
            <input
              type="search"
              placeholder="Nama, NISN, atau kelas"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Cari siswa berdasarkan nama, NISN, atau kelas"
            />
          </label>

          <button
            className="btn btn-primary"
            type="button"
            onClick={() => downloadCsv(filteredStudents, period, value)}
            disabled={loading || filteredStudents.length === 0}
          >
            Ekspor CSV
          </button>
        </div>

        <p className="sub daily-class-summary">
          {loading
            ? 'Memuat data absensi…'
            : `${periodLabel} · ${filteredStudents.length} siswa · ${records.length} catatan absensi`}
        </p>
      </section>

      <section className="panel">
        {loading ? (
          <div className="empty" role="status">
            Memuat rekap absensi…
          </div>
        ) : error ? (
          <div className="empty">Rekap tidak dapat ditampilkan.</div>
        ) : filteredStudents.length === 0 ? (
          <div className="empty">
            {students.length === 0
              ? `Belum ada catatan absensi pada ${period === 'week' ? 'minggu' : 'bulan'} ini.`
              : 'Tidak ada siswa yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>NISN</th>
                  <th>Nama</th>
                  <th>Kelas</th>
                  {STATUSES.map((status) => (
                    <th key={status}>{status}</th>
                  ))}
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((student, index) => (
                  <tr key={student.nisn}>
                    <td>{index + 1}</td>
                    <td className="mono">{student.nisn}</td>
                    <td>{student.name}</td>
                    <td>{student.kelas}</td>
                    {STATUSES.map((status) => (
                      <td key={status}>{student[status]}</td>
                    ))}
                    <td>{student.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

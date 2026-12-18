import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMorningAttendance } from '../services/attendance';
import type { AttendanceRecord } from '../types';
import './DailyClassRecap.css';

interface WeeklyAttendanceRecord extends AttendanceRecord {
  date: string;
}

type Period = 'week' | 'month';

interface Props {
  period?: Period;
}

function getMonday(date: Date) {
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return monday;
}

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
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return new Date(`${values.year}-${values.month}-${values.day}T00:00:00.000Z`);
}

function getCurrentIsoWeek() {
  const monday = getMonday(getMakassarDate());
  const thursday = new Date(monday);
  thursday.setUTCDate(monday.getUTCDate() + 3);

  const year = thursday.getUTCFullYear();
  const firstMonday = getMonday(new Date(Date.UTC(year, 0, 4)));
  const week = Math.round(
    (monday.getTime() - firstMonday.getTime()) / (7 * 24 * 60 * 60 * 1000),
  ) + 1;

  return `${year}-W${String(week).padStart(2, '0')}`;
}

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}`;
}

function getWeekDates(weekValue: string) {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekValue);
  if (!match) return [];

  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) return [];

  const firstMonday = getMonday(new Date(Date.UTC(year, 0, 4)));
  firstMonday.setUTCDate(firstMonday.getUTCDate() + (week - 1) * 7);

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

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(
  records: WeeklyAttendanceRecord[],
  period: Period,
  value: string,
) {
  const rows = [
    ['No', 'Tanggal', 'Hari', 'NISN', 'Nama', 'Kelas', 'Status', 'Jam'],
    ...records.map((record, index) => [
      String(index + 1),
      formatDate(record.date),
      formatDate(record.date, { weekday: 'long' }),
      record.nisn,
      record.name,
      record.kelas,
      record.status,
      record.time ?? '',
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

export default function AttendanceClassRecap({ period = 'week' }: Props) {
  const navigate = useNavigate();
  const [periodValue, setPeriodValue] = useState(
    period === 'week' ? getCurrentIsoWeek() : getCurrentMonth(),
  );
  const [records, setRecords] = useState<WeeklyAttendanceRecord[]>([]);
  const [classQuery, setClassQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const dates = useMemo(
    () =>
      period === 'week'
        ? getWeekDates(periodValue)
        : getMonthDates(periodValue),
    [period, periodValue],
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

  const filteredRecords = useMemo(() => {
    const query = classQuery.trim().toLocaleLowerCase('id-ID');
    if (!query) return records;

    return records.filter((record) =>
      record.kelas.toLocaleLowerCase('id-ID').includes(query),
    );
  }, [records, classQuery]);

  const classCount = new Set(
    filteredRecords.map((record) => record.kelas),
  ).size;
  const periodLabel =
    period === 'week'
      ? dates.length === 5
        ? `${formatDate(dates[0])} – ${formatDate(dates[4])}`
        : 'Pilih minggu yang valid'
      : periodValue
        ? formatDate(`${periodValue}-01`, { month: 'long', year: 'numeric' })
        : 'Pilih bulan';

  function changePeriod(nextValue: string) {
    setPeriodValue(nextValue);
    setLoading(true);
    setError('');
    setRecords([]);
  }

  return (
    <div className="wrap daily-class-recap weekly-class-recap">
      <header className="topbar">
        <div>
          <h2>Rekap {period === 'week' ? 'Mingguan' : 'Bulanan'} Per Kelas</h2>
          <p>Data absensi hari sekolah, Senin sampai Jumat.</p>
        </div>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => navigate(period === 'week' ? '/rekap-mingguan' : '/rekap-bulanan')}
        >
          Kembali
        </button>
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
              value={periodValue}
              onChange={(event) => changePeriod(event.target.value)}
              aria-label={`Pilih ${period === 'week' ? 'minggu' : 'bulan'} rekap`}
            />
          </label>

          <label className="field">
            Cari kelas
            <input
              type="search"
              placeholder="Contoh: XI IPA 1"
              value={classQuery}
              onChange={(event) => setClassQuery(event.target.value)}
              aria-label="Cari berdasarkan nama kelas"
            />
          </label>

          <button
            className="btn btn-primary"
            type="button"
            onClick={() => downloadCsv(filteredRecords, period, periodValue)}
            disabled={loading || filteredRecords.length === 0}
          >
            Ekspor CSV
          </button>
        </div>

        <p className="sub daily-class-summary">
          {loading
            ? 'Memuat data absensi…'
            : `${periodLabel} · ${filteredRecords.length} catatan absensi dari ${classCount} kelas`}
        </p>
      </section>

      <section className="panel">
        {loading ? (
          <div className="empty" role="status">
            Memuat rekap absensi…
          </div>
        ) : error ? (
          <div className="empty">Rekap tidak dapat ditampilkan.</div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty">
            {records.length === 0
              ? `Belum ada catatan absensi pada ${period === 'week' ? 'minggu' : 'bulan'} ini.`
              : 'Tidak ada catatan untuk kelas tersebut.'}
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tanggal</th>
                  <th>Hari</th>
                  <th>NISN</th>
                  <th>Nama</th>
                  <th>Kelas</th>
                  <th>Status</th>
                  <th>Jam</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record, index) => (
                  <tr key={`${record.date}-${record.nisn}`}>
                    <td>{index + 1}</td>
                    <td>{formatDate(record.date)}</td>
                    <td>{formatDate(record.date, { weekday: 'long' })}</td>
                    <td className="mono">{record.nisn}</td>
                    <td>{record.name}</td>
                    <td>{record.kelas}</td>
                    <td>{record.status}</td>
                    <td>{record.time ?? '—'}</td>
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

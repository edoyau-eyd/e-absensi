import { useEffect, useMemo, useState } from 'react';
import { getMorningAttendance } from '../services/attendance';
import type { AttendanceRecord } from '../types';
import './DailyClassRecap.css';

function escapeCsv(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(records: AttendanceRecord[], className: string) {
  const rows = [
    ['No', 'NISN', 'Nama', 'Kelas', 'Status', 'Jam'],
    ...records.map((record, index) => [
      String(index + 1),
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
  const safeClassName = className
    ? className.replace(/[^a-z0-9-_]+/gi, '-')
    : 'semua-kelas';

  link.href = url;
  link.download = `rekap-harian-${safeClassName}.csv`;
  link.click();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DailyClassRecap() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [classQuery, setClassQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    getMorningAttendance()
      .then((data) => {
        if (active) {
          setRecords(data);
          setError('');
        }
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
  }, []);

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

  return (
    <div className="wrap daily-class-recap">
      <header className="topbar">
        <div>
          <h2>Rekap Harian Per Kelas</h2>
          <p>Cari kelas dan unduh rekap kehadiran hari ini.</p>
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
            onClick={() => downloadCsv(filteredRecords, classQuery.trim())}
            disabled={loading || filteredRecords.length === 0}
          >
            Ekspor CSV
          </button>
        </div>

        <p className="sub daily-class-summary">
          {loading
            ? 'Memuat data absensi…'
            : `${filteredRecords.length} catatan absensi dari ${classCount} kelas`}
        </p>
      </section>

      <section className="panel">
        {loading ? (
          <div className="empty" role="status">
            Memuat rekap absensi…
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="empty">
            {records.length === 0
              ? 'Belum ada catatan absensi hari ini.'
              : 'Tidak ada catatan untuk kelas tersebut.'}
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
                  <th>Status</th>
                  <th>Jam</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record, index) => (
                  <tr key={`${record.nisn}-${index}`}>
                    <td>{index + 1}</td>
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
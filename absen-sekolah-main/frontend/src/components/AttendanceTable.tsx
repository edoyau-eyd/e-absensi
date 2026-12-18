import type { AttendanceRecord } from '../types';

interface Props {
  records: AttendanceRecord[];
  filter: string;
  query: string;
  dateShort: string;
}

export default function AttendanceTable({
  records,
  filter,
  query,
  dateShort,
}: Props) {
  const normalizedQuery = query.trim().toLowerCase();

  const filteredRecords = records.filter((record) => {
    if (filter !== 'Semua' && record.status !== filter) {
      return false;
    }

    return (
      !normalizedQuery ||
      record.name.toLowerCase().includes(normalizedQuery) ||
      record.nisn.includes(normalizedQuery)
    );
  });

  if (filteredRecords.length === 0) {
    return <div className="empty">Belum ada data yang cocok.</div>;
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th style={{ width: 64 }}>No</th>
            <th>Tanggal</th>
            <th>Nama (NISN)</th>
            <th>Waktu Masuk</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {filteredRecords.map((record, index) => (
            <tr key={record.nisn}>
              <td className="no">{index + 1}</td>
              <td>{dateShort}</td>
              <td className="who">
                <b>{record.name}</b>
                <span>{record.nisn} · {record.kelas}</span>
              </td>
              <td className="mono">{record.time ?? '—'}</td>
              <td>
                <span className={`pill ${record.status}`}>{record.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
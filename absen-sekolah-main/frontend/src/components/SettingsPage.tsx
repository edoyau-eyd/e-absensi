import { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import './SettingsPage.css';

interface Semester {
  id: number;
  name: string;
  startsOn: string;
  endsOn: string;
  academicYear: { name: string };
}

interface Holiday {
  id: number;
  date: string;
  name: string;
}

function dateInputValue(value: string) {
  return value.slice(0, 10);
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

export default function SettingsPage() {
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [academicYear, setAcademicYear] = useState('');
  const [semesterName, setSemesterName] = useState('Ganjil');
  const [semesterStart, setSemesterStart] = useState('');
  const [semesterEnd, setSemesterEnd] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadSettings() {
    setLoading(true);
    setError('');

    try {
      const [semesterResponse, holidayResponse] = await Promise.all([
        apiFetch('/settings/semesters'),
        apiFetch('/settings/holidays'),
      ]);

      if (!semesterResponse.ok) {
        throw new Error(await responseError(semesterResponse));
      }
      if (!holidayResponse.ok) {
        throw new Error(await responseError(holidayResponse));
      }

      setSemesters((await semesterResponse.json()) as Semester[]);
      setHolidays((await holidayResponse.json()) as Holiday[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal memuat pengaturan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  async function saveSemester(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');

    try {
      const response = await apiFetch('/settings/semesters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          academicYear,
          name: semesterName,
          startsOn: semesterStart,
          endsOn: semesterEnd,
        }),
      });

      if (!response.ok) throw new Error(await responseError(response));

      setNotice('Pengaturan semester berhasil disimpan.');
      await loadSettings();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan semester.');
    }
  }

  async function saveHoliday(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');

    const weekday = new Date(`${holidayDate}T00:00:00`).getDay();
    if (weekday === 0 || weekday === 6) {
      setError('Sabtu dan Minggu otomatis dianggap hari libur; pilih tanggal hari kerja.');
      return;
    }

    try {
      const response = await apiFetch('/settings/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: holidayDate, name: holidayName }),
      });

      if (!response.ok) throw new Error(await responseError(response));

      setHolidayName('');
      setHolidayDate('');
      setNotice('Tanggal libur berhasil disimpan.');
      await loadSettings();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan tanggal libur.');
    }
  }

  async function deleteHoliday(holiday: Holiday) {
    if (!window.confirm(`Hapus libur "${holiday.name}"?`)) return;

    try {
      const response = await apiFetch(`/settings/holidays/${holiday.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error(await responseError(response));

      setNotice('Tanggal libur berhasil dihapus.');
      await loadSettings();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menghapus tanggal libur.');
    }
  }

  function editSemester(semester: Semester) {
    setAcademicYear(semester.academicYear.name);
    setSemesterName(semester.name);
    setSemesterStart(dateInputValue(semester.startsOn));
    setSemesterEnd(dateInputValue(semester.endsOn));
  }

  return (
    <div className="wrap settings-page">
      <header className="topbar">
        <div>
          <h2>Pengaturan Kalender Sekolah</h2>
          <p>Atur semester dan tanggal libur. Sabtu–Minggu otomatis dikecualikan.</p>
        </div>
      </header>

      {error && <div className="settings-message settings-error" role="alert">{error}</div>}
      {notice && <div className="settings-message settings-success" role="status">{notice}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Atur semester</h3>
            <span className="sub">Tanggal mulai dan selesai semester.</span>
          </div>
        </div>

        <form className="settings-form" onSubmit={(event) => void saveSemester(event)}>
          <label className="field">
            Tahun ajaran
            <input
              required
              placeholder="2025/2026"
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
            />
          </label>

          <label className="field">
            Semester
            <select
              value={semesterName}
              onChange={(event) => setSemesterName(event.target.value)}
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </label>

          <label className="field">
            Tanggal mulai
            <input
              required
              type="date"
              value={semesterStart}
              onChange={(event) => setSemesterStart(event.target.value)}
            />
          </label>

          <label className="field">
            Tanggal selesai
            <input
              required
              type="date"
              value={semesterEnd}
              onChange={(event) => setSemesterEnd(event.target.value)}
            />
          </label>

          <button className="btn btn-primary" type="submit">
            Simpan semester
          </button>
        </form>

        <h4>Semester tersimpan</h4>
        {loading ? (
          <div className="empty">Memuat semester…</div>
        ) : semesters.length === 0 ? (
          <div className="empty">Belum ada semester yang diatur.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tahun ajaran</th>
                  <th>Semester</th>
                  <th>Mulai</th>
                  <th>Selesai</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {semesters.map((semester) => (
                  <tr key={semester.id}>
                    <td>{semester.academicYear.name}</td>
                    <td>{semester.name}</td>
                    <td>{dateInputValue(semester.startsOn)}</td>
                    <td>{dateInputValue(semester.endsOn)}</td>
                    <td>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => editSemester(semester)}
                      >
                        Ubah
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Atur tanggal merah / libur nasional</h3>
            <span className="sub">Masukkan tanggal libur pada hari kerja secara manual.</span>
          </div>
        </div>

        <form className="settings-form" onSubmit={(event) => void saveHoliday(event)}>
          <label className="field">
            Tanggal
            <input
              required
              type="date"
              value={holidayDate}
              onChange={(event) => setHolidayDate(event.target.value)}
            />
          </label>

          <label className="field">
            Nama libur
            <input
              required
              placeholder="Contoh: Hari Kemerdekaan"
              value={holidayName}
              onChange={(event) => setHolidayName(event.target.value)}
            />
          </label>

          <button className="btn btn-primary" type="submit">
            Tambahkan libur
          </button>
        </form>

        {holidays.length === 0 ? (
          <div className="empty">Belum ada tanggal libur manual.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Keterangan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {holidays.map((holiday) => (
                  <tr key={holiday.id}>
                    <td>{dateInputValue(holiday.date)}</td>
                    <td>{holiday.name}</td>
                    <td>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => void deleteHoliday(holiday)}
                      >
                        Hapus
                      </button>
                    </td>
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
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '../services/api';
import './DatabaseSiswa.css';

interface Student {
  id: number;
  nisn: string;
  nama: string;
  kelas: string;
  grade: string;
  academicYear: string;
}

const emptyStudent: Omit<Student, 'id'> = {
  nisn: '',
  nama: '',
  kelas: '',
  grade: '',
  academicYear: '',
};

async function readError(response: Response) {
  try {
    const body = await response.json();
    return Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Permintaan gagal (${response.status}).`;
  } catch {
    return `Permintaan gagal (${response.status}).`;
  }
}

export default function DatabaseSiswa() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyStudent);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());

        const response = await apiFetch(
          `/students?${params.toString()}`,
          { signal: controller.signal },
        );

        if (!response.ok) throw new Error(await readError(response));

        setStudents((await response.json()) as Student[]);
      } catch (caught) {
        if (caught instanceof Error && caught.name !== 'AbortError') {
          setError(caught.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  function startEdit(student: Student) {
    setEditing(student);
    setForm({
      nisn: student.nisn,
      nama: student.nama,
      kelas: student.kelas === '—' ? '' : student.kelas,
      grade: student.grade === '—' ? '' : student.grade,
      academicYear:
        student.academicYear === '—' ? '' : student.academicYear,
    });
    setError('');
    setNotice('');
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await apiFetch(`/students/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!response.ok) throw new Error(await readError(response));

      setNotice('Data siswa berhasil diperbarui.');
      setEditing(null);
      setSearch((current) => `${current}`);
      // Muat ulang data setelah perubahan.
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());

      const refreshed = await apiFetch(`/students?${params.toString()}`);
      if (refreshed.ok) setStudents((await refreshed.json()) as Student[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Nonaktifkan ${student.nama} (${student.nisn})? Riwayat absensinya tetap disimpan.`,
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      const response = await apiFetch(`/students/${student.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error(await readError(response));

      setStudents((current) => current.filter((item) => item.id !== student.id));
      setNotice(`${student.nama} berhasil dinonaktifkan.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menghapus siswa.');
    }
  }

  return (
    <div className="wrap">
      <header className="topbar">
        <div>
          <h2>Database Siswa</h2>
          <p>Cari, edit, dan nonaktifkan data siswa.</p>
        </div>
      </header>

      <section className="panel">
        <label className="search">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama, kelas, atau NISN"
            aria-label="Cari nama, kelas, atau NISN"
          />
        </label>
      </section>

      {error && <div className="students-import-message students-import-error" role="alert">{error}</div>}
      {notice && <div className="students-import-message students-import-success" role="status">{notice}</div>}

      <section className="panel">
        {loading ? (
          <div className="empty" role="status">Memuat data siswa…</div>
        ) : students.length === 0 ? (
          <div className="empty">Data siswa tidak ditemukan.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>NISN</th>
                  <th>Nama</th>
                  <th>Tingkat</th>
                  <th>Kelas</th>
                  <th>Tahun ajaran</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={student.id}>
                    <td>{index + 1}</td>
                    <td className="mono">{student.nisn}</td>
                    <td>{student.nama}</td>
                    <td>{student.grade}</td>
                    <td>{student.kelas}</td>
                    <td>{student.academicYear}</td>
                    <td>
                      <div className="database-student-actions">
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() => startEdit(student)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() => void deleteStudent(student)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div className="database-modal-backdrop" role="presentation">
          <section
            className="panel database-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-student-title"
          >
            <h3 id="edit-student-title">Edit Data Siswa</h3>

            <form className="database-edit-form" onSubmit={(event) => void saveEdit(event)}>
              <label className="field">
                NISN
                <input
                  required
                  maxLength={10}
                  value={form.nisn}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      nisn: event.target.value.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                />
              </label>

              <label className="field">
                Nama siswa
                <input
                  required
                  value={form.nama}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, nama: event.target.value }))
                  }
                />
              </label>

              <label className="field">
                Tahun ajaran
                <input
                  required
                  placeholder="2025/2026"
                  value={form.academicYear}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      academicYear: event.target.value,
                    }))
                  }
                />
              </label>

              <label className="field">
                Tingkat
                <select
                  required
                  value={form.grade}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, grade: event.target.value }))
                  }
                >
                  <option value="">Pilih tingkat</option>
                  <option value="X">X</option>
                  <option value="XI">XI</option>
                  <option value="XII">XII</option>
                </select>
              </label>

              <label className="field">
                Kelas
                <input
                  required
                  value={form.kelas}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, kelas: event.target.value }))
                  }
                />
              </label>

              <div className="database-edit-actions">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setEditing(null)}
                  disabled={saving}
                >
                  Batal
                </button>
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? 'Menyimpan…' : 'Simpan perubahan'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
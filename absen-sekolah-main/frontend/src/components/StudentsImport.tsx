import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { apiFetch } from '../services/api';
import './StudentsImport.css';

interface StudentImportItem {
  nisn: string;
  nama: string;
  academicYear: string;
  grade: string;
  kelas: string;
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let value = '';
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"' && line[index + 1] === '"' && insideQuotes) {
      value += '"';
      index += 1;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === ',' && !insideQuotes) {
      values.push(value.trim());
      value = '';
    } else {
      value += char;
    }
  }

  if (insideQuotes) {
    throw new Error('CSV memiliki tanda kutip yang tidak berpasangan.');
  }

  values.push(value.trim());
  return values;
}

function parseCsv(text: string): StudentImportItem[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');

  if (lines.length < 2) {
    throw new Error('File CSV belum memiliki data siswa.');
  }

  const headers = parseCsvLine(lines[0]).map((header) =>
    header.trim().toLowerCase().replace(/[\s_-]/g, ''),
  );

  const indexes = {
    nisn: headers.indexOf('nisn'),
    nama: headers.indexOf('nama'),
    academicYear: headers.indexOf('academicyear'),
    grade: headers.indexOf('grade'),
    kelas: headers.indexOf('kelas'),
  };

  if (Object.values(indexes).some((index) => index < 0)) {
    throw new Error(
      'Header harus berisi kolom: nisn, nama, academicYear, grade, kelas.',
    );
  }

  const students = lines.slice(1).map((line, index) => {
    const columns = parseCsvLine(line);

    return {
      nisn: (columns[indexes.nisn] ?? '').trim(),
      nama: (columns[indexes.nama] ?? '').trim(),
      academicYear: (columns[indexes.academicYear] ?? '').trim(),
      grade: (columns[indexes.grade] ?? '').trim(),
      kelas: (columns[indexes.kelas] ?? '').trim(),
      rowNumber: index + 2,
    };
  });

  const seenNisn = new Set<string>();

  for (const student of students) {
    if (!/^\d{10}$/.test(student.nisn)) {
      throw new Error(`NISN pada baris ${student.rowNumber} harus 10 angka.`);
    }

    if (!student.nama || !student.academicYear || !student.grade || !student.kelas) {
      throw new Error(`Semua kolom pada baris ${student.rowNumber} harus diisi.`);
    }

    if (!/^\d{4}\/\d{4}$/.test(student.academicYear)) {
      throw new Error(
        `Tahun ajaran pada baris ${student.rowNumber} harus seperti 2025/2026.`,
      );
    }

    if (seenNisn.has(student.nisn)) {
      throw new Error(`NISN ${student.nisn} tercantum lebih dari sekali.`);
    }

    seenNisn.add(student.nisn);
  }

  return students.map(({ nisn, nama, academicYear, grade, kelas }) => ({
    nisn,
    nama,
    academicYear,
    grade,
    kelas,
  }));
}

function downloadTemplate() {
  const rows = [
    'nisn,nama,academicYear,grade,kelas',
    '0081123401,Muh. Arfan Syahputra,2025/2026,X,X-1',
    '0081123402,Siti Nurhaliza,2025/2026,X,X-2',
    '0071123411,Andi Nurul Afifah,2025/2026,XI,XI IPA 1',
  ];

  const blob = new Blob(['\uFEFF', rows.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'template-siswa-dan-kelas.csv';
  link.click();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();

    return Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message ?? `Impor gagal (${response.status}).`;
  } catch {
    return `Impor gagal (${response.status}).`;
  }
}

export default function StudentsImport() {
  const [students, setStudents] = useState<StudentImportItem[]>([]);
  const [nisn, setNisn] = useState('');
  const [nama, setNama] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [grade, setGrade] = useState('');
  const [kelas, setKelas] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) return;

    setError('');
    setNotice('');

    try {
      const parsedStudents = parseCsv(await file.text());
      setStudents(parsedStudents);
    } catch (caught) {
      setStudents([]);
      setError(
        caught instanceof Error ? caught.message : 'File CSV tidak dapat dibaca.',
      );
    }
  }

  function handleAddManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');

    const newStudent = {
      nisn: nisn.trim(),
      nama: nama.trim(),
      academicYear: academicYear.trim(),
      grade: grade.trim(),
      kelas: kelas.trim(),
    };

    if (!/^\d{10}$/.test(newStudent.nisn)) {
      setError('NISN harus terdiri dari 10 angka.');
      return;
    }

    if (
      !newStudent.nama ||
      !newStudent.academicYear ||
      !newStudent.grade ||
      !newStudent.kelas
    ) {
      setError('Semua kolom harus diisi.');
      return;
    }

    if (!/^\d{4}\/\d{4}$/.test(newStudent.academicYear)) {
      setError('Tahun ajaran harus menggunakan format seperti 2025/2026.');
      return;
    }

    if (students.some((student) => student.nisn === newStudent.nisn)) {
      setError(`NISN ${newStudent.nisn} sudah ada dalam daftar.`);
      return;
    }

    setStudents((current) => [...current, newStudent]);
    setNisn('');
    setNama('');
    setAcademicYear('');
    setGrade('');
    setKelas('');
  }

  async function handleImport() {
    if (students.length === 0) {
      setError('Tambahkan atau unggah data siswa terlebih dahulu.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await apiFetch('/students/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students }),
      });

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const result: { processed: number } = await response.json();
      setNotice(`${result.processed} data siswa berhasil diimpor.`);
      setStudents([]);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Gagal mengimpor data siswa.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="wrap students-import">
      <header className="topbar">
        <div>
          <h2>Impor Data Siswa</h2>
          <p>Tambahkan siswa beserta tahun ajaran dan kelasnya.</p>
        </div>
      </header>

      <section className="panel">
        <div className="panel-head students-import-heading">
          <div>
            <h3>Unggah dari file</h3>
            <span className="sub">Gunakan template CSV yang disediakan.</span>
          </div>

          <button
            className="btn btn-ghost"
            type="button"
            onClick={downloadTemplate}
          >
            Unduh template
          </button>
        </div>

        <label className="students-file-field">
          <span>Pilih file CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void handleFileChange(event)}
          />
        </label>

        <p className="students-import-help">
          Kolom yang wajib ada: <code>nisn</code>, <code>nama</code>,{' '}
          <code>academicYear</code>, <code>grade</code>, dan <code>kelas</code>.
        </p>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Input manual</h3>
            <span className="sub">Tambahkan satu siswa ke daftar pratinjau.</span>
          </div>
        </div>

        <form className="students-manual-form" onSubmit={handleAddManual}>
          <label className="field">
            NISN
            <input
              value={nisn}
              onChange={(event) =>
                setNisn(event.target.value.replace(/\D/g, '').slice(0, 10))
              }
              inputMode="numeric"
              maxLength={10}
              placeholder="10 angka"
              required
            />
          </label>

          <label className="field">
            Nama siswa
            <input
              value={nama}
              onChange={(event) => setNama(event.target.value)}
              placeholder="Nama lengkap"
              required
            />
          </label>

          <label className="field">
            Tahun ajaran
            <input
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              placeholder="2025/2026"
              required
            />
          </label>

          <label className="field">
            Tingkat
            <select
              value={grade}
              onChange={(event) => setGrade(event.target.value)}
              required
            >
              <option value="">Pilih tingkat</option>
              <option value="X">X</option>
              <option value="XI">XI</option>
              <option value="XII">XII</option>
            </select>
          </label>

          <label className="field">
            Nama kelas
            <input
              value={kelas}
              onChange={(event) => setKelas(event.target.value)}
              placeholder="Contoh: X-1 atau XI IPA 1"
              required
            />
          </label>

          <button className="btn btn-ghost" type="submit">
            Tambahkan ke daftar
          </button>
        </form>
      </section>

      {error && (
        <div className="students-import-message students-import-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="students-import-message students-import-success" role="status">
          {notice}
        </div>
      )}

      <section className="panel">
        <div className="panel-head students-import-heading">
          <div>
            <h3>Pratinjau data</h3>
            <span className="sub">{students.length} siswa siap diimpor</span>
          </div>

          <button
            className="btn btn-primary"
            type="button"
            onClick={() => void handleImport()}
            disabled={saving || students.length === 0}
          >
            {saving ? 'Menyimpan…' : 'Simpan ke database'}
          </button>
        </div>

        {students.length === 0 ? (
          <div className="empty">Belum ada data untuk ditampilkan.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>NISN</th>
                  <th>Nama</th>
                  <th>Tahun ajaran</th>
                  <th>Tingkat</th>
                  <th>Kelas</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={student.nisn}>
                    <td>{index + 1}</td>
                    <td className="mono">{student.nisn}</td>
                    <td>{student.nama}</td>
                    <td>{student.academicYear}</td>
                    <td>{student.grade}</td>
                    <td>{student.kelas}</td>
                    <td>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() =>
                          setStudents((current) =>
                            current.filter((item) => item.nisn !== student.nisn),
                          )
                        }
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
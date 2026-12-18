import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '../services/api';
import { getErrorMessage } from '../services/auth';
import type { UserRole } from '../services/auth';
import './DatabaseSiswa.css';
import './StudentsImport.css';

interface ManagedUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  role: 'TEACHER' as UserRole,
};

export default function AccountManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'TEACHER' as UserRole,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function fetchUsers(): Promise<ManagedUser[]> {
    const response = await apiFetch('/users');
    if (!response.ok) throw new Error(await getErrorMessage(response));
    return response.json();
  }

  async function loadUsers() {
    try {
      setUsers(await fetchUsers());
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal memuat akun.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    fetchUsers()
      .then((loadedUsers) => {
        if (active) {
          setUsers(loadedUsers);
          setError('');
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : 'Gagal memuat akun.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await apiFetch('/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setForm(EMPTY_FORM);
      setNotice('Akun berhasil dibuat.');
      await loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal membuat akun.');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(user: ManagedUser) {
    setEditing(user);
    setEditForm({
      fullName: user.fullName,
      email: user.email,
      password: '',
      role: user.role,
    });
    setError('');
    setNotice('');
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch(`/users/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: editForm.fullName,
          email: editForm.email,
          role: editForm.role,
          ...(editForm.password ? { password: editForm.password } : {}),
        }),
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setEditing(null);
      setNotice('Data akun berhasil diperbarui.');
      await loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal memperbarui akun.');
    } finally {
      setSaving(false);
    }
  }

  async function deactivateUser(user: ManagedUser) {
    if (!window.confirm(`Nonaktifkan akun ${user.fullName} (${user.email})?`)) {
      return;
    }

    setError('');
    setNotice('');
    try {
      const response = await apiFetch(`/users/${user.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      setNotice('Akun berhasil dinonaktifkan.');
      await loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Gagal menonaktifkan akun.');
    }
  }

  return (
    <div className="wrap">
      <header className="topbar">
        <div>
          <h2>Manajemen Akun</h2>
          <p>Buat akun, ubah peran atau kata sandi, dan nonaktifkan akses.</p>
        </div>
      </header>

      {error && <div className="students-import-message students-import-error" role="alert">{error}</div>}
      {notice && <div className="students-import-message students-import-success" role="status">{notice}</div>}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Buat akun baru</h3>
            <span className="sub">Kata sandi minimal 12 karakter.</span>
          </div>
        </div>
        <form className="students-manual-form" onSubmit={(event) => void createUser(event)}>
          <label className="field">
            Nama lengkap
            <input
              required
              maxLength={150}
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
            />
          </label>
          <label className="field">
            Email
            <input
              required
              type="email"
              maxLength={254}
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </label>
          <label className="field">
            Kata sandi awal
            <input
              required
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </label>
          <label className="field">
            Tingkat akses
            <select
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value as UserRole })}
            >
              <option value="TEACHER">Guru</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Menyimpan…' : 'Buat akun'}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head"><h3>Akun terdaftar</h3></div>
        {loading ? (
          <div className="empty" role="status">Memuat akun…</div>
        ) : users.length === 0 ? (
          <div className="empty">Belum ada akun.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.fullName}</td>
                    <td>{user.email}</td>
                    <td>{user.role === 'ADMIN' ? 'Admin' : 'Guru'}</td>
                    <td>{user.isActive ? 'Aktif' : 'Nonaktif'}</td>
                    <td>
                      {user.isActive && (
                        <div className="database-student-actions">
                          <button
                            className="btn btn-ghost"
                            type="button"
                            onClick={() => startEditing(user)}
                          >
                            Edit
                          </button>
                          <button
                            className="btn btn-ghost"
                            type="button"
                            onClick={() => void deactivateUser(user)}
                          >
                            Nonaktifkan
                          </button>
                        </div>
                      )}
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
            aria-labelledby="edit-account-title"
          >
            <h3 id="edit-account-title">Edit Akun</h3>
            <form className="database-edit-form" onSubmit={(event) => void saveUser(event)}>
              <label className="field">
                Nama lengkap
                <input
                  required
                  maxLength={150}
                  value={editForm.fullName}
                  onChange={(event) => setEditForm({ ...editForm, fullName: event.target.value })}
                />
              </label>
              <label className="field">
                Email
                <input
                  required
                  type="email"
                  maxLength={254}
                  value={editForm.email}
                  onChange={(event) => setEditForm({ ...editForm, email: event.target.value })}
                />
              </label>
              <label className="field">
                Kata sandi baru (opsional)
                <input
                  type="password"
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  value={editForm.password}
                  onChange={(event) => setEditForm({ ...editForm, password: event.target.value })}
                />
              </label>
              <label className="field">
                Tingkat akses
                <select
                  value={editForm.role}
                  onChange={(event) => setEditForm({ ...editForm, role: event.target.value as UserRole })}
                >
                  <option value="TEACHER">Guru</option>
                  <option value="ADMIN">Admin</option>
                </select>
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

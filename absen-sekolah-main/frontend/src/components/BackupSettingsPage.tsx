import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '../services/api';
import './BackupSettingsPage.css';

type BackupFrequency = 'DAILY' | 'WEEKLY';
type BackupStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';

interface BackupRun {
  id: number;
  status: BackupStatus;
  startedAt: string;
  completedAt: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  error: string | null;
}

interface BackupSettings {
  enabled: boolean;
  frequency: BackupFrequency;
  dayOfWeek: number;
  hour: number;
  minute: number;
  retentionDays: number;
}

interface BackupResponse {
  settings: BackupSettings;
  backupConfigured: boolean;
  timeZone: string;
  runs: BackupRun[];
}

const WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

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

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
  }).format(new Date(value));
}

function formatSize(bytes: number | null) {
  if (bytes === null) return '—';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function BackupSettingsPage() {
  const [settings, setSettings] = useState<BackupSettings | null>(null);
  const [runs, setRuns] = useState<BackupRun[]>([]);
  const [timeZone, setTimeZone] = useState('Asia/Makassar');
  const [backupConfigured, setBackupConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSettings = useCallback(async () => {
    setError('');
    const response = await apiFetch('/backups/settings');
    if (!response.ok) throw new Error(await responseError(response));

    const data = (await response.json()) as BackupResponse;
    setSettings(data.settings);
    setRuns(data.runs);
    setBackupConfigured(data.backupConfigured);
    setTimeZone(data.timeZone);
  }, []);

  useEffect(() => {
    loadSettings()
      .catch((caught: unknown) => {
        setError(
          caught instanceof Error ? caught.message : 'Gagal memuat pengaturan backup.',
        );
      })
      .finally(() => setLoading(false));
  }, [loadSettings]);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await apiFetch('/backups/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!response.ok) throw new Error(await responseError(response));

      setNotice('Pengaturan backup berhasil disimpan.');
      await loadSettings();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Gagal menyimpan pengaturan backup.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function runBackupNow() {
    setRunning(true);
    setError('');
    setNotice('');

    try {
      const response = await apiFetch('/backups/run', { method: 'POST' });
      if (!response.ok) throw new Error(await responseError(response));

      setNotice('Backup database berhasil dibuat dan dikirim ke Google Drive.');
      await loadSettings();
    } catch (caught) {
      const backupError =
        caught instanceof Error ? caught.message : 'Backup gagal dijalankan.';
      try {
        await loadSettings();
      } catch {
        setError(`${backupError} Riwayat backup juga gagal diperbarui.`);
        return;
      }
      setError(backupError);
    } finally {
      setRunning(false);
    }
  }

  function updateSettings<K extends keyof BackupSettings>(
    key: K,
    value: BackupSettings[K],
  ) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
  }

  if (loading) {
    return (
      <div className="panel" role="status">
        Memuat pengaturan backup…
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="backup-settings">
        {error && <div className="settings-message settings-error" role="alert">{error}</div>}
      </div>
    );
  }

  return (
    <div className="wrap backup-settings">
      <header className="topbar">
        <div>
          <h2>Backup Otomatis</h2>
          <p>Cadangkan database absensi terenkripsi ke Google Drive.</p>
        </div>
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => void runBackupNow()}
          disabled={!backupConfigured || running}
        >
          {running ? 'Membuat backup…' : 'Backup sekarang'}
        </button>
      </header>

      {error && <div className="settings-message settings-error" role="alert">{error}</div>}
      {notice && <div className="settings-message settings-success" role="status">{notice}</div>}

      <section className="panel backup-drive-status">
        <div className={`backup-status-dot ${backupConfigured ? 'is-ready' : ''}`} aria-hidden="true" />
        <div>
          <h3>{backupConfigured ? 'Google Drive siap' : 'Konfigurasi backup belum lengkap'}</h3>
          <p>
            {backupConfigured
              ? 'Backup dienkripsi sebelum diunggah. Kunci enkripsi hanya disimpan di server.'
              : 'Atur OAuth Google Drive, BACKUP_ENCRYPTION_KEY, dan DATABASE_URL pada environment backend terlebih dahulu.'}
          </p>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Jadwal backup</h3>
            <span className="sub">
              Waktu mengikuti {timeZone} (WITA). Server backend harus aktif pada jadwal tersebut.
            </span>
          </div>
        </div>

        <form className="backup-form" onSubmit={(event) => void saveSettings(event)}>
          <label className="backup-toggle">
            <input
              type="checkbox"
              checked={settings.enabled}
              disabled={!backupConfigured}
              onChange={(event) => updateSettings('enabled', event.target.checked)}
            />
            <span>
              <strong>Aktifkan backup otomatis</strong>
              <small>Backup dijalankan oleh backend sesuai jadwal.</small>
            </span>
          </label>

          <label className="field">
            Frekuensi
            <select
              value={settings.frequency}
              onChange={(event) =>
                updateSettings('frequency', event.target.value as BackupFrequency)
              }
            >
              <option value="DAILY">Setiap hari</option>
              <option value="WEEKLY">Setiap minggu</option>
            </select>
          </label>

          {settings.frequency === 'WEEKLY' && (
            <label className="field">
              Hari
              <select
                value={settings.dayOfWeek}
                onChange={(event) => updateSettings('dayOfWeek', Number(event.target.value))}
              >
                {WEEKDAYS.map((day, index) => (
                  <option key={day} value={index}>{day}</option>
                ))}
              </select>
            </label>
          )}

          <label className="field">
            Waktu backup
            <input
              type="time"
              required
              value={`${String(settings.hour).padStart(2, '0')}:${String(settings.minute).padStart(2, '0')}`}
              onChange={(event) => {
                const [hour, minute] = event.target.value.split(':').map(Number);
                if (Number.isInteger(hour) && Number.isInteger(minute)) {
                  setSettings((current) =>
                    current ? { ...current, hour, minute } : current,
                  );
                }
              }}
            />
          </label>

          <label className="field">
            Simpan backup selama (hari)
            <input
              type="number"
              min={1}
              max={3650}
              required
              value={settings.retentionDays}
              onChange={(event) => updateSettings('retentionDays', Number(event.target.value))}
            />
          </label>

          <div className="backup-form-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Menyimpan…' : 'Simpan pengaturan'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h3>Riwayat backup</h3>
            <span className="sub">10 aktivitas terakhir, termasuk status dan ukuran file.</span>
          </div>
        </div>
        {runs.length === 0 ? (
          <div className="empty">Belum ada backup. Gunakan “Backup sekarang” untuk menguji konfigurasi.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Status</th>
                  <th>File</th>
                  <th>Ukuran</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>{formatDate(run.startedAt)}</td>
                    <td>
                      <span className={`backup-run-status ${run.status.toLowerCase()}`}>
                        {run.status === 'SUCCESS'
                          ? 'Berhasil'
                          : run.status === 'FAILED'
                            ? 'Gagal'
                            : 'Berjalan'}
                      </span>
                      {run.error && <small className="backup-run-error">{run.error}</small>}
                    </td>
                    <td>{run.fileName ?? '—'}</td>
                    <td>{formatSize(run.sizeBytes)}</td>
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

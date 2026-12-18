import { useEffect, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import AttendanceTable from './components/AttendanceTable';
import Clock from './components/Clock';
import DailyRecap from './components/DailyRecap';
import Modals from './components/Modals';
import StudentsImport from './components/StudentsImport';
import {
  createMorningAttendance,
  getMorningAttendance,
} from './services/attendance';
import { getActiveStudentCount } from './services/students';
import type { AttendanceRecord, StatusType } from './types';
import './style.css';
import DatabaseSiswa from './components/DatabaseSiswa';
import SettingsPage from './components/SettingsPage';
import DailyClassRecap from './components/DailyClassRecap';
import RekapMingguan from './components/RekapMingguan';
import RekapBulanan from './components/RekapBulanan';
import WeeklyClassRecap from './components/WeeklyClassRecap';
import MonthlyClassRecap from './components/MonthlyClassRecap';
import WeeklyStudentRecap from './components/WeeklyStudentRecap';
import MonthlyStudentRecap from './components/MonthlyStudentRecap';
import AccountManagement from './components/AccountManagement';
import LoginPage from './components/LoginPage';
import {
  getCurrentUser,
  login,
  logout,
} from './services/auth';
import type { AuthUser } from './services/auth';
import { getAuthToken } from './services/api';
import InstallPrompt from './components/InstallPrompt';
import BackupSettingsPage from './components/BackupSettingsPage';

const STATUS_ITEMS: Array<{
  label: StatusType;
  className: string;
}> = [
  { label: 'Hadir', className: 'seg-ok' },
  { label: 'Sakit', className: 'seg-warn' },
  { label: 'Izin', className: 'seg-info' },
  { label: 'Alpa', className: 'seg-bad' },
];

function percent(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
}

interface DashboardProps {
  records: AttendanceRecord[];
  studentCount: number | null;
  user: AuthUser | null;
  loading: boolean;
  error: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogin: () => void;
  onLogout: () => void;
  onOpenModal: (type: 'scan' | 'camera' | 'manual') => void;
}

function Dashboard({
  records,
  studentCount,
  user,
  loading,
  error,
  theme,
  onToggleTheme,
  onLogin,
  onLogout,
  onOpenModal,
}: DashboardProps) {
  const [filter, setFilter] = useState('Semua');
  const [query, setQuery] = useState('');

  const totals: Record<StatusType, number> = {
    Hadir: 0,
    Sakit: 0,
    Izin: 0,
    Alpa: 0,
  };

  records.forEach((record) => {
    totals[record.status] += 1;
  });

  totals.Alpa = Math.max(
    0,
    (studentCount ?? 0) - totals.Hadir - totals.Sakit - totals.Izin,
  );
  const totalStudents = studentCount ?? 0;

  const latestArrival = records.find((record) => record.status === 'Hadir');

  const dateShort = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="wrap">
      <header className="topbar">
        <div>
          <h2>Dashboard</h2>
          <p>Pantau kehadiran siswa secara langsung.</p>
        </div>

        <div className="top-actions">
          <span className="chip-demo">Data database</span>
          <button
            className="icon-btn"
            type="button"
            aria-label="Ganti tema terang atau gelap"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <div className="user">
            <span className="avatar" aria-hidden="true">
              {user?.fullName.charAt(0).toUpperCase() ?? 'T'}
            </span>
            {user?.fullName ?? 'Tamu'}
          </div>
          {user ? (
            <button className="btn btn-ghost" type="button" onClick={onLogout}>
              Keluar
            </button>
          ) : (
            <button className="btn btn-primary" type="button" onClick={onLogin}>
              Login
            </button>
          )}
        </div>
      </header>

      {loading && (
        <div className="panel" role="status">
          Memuat absensi dari server…
        </div>
      )}

      {error && (
        <div className="panel" role="alert">
          <strong>Gagal memuat data dashboard.</strong> {error}
          <p>Pastikan backend NestJS dan database aktif.</p>
        </div>
      )}

      <section className="hero" aria-label="Ringkasan absensi hari ini">
        <div className="panel">
          <div className="panel-head">
            <h3>Absensi Siswa Hari Ini</h3>
            <span className="sub">
              {studentCount === null ? 'Memuat jumlah siswa…' : `${studentCount} siswa terdaftar`}
            </span>
          </div>

          <div className="actions">
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => onOpenModal('scan')}
              disabled={!user}
            >
              Scan ID Siswa (USB)
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => onOpenModal('camera')}
              disabled={!user}
            >
              Scan QR Kamera
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => onOpenModal('manual')}
              disabled={!user}
            >
              Absen Manual
            </button>
          </div>

          <div
            className="comp"
            role="img"
            aria-label={`Hadir ${totals.Hadir}, sakit ${totals.Sakit}, izin ${totals.Izin}, alpa ${totals.Alpa}`}
          >
            {STATUS_ITEMS.map((item) => (
              <span
                key={item.label}
                className={item.className}
                style={{
                  width: `${percent(totals[item.label], totalStudents)}%`,
                }}
              />
            ))}
          </div>

          <div className="legend">
            {STATUS_ITEMS.map((item) => (
              <span key={item.label}>
                <i className={item.className} />
                {item.label} <b>{totals[item.label]}</b> (
                {String(percent(totals[item.label], totalStudents)).replace(
                  '.',
                  ',',
                )}
                %)
              </span>
            ))}
          </div>

          <div className="last">
            {latestArrival ? (
              <>
                Terakhir masuk: <strong>{latestArrival.name}</strong> (
                {latestArrival.kelas}) pukul{' '}
                <strong>{latestArrival.time ?? '—'}</strong>
              </>
            ) : (
              'Belum ada siswa yang tercatat hadir hari ini.'
            )}
          </div>
        </div>

        <Clock />
      </section>

      <section className="stats" aria-label="Jumlah kehadiran">
        {STATUS_ITEMS.map((item) => (
          <article className="stat" key={item.label}>
            <div className="lab">
              <i className={item.className} />
              {item.label}
            </div>

            <div className="num">
              <span>{totals[item.label]}</span>
              {item.label === 'Hadir' && (
                <small>/ {studentCount ?? '—'}</small>
              )}
            </div>

            <div className="meta">
              {item.label === 'Hadir'
                ? 'Jumlah siswa hadir / total'
                : `Jumlah siswa ${item.label.toLowerCase()}`}
            </div>

            <div className="meter">
              <span
                className={item.className}
                style={{
                  width: `${percent(totals[item.label], totalStudents)}%`,
                }}
              />
            </div>
          </article>
        ))}
      </section>

      <section className="panel log-panel">
        <div className="panel-head">
          <h3>Riwayat Absensi Hari Ini</h3>

          <div className="tools">
            <div className="filters" role="group" aria-label="Filter status">
              {['Semua', 'Hadir', 'Sakit', 'Izin', 'Alpa'].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {value}
                </button>
              ))}
            </div>

            <label className="search">
              <input
                type="search"
                placeholder="Cari nama atau NISN"
                aria-label="Cari nama atau NISN"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
        </div>

        <AttendanceTable
          records={records}
          filter={filter}
          query={query}
          dateShort={dateShort}
        />
      </section>
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [studentCount, setStudentCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [modalType, setModalType] = useState<
    'scan' | 'camera' | 'manual' | null
  >(null);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('eabsensi-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Abaikan jika localStorage tidak tersedia.
    }
    return 'light';
  });

  useEffect(() => {
    let active = true;
    const token = getAuthToken();

    if (!token) {
      setAuthReady(true);
      return () => {
        active = false;
      };
    }

    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        logout();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;

    try {
      localStorage.setItem('eabsensi-theme', theme);
    } catch {
      // Tema tetap dapat digunakan tanpa localStorage.
    }
  }, [theme]);

  useEffect(() => {
    let active = true;

    Promise.all([getMorningAttendance(), getActiveStudentCount()])
      .then(([data, count]) => {
        if (active) {
          setRecords(data);
          setStudentCount(count);
          setLoadError('');
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'Tidak dapat menghubungi API.',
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

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function submitAttendance(nisn: string, status: StatusType) {
    const newRecord = await createMorningAttendance(nisn, status);

    setRecords((current) => [
      newRecord,
      ...current.filter((record) => record.nisn !== newRecord.nisn),
    ]);

    setToast(`${newRecord.name} tercatat ${status.toLowerCase()}.`);
  }

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }

  async function handleLogin(email: string, password: string) {
    const authenticatedUser = await login(email, password);
    setUser(authenticatedUser);

    const state = location.state as { from?: string } | null;
    const destination =
      state?.from && state.from !== '/login' ? state.from : '/';
    navigate(destination, { replace: true });
  }

  function handleLogout() {
    logout();
    setUser(null);
    setModalType(null);
    navigate('/', { replace: true });
  }

  function continueAsGuest() {
    navigate('/', { replace: true });
  }

  function navigateFromMenu(path: string) {
    setMobileMenuOpen(false);
    navigate(path);
  }

  const adminOnlyPaths = [
    '/impor-siswa',
    '/database-siswa',
    '/pengaturan',
    '/manajemen-akun',
    '/backup',
  ];
  const requiresLogin = location.pathname !== '/' && location.pathname !== '/login';
  const deniedForGuest = !user && requiresLogin;
  const deniedForTeacher =
    user?.role === 'TEACHER' && adminOnlyPaths.includes(location.pathname);

  return (
    <div className="app">
      <aside className="side" data-menu-open={mobileMenuOpen}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            ✓
          </div>
          <div>
            <h1>E-Absensi</h1>
            <small>SMAN 2 Luwu Timur</small>
          </div>
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span>
        </button>

        <nav className="nav" id="main-navigation" aria-label="Menu utama">
          <button
            type="button"
            aria-current={location.pathname === '/' ? 'page' : undefined}
            onClick={() => navigateFromMenu('/')}
          >
            <span aria-hidden="true">▦</span>
            Dashboard
          </button>

          <button
            type="button"
            aria-current={location.pathname.startsWith('/rekap-harian') ? 'page' : undefined}
            onClick={() => navigateFromMenu('/rekap-harian')}
            hidden={!user}
          >
            <span aria-hidden="true">▤</span>
            Rekap Absensi Harian
          </button>

          <button
            type="button"
            aria-current={location.pathname.startsWith('/rekap-mingguan') ? 'page' : undefined}
            onClick={() => navigateFromMenu('/rekap-mingguan')}
            hidden={!user}
          >
            <span aria-hidden="true">▤</span>
            Rekap Absensi Mingguan
          </button>

          <button
            type="button"
            aria-current={location.pathname.startsWith('/rekap-bulanan') ? 'page' : undefined}
            onClick={() => navigateFromMenu('/rekap-bulanan')}
            hidden={!user}
          >
            <span aria-hidden="true">▤</span>
            Rekap Absensi Bulanan
          </button>

          <button
            type="button"
            aria-current={location.pathname === '/impor-siswa' ? 'page' : undefined}
            onClick={() => navigateFromMenu('/impor-siswa')}
            hidden={user?.role !== 'ADMIN'}
          >
            <span aria-hidden="true">⇧</span>
            Impor Data Siswa
          </button>
          <button
         type="button"
         aria-current={location.pathname === '/database-siswa' ? 'page' : undefined}
         onClick={() => navigateFromMenu('/database-siswa')}
         hidden={user?.role !== 'ADMIN'}
        >
        <span aria-hidden="true">▤</span>
         Database Siswa
        </button>
        <button
          type="button"
         aria-current={location.pathname === '/pengaturan' ? 'page' : undefined}
         onClick={() => navigateFromMenu('/pengaturan')}
         hidden={user?.role !== 'ADMIN'}
        >
         <span aria-hidden="true">⚙</span>
         Pengaturan Kalender
        </button>
        <button
          type="button"
          aria-current={location.pathname === '/manajemen-akun' ? 'page' : undefined}
          onClick={() => navigateFromMenu('/manajemen-akun')}
          hidden={user?.role !== 'ADMIN'}
        >
          <span aria-hidden="true">♙</span>
          Manajemen Akun
        </button>
        <button
          type="button"
          aria-current={location.pathname === '/backup' ? 'page' : undefined}
          onClick={() => navigateFromMenu('/backup')}
          hidden={user?.role !== 'ADMIN'}
        >
          <span aria-hidden="true">▣</span>
          Backup Otomatis
        </button>
        </nav>

        <div className="side-foot">
          {user ? (
            <button type="button" onClick={() => {
              setMobileMenuOpen(false);
              handleLogout();
            }}>
              <span aria-hidden="true">↪</span>
              Keluar ({user.role === 'ADMIN' ? 'admin' : 'guru'})
            </button>
          ) : (
            <button type="button" onClick={() => navigateFromMenu('/login')}>
              <span aria-hidden="true">↪</span>
              Login guru/admin
            </button>
          )}
        </div>
      </aside>

      <main className="main">
        {!authReady ? (
          <div className="panel" role="status">Memeriksa sesi login…</div>
        ) : location.pathname === '/login' ? (
          user ? (
            <Navigate to="/" replace />
          ) : (
            <LoginPage
              onLogin={handleLogin}
              onContinueAsGuest={continueAsGuest}
            />
          )
        ) : deniedForGuest ? (
          <Navigate
            to="/login"
            replace
            state={{ from: location.pathname }}
          />
        ) : deniedForTeacher ? (
          <Navigate to="/" replace />
        ) : (
        <Routes>
          
          <Route
            path="/"
            element={
              <Dashboard
                records={records}
                studentCount={studentCount}
                user={user}
                loading={loading}
                error={loadError}
                theme={theme}
                onToggleTheme={toggleTheme}
                onLogin={() => navigate('/login')}
                onLogout={handleLogout}
                onOpenModal={setModalType}
              />
            }
          />

          <Route
            path="/rekap-harian"
            element={<DailyRecap theme={theme} onToggleTheme={toggleTheme} />}
          />

          <Route path="/impor-siswa" element={<StudentsImport />} />
          <Route path="/database-siswa" element={<DatabaseSiswa />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
          <Route path="/manajemen-akun" element={<AccountManagement />} />
          <Route path="/backup" element={<BackupSettingsPage />} />
          <Route
            path="/rekap-harian/kelas"
            element={<DailyClassRecap />}
          />
          <Route
            path="/rekap-mingguan"
            element={
              <RekapMingguan
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            }
          />
          <Route
            path="/rekap-mingguan/kelas"
            element={<WeeklyClassRecap />}
          />
          <Route
            path="/rekap-mingguan/siswa"
            element={<WeeklyStudentRecap theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/rekap-bulanan"
            element={<RekapBulanan theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route
            path="/rekap-bulanan/kelas"
            element={<MonthlyClassRecap />}
          />
          <Route
            path="/rekap-bulanan/siswa"
            element={<MonthlyStudentRecap theme={theme} onToggleTheme={toggleTheme} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        )}
      </main>

      {user && (
        <Modals
          type={modalType}
          onClose={() => setModalType(null)}
          onSubmit={submitAttendance}
        />
      )}

      {toast && (
        <div className="toast" aria-live="polite">
          <div>{toast}</div>
        </div>
      )}
      <InstallPrompt />
    </div>
  );
}
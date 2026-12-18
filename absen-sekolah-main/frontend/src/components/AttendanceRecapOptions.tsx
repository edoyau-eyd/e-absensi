import { useNavigate } from 'react-router-dom';
import './DailyRecap.css';

interface Props {
  period?: 'week' | 'month';
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function AttendanceRecapOptions({
  period = 'week',
  theme,
  onToggleTheme,
}: Props) {
  const navigate = useNavigate();
  const isMonthly = period === 'month';
  const title = isMonthly ? 'Rekap Bulanan' : 'Rekap Mingguan';
  const basePath = isMonthly ? '/rekap-bulanan' : '/rekap-mingguan';

  return (
    <div className="wrap daily-recap">
      <header className="topbar">
        <div>
          <h2>{title} Siswa</h2>
          <p>Pilih jenis rekap kehadiran {isMonthly ? 'bulanan' : 'mingguan'}.</p>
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

          <div className="user">
            <span className="avatar" aria-hidden="true">A</span>
            Admin
          </div>
        </div>
      </header>

      <section className="panel" aria-label={`Pilihan rekap ${isMonthly ? 'bulanan' : 'mingguan'}`}>
        <div className="panel-head">
          <h3>{title} Siswa</h3>
          <span className="sub">Pilih salah satu</span>
        </div>

        <div className="daily-choices">
          <button
            className="daily-choice"
            type="button"
            onClick={() => navigate(`${basePath}/siswa`)}
          >
            <span className="daily-choice-icon" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
            </span>

            <span className="daily-choice-text">
              <strong>{title}</strong>
              <span>Per Siswa</span>
            </span>

            <svg
              className="daily-choice-arrow"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>

          <button
            className="daily-choice daily-choice-class"
            type="button"
            onClick={() => navigate(`${basePath}/kelas`)}
          >
            <span className="daily-choice-icon" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="9" cy="8" r="3.5" />
                <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
                <circle cx="17.5" cy="9" r="2.5" />
                <path d="M17 14.5a5 5 0 0 1 4.5 5.5" />
              </svg>
            </span>

            <span className="daily-choice-text">
              <strong>{title}</strong>
              <span>Per Kelas</span>
            </span>

            <svg
              className="daily-choice-arrow"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </section>

    </div>
  );
}
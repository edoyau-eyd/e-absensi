import { useEffect, useRef, useState } from "react";
import "./weekly-recap.css";

type Theme = "light" | "dark";

interface WeeklyRecapProps {
  /** Dipanggil saat menu sidebar atau kartu pilihan diklik. Jika tidak diisi, muncul notifikasi contoh. */
  onNavigate?: (page: string) => void;
}

const THEME_KEY = "eabsensi-theme";

function readSavedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

const svgBase = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
};

const NAV_ITEMS: { label: string; icon: JSX.Element }[] = [
  {
    label: "Dashboard",
    icon: (
      <svg width="18" height="18" {...svgBase}>
        <rect x="3" y="3" width="7.5" height="9" rx="2" />
        <rect x="13.5" y="3" width="7.5" height="5.5" rx="2" />
        <rect x="13.5" y="12" width="7.5" height="9" rx="2" />
        <rect x="3" y="15.5" width="7.5" height="5.5" rx="2" />
      </svg>
    ),
  },
  {
    label: "Rekap Absensi Harian",
    icon: (
      <svg width="18" height="18" {...svgBase}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
  {
    label: "Rekap Absensi Mingguan",
    icon: (
      <svg width="18" height="18" {...svgBase}>
        <rect x="3" y="4.5" width="18" height="16" rx="3" />
        <path d="M3 10h18M8 2.5v4M16 2.5v4" />
      </svg>
    ),
  },
  {
    label: "Rekap Absensi Bulanan",
    icon: (
      <svg width="18" height="18" {...svgBase}>
        <rect x="3" y="4.5" width="18" height="16" rx="3" />
        <path d="M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
      </svg>
    ),
  },
];

const ACTIVE = "Rekap Absensi Mingguan";

export default function WeeklyRecap({ onNavigate }: WeeklyRecapProps) {
  const [theme, setTheme] = useState<Theme | null>(readSavedTheme);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const isDark = theme ? theme === "dark" : systemDark;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme) root.setAttribute("data-theme", theme);
    else root.removeAttribute("data-theme");
  }, [theme]);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  function showToast(text: string) {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }

  function go(page: string) {
    if (onNavigate) onNavigate(page);
    else showToast(`Halaman ${page} belum tersedia pada tampilan contoh ini.`);
  }

  function toggleTheme() {
    const next: Theme = isDark ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* abaikan jika penyimpanan diblokir */
    }
  }

  return (
    <>
      <div className="app">
        <aside className="side">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" {...svgBase} strokeWidth={2.2}>
                <path d="M4 12.5 9.5 18 20 6.5" />
              </svg>
            </div>
            <div>
              <h1>E-Absensi</h1>
              <small>SMAN 2 Luwu Timur</small>
            </div>
          </div>

          <nav className="nav" aria-label="Menu utama">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                title={item.label}
                aria-current={item.label === ACTIVE ? "page" : undefined}
                onClick={() => item.label !== ACTIVE && go(item.label)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>

          <div className="side-foot">
            <button type="button" title="Logout" onClick={() => go("Logout")}>
              <svg width="18" height="18" {...svgBase}>
                <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3M16 17l5-5-5-5M21 12H9" />
              </svg>
              Logout (admin)
            </button>
          </div>
        </aside>

        <main className="main">
          <div className="wrap">
            <header className="topbar">
              <div>
                <h2>Rekap Mingguan Siswa</h2>
                <p>Pilih jenis rekap kehadiran mingguan.</p>
              </div>
              <div className="top-actions">
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Ganti tema terang atau gelap"
                  onClick={toggleTheme}
                >
                  {isDark ? (
                    <svg width="18" height="18" {...svgBase}>
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" {...svgBase}>
                      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                    </svg>
                  )}
                </button>
                <div className="user">
                  <span className="avatar" aria-hidden="true">A</span>
                  Admin
                </div>
              </div>
            </header>

            <section className="panel" aria-label="Pilihan rekap mingguan">
              <div className="panel-head">
                <h3>Rekap Mingguan Siswa</h3>
                <span className="sub">Pilih salah satu</span>
              </div>
              <div className="choices">
                {/* Ganti onClick dengan navigasi router yang sebenarnya, mis. navigate("/rekap-mingguan/siswa") */}
                <button
                  type="button"
                  className="choice siswa"
                  onClick={() => go("Rekap Mingguan Per Siswa")}
                >
                  <span className="ico" aria-hidden="true">
                    <svg width="26" height="26" {...svgBase}>
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 21a8 8 0 0 1 16 0" />
                    </svg>
                  </span>
                  <span className="txt">
                    <b>Rekap Mingguan</b>
                    <span className="d">Per Siswa</span>
                  </span>
                  <svg className="go" width="20" height="20" {...svgBase} aria-hidden="true">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </button>

                <button
                  type="button"
                  className="choice kelas"
                  onClick={() => go("Rekap Mingguan Per Kelas")}
                >
                  <span className="ico" aria-hidden="true">
                    <svg width="26" height="26" {...svgBase}>
                      <circle cx="9" cy="8" r="3.5" />
                      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
                      <circle cx="17.5" cy="9" r="2.5" />
                      <path d="M17 14.5a5 5 0 0 1 4.5 5.5" />
                    </svg>
                  </span>
                  <span className="txt">
                    <b>Rekap Mingguan</b>
                    <span className="d">Per Kelas</span>
                  </span>
                  <svg className="go" width="20" height="20" {...svgBase} aria-hidden="true">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>

      <div className="toast" aria-live="polite">
        {toast && <div>{toast}</div>}
      </div>
    </>
  );
}

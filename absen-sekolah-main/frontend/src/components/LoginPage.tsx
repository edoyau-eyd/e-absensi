import { useState } from 'react';
import type { FormEvent } from 'react';
import './LoginPage.css';

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  onContinueAsGuest: () => void;
}

export default function LoginPage({ onLogin, onContinueAsGuest }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await onLogin(email.trim(), password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Login gagal.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <section className="panel login-panel">
        <div className="brand-mark" aria-hidden="true">✓</div>
        <h2>Masuk E-Absensi</h2>
        <p>Login sebagai guru atau admin untuk membuka fitur lainnya.</p>

        {error && <div className="login-error" role="alert">{error}</div>}

        <form className="login-form" onSubmit={(event) => void submit(event)}>
          <label className="field">
            Email
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="field">
            Kata sandi
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? 'Memeriksa akun…' : 'Login'}
          </button>
        </form>

        <button
          className="login-guest"
          type="button"
          onClick={onContinueAsGuest}
        >
          Lanjut sebagai tamu — hanya dashboard
        </button>
      </section>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { StatusType } from '../types';

interface Props {
  type: 'scan' | 'manual' | null;
  onClose: () => void;
  onSubmit: (nisn: string, status: StatusType) => Promise<void>;
}

export default function Modals({ type, onClose, onSubmit }: Props) {
  const [nisn, setNisn] = useState('');
  const [status, setStatus] = useState<StatusType>('Hadir');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'err' | 'good' | ''>('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    setNisn('');
    setStatus('Hadir');
    setMessage('');
    setMessageType('');
    setSaving(false);
    submitting.current = false;
  }, [type]);

  useEffect(() => {
    if (!type) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submitting.current) onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [type, onClose]);

  if (!type) return null;

  async function saveAttendance(value: string, selectedStatus: StatusType) {
    const cleanNisn = value.trim();

    if (submitting.current) return;

    if (!/^\d{10}$/.test(cleanNisn)) {
      setMessage('NISN harus terdiri dari 10 angka.');
      setMessageType('err');
      return;
    }

    submitting.current = true;
    setSaving(true);
    setMessage('');
    setMessageType('');

    try {
      await onSubmit(cleanNisn, selectedStatus);

      if (type === 'scan') {
        setMessage('Absensi berhasil disimpan.');
        setMessageType('good');
        setNisn('');
      } else {
        onClose();
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Gagal menyimpan absensi.',
      );
      setMessageType('err');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveAttendance(nisn, type === 'scan' ? 'Hadir' : status);
  }

  function handleNisnChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value.replace(/\D/g, '').slice(0, 10);

    setNisn(value);
    setMessage('');
    setMessageType('');

    if (type === 'scan' && value.length === 10) {
      void saveAttendance(value, 'Hadir');
    }
  }

  return (
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <form
        className="modal"
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="attendance-modal-title"
        autoComplete="off"
      >
        <h3 id="attendance-modal-title">
          {type === 'scan' ? 'Scan ID Siswa' : 'Absen Manual'}
        </h3>

        <p>
          {type === 'scan'
            ? 'Fokuskan kolom NISN, lalu scan QR. QR harus berisi NISN 10 angka.'
            : 'Masukkan NISN siswa dan pilih status kehadirannya.'}
        </p>

        <label className="field">
          NISN
          <input
            className="mono"
            value={nisn}
            onChange={handleNisnChange}
            inputMode="numeric"
            maxLength={10}
            autoFocus
            required
            placeholder="Contoh: 0081123401"
          />
        </label>

        {type === 'manual' && (
          <label className="field">
            Status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusType)}
            >
              <option value="Hadir">Hadir</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpa">Alpa</option>
            </select>
          </label>
        )}

        <div className={`msg ${messageType}`} aria-live="polite">
          {saving ? 'Menyimpan absensi…' : message}
        </div>

        <div className="modal-actions">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={onClose}
            disabled={saving}
          >
            Tutup
          </button>

          {type === 'manual' && (
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Menyimpan…' : 'Simpan Absensi'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
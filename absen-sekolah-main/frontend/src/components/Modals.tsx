import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { StatusType } from '../types';

interface QrDetector {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
}

interface QrDetectorConstructor {
  new (options?: { formats: string[] }): QrDetector;
}

interface Props {
  type: 'scan' | 'camera' | 'manual' | null;
  onClose: () => void;
  onSubmit: (nisn: string, status: StatusType) => Promise<void>;
}

export default function Modals({ type, onClose, onSubmit }: Props) {
  const [nisn, setNisn] = useState('');
  const [status, setStatus] = useState<StatusType>('Hadir');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'err' | 'good' | ''>('');
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const submitting = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const saveAttendanceRef = useRef<
    (value: string, selectedStatus: StatusType) => Promise<void>
  >(async () => {});

  useEffect(() => {
    setNisn('');
    setStatus('Hadir');
    setMessage('');
    setMessageType('');
    setSaving(false);
    setCameraOpen(type === 'camera');
    setCameraError('');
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

  useEffect(() => {
    if (!cameraOpen || (type !== 'scan' && type !== 'camera')) return;

    let active = true;
    let stream: MediaStream | undefined;
    let scanTimer = 0;
    let lastInvalidValue = '';
    const videoElement = videoRef.current;

    async function startCamera() {
      if (!window.isSecureContext) {
        setCameraError('Pemindaian kamera memerlukan koneksi HTTPS.');
        return;
      }

      const Detector = (
        window as Window & { BarcodeDetector?: QrDetectorConstructor }
      ).BarcodeDetector;
      if (!Detector) {
        setCameraError(
          'Browser ini belum mendukung pemindaian QR kamera. Perbarui browser atau gunakan scanner barcode.',
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        if (!videoElement) throw new Error('Tampilan kamera tidak tersedia.');
        videoElement.srcObject = stream;
        await videoElement.play();

        const detector = new Detector({ formats: ['qr_code'] });
        setCameraError('');

        async function scanFrame(video: HTMLVideoElement) {
          if (!active) return;

          if (
            video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
            video.videoWidth === 0
          ) {
            scanTimer = window.setTimeout(() => void scanFrame(video), 180);
            return;
          }

          try {
            const results = await detector.detect(video);
            const value = results[0]?.rawValue.trim() ?? '';

            if (value && /^\d{10}$/.test(value)) {
              setNisn(value);
              setCameraOpen(false);
              void saveAttendanceRef.current(value, 'Hadir');
              return;
            }

            if (value && value !== lastInvalidValue) {
              lastInvalidValue = value;
              setMessage('QR harus berisi NISN tepat 10 angka.');
              setMessageType('err');
            } else if (!value) {
              lastInvalidValue = '';
            }
          } catch {
            if (active) {
              setCameraError('Gagal membaca QR. Pastikan kamera mengarah jelas ke kode.');
              stream?.getTracks().forEach((track) => track.stop());
            }
            return;
          }

          scanTimer = window.setTimeout(() => void scanFrame(video), 180);
        }

        void scanFrame(videoElement);
      } catch (error) {
        if (active) {
          stream?.getTracks().forEach((track) => track.stop());
          setCameraError(
            error instanceof Error
              ? `Kamera tidak dapat dibuka: ${error.message}`
              : 'Kamera tidak dapat dibuka.',
          );
        }
      }
    }

    void startCamera();

    return () => {
      active = false;
      window.clearTimeout(scanTimer);
      stream?.getTracks().forEach((track) => track.stop());
      if (videoElement) videoElement.srcObject = null;
    };
  }, [cameraOpen, type]);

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

  useEffect(() => {
    saveAttendanceRef.current = saveAttendance;
  });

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

  if (!type) return null;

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
          {type === 'scan'
            ? 'Scan ID Siswa'
            : type === 'camera'
              ? 'Scan QR Kamera'
              : 'Absen Manual'}
        </h3>

        <p>
          {type === 'scan'
            ? 'Scan barcode dengan scanner, atau buka kamera ponsel untuk membaca QR berisi NISN 10 angka.'
            : type === 'camera'
              ? 'Arahkan kamera belakang ke QR yang berisi NISN tepat 10 angka. Absensi akan tersimpan otomatis setelah QR terbaca.'
              : 'Masukkan NISN siswa dan pilih status kehadirannya.'}
        </p>

        {(type === 'scan' || type === 'camera') && (
          <div className="qr-scanner">
            {!cameraOpen ? (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  setCameraError('');
                  setCameraOpen(true);
                }}
                disabled={saving}
              >
                {cameraError ? 'Coba buka kamera lagi' : 'Buka kamera untuk scan QR'}
              </button>
            ) : (
              <>
                <video
                  ref={videoRef}
                  className="qr-camera"
                  autoPlay
                  muted
                  playsInline
                  aria-label="Pratinjau kamera untuk scan QR"
                />
                <div className="qr-camera-status" role="status">
                  {cameraError || 'Arahkan kamera belakang ke QR NISN siswa.'}
                </div>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setCameraOpen(false)}
                >
                  Tutup kamera
                </button>
              </>
            )}
          </div>
        )}

        {type !== 'camera' && (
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
        )}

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
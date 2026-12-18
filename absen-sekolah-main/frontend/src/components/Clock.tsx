import { useEffect, useState } from 'react';

export default function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const day = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
  }).format(now);

  const date = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  return (
    <div className="clock" aria-label="Jam dan tanggal">
      <div>
        <div className="day">{day}</div>
        <div className="date">{date}</div>
      </div>

      <div className="time">{time}</div>

      <div className="clock-status">
        <span className="pulse" />
        Pemindai siap digunakan
      </div>
    </div>
  );
}
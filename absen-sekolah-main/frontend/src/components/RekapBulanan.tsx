import AttendanceRecapOptions from './AttendanceRecapOptions';

interface Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function RekapBulanan({ theme, onToggleTheme }: Props) {
  return (
    <AttendanceRecapOptions
      period="month"
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  );
}
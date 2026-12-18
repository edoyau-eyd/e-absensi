import AttendanceRecapOptions from './AttendanceRecapOptions';

interface Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function RekapMingguan({ theme, onToggleTheme }: Props) {
  return (
    <AttendanceRecapOptions
      period="week"
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  );
}

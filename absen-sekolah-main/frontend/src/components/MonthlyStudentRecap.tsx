import AttendanceStudentRecap from './AttendanceStudentRecap';

interface Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function MonthlyStudentRecap({ theme, onToggleTheme }: Props) {
  return (
    <AttendanceStudentRecap
      period="month"
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  );
}

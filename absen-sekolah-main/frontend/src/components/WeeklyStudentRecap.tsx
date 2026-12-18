import AttendanceStudentRecap from './AttendanceStudentRecap';

interface Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function WeeklyStudentRecap({ theme, onToggleTheme }: Props) {
  return (
    <AttendanceStudentRecap
      period="week"
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  );
}

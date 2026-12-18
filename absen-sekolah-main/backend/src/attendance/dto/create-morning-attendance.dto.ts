import { IsIn, IsString, Matches } from 'class-validator';

export class CreateMorningAttendanceDto {
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'NISN harus terdiri dari 10 angka.',
  })
  nisn!: string;

  @IsIn(['HADIR', 'IZIN', 'SAKIT', 'ALPA'])
  status!: 'HADIR' | 'IZIN' | 'SAKIT' | 'ALPA';
}
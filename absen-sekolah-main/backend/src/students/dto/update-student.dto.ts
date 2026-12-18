import { IsString, Matches, MinLength } from 'class-validator';

export class UpdateStudentDto {
  @IsString()
  @Matches(/^\d{10}$/, { message: 'NISN harus terdiri dari 10 angka.' })
  nisn!: string;

  @IsString()
  @MinLength(1, { message: 'Nama siswa harus diisi.' })
  nama!: string;

  @IsString()
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'Tahun ajaran harus seperti 2025/2026.',
  })
  academicYear!: string;

  @IsString()
  @MinLength(1)
  grade!: string;

  @IsString()
  @MinLength(1)
  kelas!: string;
}
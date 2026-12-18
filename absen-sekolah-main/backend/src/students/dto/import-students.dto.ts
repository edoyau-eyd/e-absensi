import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ImportStudentWithClassItemDto {
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'Setiap NISN harus terdiri dari 10 angka.',
  })
  nisn!: string;

  @IsString()
  @MinLength(1, { message: 'Nama siswa harus diisi.' })
  nama!: string;

  @IsString()
  @MinLength(1, { message: 'Tahun ajaran harus diisi.' })
  academicYear!: string;

  @IsString()
  @MinLength(1, { message: 'Grade harus diisi.' })
  grade!: string;

  @IsString()
  @MinLength(1, { message: 'Kelas harus diisi.' })
  kelas!: string;
}

export class ImportStudentsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000, { message: 'Maksimal 1000 siswa per impor.' })
  @ValidateNested({ each: true })
  @Type(() => ImportStudentWithClassItemDto)
  students!: ImportStudentWithClassItemDto[];
}
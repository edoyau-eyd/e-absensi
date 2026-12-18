import { IsDateString, IsString, Matches, MinLength } from 'class-validator';

export class SaveSemesterDto {
  @IsString()
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'Tahun ajaran harus berformat seperti 2025/2026.',
  })
  academicYear!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsDateString()
  startsOn!: string;

  @IsDateString()
  endsOn!: string;
}

export class SaveHolidayDto {
  @IsDateString()
  date!: string;

  @IsString()
  @MinLength(1)
  name!: string;
}
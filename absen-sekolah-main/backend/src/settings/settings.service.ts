import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SaveHolidayDto, SaveSemesterDto } from './settings.dto.js';

function dateOnly(value: string) {
  // Date-only disimpan sebagai UTC supaya tidak bergeser akibat timezone.
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

function isWeekend(date: Date) {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  listSemesters() {
    return this.prisma.semesters.findMany({
      include: { academicYear: true },
      orderBy: [{ startsOn: 'desc' }, { name: 'asc' }],
    });
  }

  async saveSemester(dto: SaveSemesterDto) {
    const [startYear, endYear] = dto.academicYear.split('/').map(Number);
    const startsOn = dateOnly(dto.startsOn);
    const endsOn = dateOnly(dto.endsOn);

    if (endYear !== startYear + 1) {
      throw new BadRequestException('Rentang tahun ajaran tidak valid.');
    }

    if (startsOn > endsOn) {
      throw new BadRequestException('Tanggal mulai harus sebelum tanggal selesai.');
    }

    const academicYear = await this.prisma.academicYear.upsert({
      where: { name: dto.academicYear },
      update: {},
      create: {
        name: dto.academicYear,
        startsOn: new Date(Date.UTC(startYear, 6, 1)),
        endsOn: new Date(Date.UTC(endYear, 5, 30)),
      },
    });

    return this.prisma.semesters.upsert({
      where: {
        academicYearId_name: {
          academicYearId: academicYear.id,
          name: dto.name.trim(),
        },
      },
      update: { startsOn, endsOn },
      create: {
        academicYearId: academicYear.id,
        name: dto.name.trim(),
        startsOn,
        endsOn,
      },
      include: { academicYear: true },
    });
  }

  listHolidays() {
    return this.prisma.schoolHoliday.findMany({
      orderBy: { date: 'asc' },
    });
  }

  async saveHoliday(dto: SaveHolidayDto) {
    const date = dateOnly(dto.date);

    if (isWeekend(date)) {
      throw new BadRequestException(
        'Sabtu dan Minggu otomatis tidak dihitung sebagai hari sekolah; tambahkan libur hanya pada hari kerja.',
      );
    }

    return this.prisma.schoolHoliday.upsert({
      where: { date },
      update: { name: dto.name.trim() },
      create: { date, name: dto.name.trim() },
    });
  }

  async deleteHoliday(id: number) {
    const holiday = await this.prisma.schoolHoliday.findUnique({
      where: { id },
    });

    if (!holiday) {
      throw new NotFoundException('Data libur tidak ditemukan.');
    }

    await this.prisma.schoolHoliday.delete({ where: { id } });
    return { message: 'Tanggal libur berhasil dihapus.' };
  }

  /**
   * Panggil dari AttendanceService sebelum membuat absensi/sesi.
   * Mencegah absensi pada Sabtu, Minggu, dan tanggal libur yang didaftarkan.
   */
  async assertSchoolDay(date: Date) {
    const day = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );

    if (isWeekend(day)) {
      throw new BadRequestException(
        'Absensi tidak dapat dicatat pada hari Sabtu atau Minggu.',
      );
    }

    const holiday = await this.prisma.schoolHoliday.findUnique({
      where: { date: day },
    });

    if (holiday) {
      throw new BadRequestException(
        `Absensi tidak dapat dicatat karena ${holiday.name}.`,
      );
    }
  }
}
import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AttendanceStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { CreateMorningAttendanceDto } from './dto/create-morning-attendance.dto.js';

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  HADIR: 'Hadir',
  IZIN: 'Izin',
  SAKIT: 'Sakit',
  ALPA: 'Alpa',
};

function parseDate(dateText: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
    throw new ConflictException('Tanggal harus berformat YYYY-MM-DD.');
  }

  const date = new Date(`${dateText}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== dateText
  ) {
    throw new ConflictException('Tanggal tidak valid.');
  }

  return date;
}

function formatTime(date: Date | null): string | null {
  if (!date) return null;

  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async getMorningRecords(dateText: string) {
    const sessionDate = parseDate(dateText);

    const session = await this.prisma.attendanceSession.findFirst({
      where: {
        sessionType: 'MORNING',
        sessionDate,
      },
      include: {
        records: {
          include: {
            student: true,
            classAssignment: {
              include: { schoolClass: true },
            },
          },
          orderBy: { recordedAt: 'desc' },
        },
      },
    });

    if (!session) return [];

    return session.records.map((record) => ({
      nisn: record.student.nisn,
      name: record.student.fullName,
      kelas: record.classAssignment?.schoolClass.name ?? 'Belum ada kelas',
      g: record.classAssignment?.schoolClass.grade ?? '',
      status: STATUS_LABELS[record.status],
      time: formatTime(record.arrivalAt),
    }));
  }

  async createMorningRecord(
    dto: CreateMorningAttendanceDto,
    dateText: string,
  ) {
    const sessionDate = parseDate(dateText);

    // Tolak absensi pada Sabtu, Minggu, dan tanggal libur yang diatur.
    await this.settingsService.assertSchoolDay(sessionDate);

    const student = await this.prisma.student.findUnique({
      where: { nisn: dto.nisn },
    });

    if (!student || !student.isActive) {
      throw new NotFoundException(
        `Siswa dengan NISN ${dto.nisn} tidak ditemukan atau tidak aktif.`,
      );
    }

    const assignment = await this.prisma.studentClassAssignment.findFirst({
      where: {
        studentId: student.id,
        startsOn: { lte: sessionDate },
        OR: [{ endsOn: null }, { endsOn: { gte: sessionDate } }],
      },
      include: { schoolClass: true },
      orderBy: { startsOn: 'desc' },
    });

    if (!assignment) {
      throw new ConflictException(
        `Kelas aktif untuk ${student.fullName} belum diatur pada tanggal ini.`,
      );
    }

    const semester = await this.prisma.semesters.findFirst({
      where: {
        startsOn: { lte: sessionDate },
        endsOn: { gte: sessionDate },
      },
    });

    if (!semester) {
      throw new ServiceUnavailableException(
        'Semester yang mencakup tanggal ini belum diatur di database.',
      );
    }

    try {
      const record = await this.prisma.$transaction(async (tx) => {
        let session = await tx.attendanceSession.findFirst({
          where: {
            sessionType: 'MORNING',
            sessionDate,
          },
        });

        if (!session) {
          session = await tx.attendanceSession.create({
            data: {
              sessionType: 'MORNING',
              sessionDate,
              academicYearId: semester.academicYearId,
              semesterId: semester.id,
            },
          });
        }

        return tx.attendanceRecord.create({
          data: {
            sessionId: session.id,
            studentId: student.id,
            classAssignmentId: assignment.id,
            status: dto.status,
            arrivalAt: dto.status === 'HADIR' ? new Date() : null,
          },
          include: {
            student: true,
            classAssignment: {
              include: { schoolClass: true },
            },
          },
        });
      });

      return {
        nisn: record.student.nisn,
        name: record.student.fullName,
        kelas: record.classAssignment?.schoolClass.name ?? 'Belum ada kelas',
        g: record.classAssignment?.schoolClass.grade ?? '',
        status: STATUS_LABELS[record.status],
        time: formatTime(record.arrivalAt),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `${student.fullName} sudah tercatat absensinya hari ini.`,
        );
      }

      throw error;
    }
  }
}
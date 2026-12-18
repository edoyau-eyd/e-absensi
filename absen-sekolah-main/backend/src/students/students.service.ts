import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ImportStudentsDto } from './dto/import-students.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';

function parseAcademicYearRange(yearLabel: string) {
  const match = /^(\d{4})\/(\d{4})$/.exec(yearLabel);

  if (!match) {
    throw new BadRequestException(
      `Format tahun ajaran tidak valid: ${yearLabel}. Gunakan format seperti 2025/2026.`,
    );
  }

  const startYear = Number(match[1]);
  const endYear = Number(match[2]);

  if (endYear !== startYear + 1) {
    throw new BadRequestException(
      `Rentang tahun ajaran tidak valid: ${yearLabel}.`,
    );
  }

  return {
    startsOn: new Date(Date.UTC(startYear, 6, 1)),
    endsOn: new Date(Date.UTC(endYear, 5, 30)),
  };
}

function getTodayUtcDate() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  countActiveStudents() {
    return this.prisma.student.count({
      where: { isActive: true },
    });
  }

  /**
   * Impor siswa, kelas, dan relasi penempatan kelas.
   * Siswa dengan NISN yang sama akan diperbarui, bukan dibuat duplikat.
   */
  async importStudents(dto: ImportStudentsDto) {
    const today = getTodayUtcDate();

    await this.prisma.$transaction(async (tx) => {
      for (const item of dto.students) {
        const academicYearInfo = parseAcademicYearRange(item.academicYear);

        const academicYear = await tx.academicYear.upsert({
          where: { name: item.academicYear },
          update: {},
          create: {
            name: item.academicYear,
            startsOn: academicYearInfo.startsOn,
            endsOn: academicYearInfo.endsOn,
          },
        });

        const schoolClass = await tx.schoolClass.upsert({
          where: {
            academicYearId_name: {
              academicYearId: academicYear.id,
              name: item.kelas,
            },
          },
          update: {
            grade: item.grade,
          },
          create: {
            academicYearId: academicYear.id,
            name: item.kelas,
            grade: item.grade,
          },
        });

        const student = await tx.student.upsert({
          where: { nisn: item.nisn },
          update: {
            fullName: item.nama,
            isActive: true,
          },
          create: {
            nisn: item.nisn,
            fullName: item.nama,
            isActive: true,
          },
        });

        const existingAssignment =
          await tx.studentClassAssignment.findFirst({
            where: {
              studentId: student.id,
              classId: schoolClass.id,
              startsOn: { lte: today },
              OR: [{ endsOn: null }, { endsOn: { gte: today } }],
            },
          });

        if (!existingAssignment) {
          await tx.studentClassAssignment.create({
            data: {
              studentId: student.id,
              classId: schoolClass.id,
              startsOn: today,
              endsOn: null,
            },
          });
        }
      }
    });

    return { processed: dto.students.length };
  }

  /**
   * Mengambil siswa aktif. Pencarian mencocokkan NISN, nama, atau kelas.
   */
  async findStudents(search = '') {
    const today = getTodayUtcDate();
    const term = search.trim();

    const students = await this.prisma.student.findMany({
      where: {
        isActive: true,
        ...(term
          ? {
              OR: [
                { nisn: { contains: term } },
                {
                  fullName: {
                    contains: term,
                    mode: 'insensitive',
                  },
                },
                {
                  classAssignments: {
                    some: {
                      startsOn: { lte: today },
                      OR: [{ endsOn: null }, { endsOn: { gte: today } }],
                      schoolClass: {
                        name: {
                          contains: term,
                          mode: 'insensitive',
                        },
                      },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { fullName: 'asc' },
      select: {
        id: true,
        nisn: true,
        fullName: true,
        classAssignments: {
          where: {
            startsOn: { lte: today },
            OR: [{ endsOn: null }, { endsOn: { gte: today } }],
          },
          orderBy: { startsOn: 'desc' },
          take: 1,
          select: {
            schoolClass: {
              select: {
                name: true,
                grade: true,
                academicYear: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    });

    return students.map((student) => {
      const currentClass = student.classAssignments[0]?.schoolClass;

      return {
        id: student.id,
        nisn: student.nisn,
        nama: student.fullName,
        kelas: currentClass?.name ?? '—',
        grade: currentClass?.grade ?? '—',
        academicYear: currentClass?.academicYear.name ?? '—',
      };
    });
  }

  /**
   * Memperbarui identitas siswa dan penempatan kelas aktifnya.
   */
  async updateStudent(id: number, dto: UpdateStudentDto) {
    const yearRange = parseAcademicYearRange(dto.academicYear);
    const today = getTodayUtcDate();
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);

    await this.prisma.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { id },
      });

      if (!student || !student.isActive) {
        throw new NotFoundException('Siswa tidak ditemukan.');
      }

      const academicYear = await tx.academicYear.upsert({
        where: { name: dto.academicYear },
        update: {},
        create: {
          name: dto.academicYear,
          startsOn: yearRange.startsOn,
          endsOn: yearRange.endsOn,
        },
      });

      const schoolClass = await tx.schoolClass.upsert({
        where: {
          academicYearId_name: {
            academicYearId: academicYear.id,
            name: dto.kelas,
          },
        },
        update: {
          grade: dto.grade,
        },
        create: {
          academicYearId: academicYear.id,
          name: dto.kelas,
          grade: dto.grade,
        },
      });

      const updatedStudent = await tx.student.update({
        where: { id },
        data: {
          nisn: dto.nisn,
          fullName: dto.nama,
        },
      });

      const activeAssignments =
        await tx.studentClassAssignment.findMany({
          where: {
            studentId: id,
            startsOn: { lte: today },
            OR: [{ endsOn: null }, { endsOn: { gte: today } }],
          },
          include: {
            _count: {
              select: { attendance: true },
            },
          },
        });

      const alreadyAssigned = activeAssignments.some(
        (assignment) => assignment.classId === schoolClass.id,
      );

      if (!alreadyAssigned) {
        for (const assignment of activeAssignments) {
          const assignmentStart = new Date(assignment.startsOn);
          assignmentStart.setUTCHours(0, 0, 0, 0);

          if (assignmentStart.getTime() === today.getTime()) {
            if (assignment._count.attendance > 0) {
              throw new BadRequestException(
                'Kelas tidak dapat diubah karena siswa sudah memiliki catatan absensi hari ini.',
              );
            }

            // Penempatan baru yang mulai hari ini boleh dialihkan kelasnya
            // selama belum dipakai oleh catatan absensi.
            await tx.studentClassAssignment.update({
              where: { id: assignment.id },
              data: { classId: schoolClass.id },
            });
          } else {
            // Tutup penempatan kelas lama sehari sebelum penempatan baru.
            await tx.studentClassAssignment.update({
              where: { id: assignment.id },
              data: { endsOn: yesterday },
            });
          }
        }

        const assignmentToday = activeAssignments.some((assignment) => {
          const startsOn = new Date(assignment.startsOn);
          startsOn.setUTCHours(0, 0, 0, 0);
          return startsOn.getTime() === today.getTime();
        });

        if (!assignmentToday) {
          await tx.studentClassAssignment.create({
            data: {
              studentId: id,
              classId: schoolClass.id,
              startsOn: today,
              endsOn: null,
            },
          });
        }
      }

      return updatedStudent;
    });

    return { message: 'Data siswa berhasil diperbarui.' };
  }

  /**
   * Soft delete: menonaktifkan siswa tanpa menghapus riwayat absensinya.
   */
  async deactivateStudent(id: number) {
    const student = await this.prisma.student.findUnique({
      where: { id },
    });

    if (!student || !student.isActive) {
      throw new NotFoundException('Siswa tidak ditemukan.');
    }

    await this.prisma.student.update({
      where: { id },
      data: { isActive: false },
    });

    return { message: 'Siswa berhasil dinonaktifkan.' };
  }
}
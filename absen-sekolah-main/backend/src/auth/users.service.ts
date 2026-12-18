import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateUserDto, UpdateUserDto } from './auth.dto.js';
import { hashPassword } from './password.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
    });
  }

  async createUser(dto: CreateUserDto) {
    try {
      const user = await this.prisma.user.create({
        data: {
          fullName: dto.fullName.trim(),
          email: dto.email,
          passwordHash: await hashPassword(dto.password),
          role: dto.role,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      return user;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email tersebut sudah digunakan.');
      }
      throw error;
    }
  }

  async updateUser(id: number, dto: UpdateUserDto, actorId: number) {
    const currentUser = await this.prisma.user.findUnique({ where: { id } });
    if (!currentUser || !currentUser.isActive) {
      throw new NotFoundException('Akun tidak ditemukan atau tidak aktif.');
    }

    if (
      id === actorId &&
      currentUser.role === 'ADMIN' &&
      dto.role !== 'ADMIN'
    ) {
      throw new BadRequestException('Admin tidak dapat menurunkan peran akunnya sendiri.');
    }

    if (currentUser.role === 'ADMIN' && dto.role !== 'ADMIN') {
      await this.assertAnotherActiveAdminExists(id);
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          fullName: dto.fullName.trim(),
          email: dto.email,
          role: dto.role,
          ...(dto.password ? { passwordHash: await hashPassword(dto.password) } : {}),
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email tersebut sudah digunakan.');
      }
      throw error;
    }
  }

  async deactivateUser(id: number, actorId: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || !user.isActive) {
      throw new NotFoundException('Akun tidak ditemukan atau tidak aktif.');
    }

    if (id === actorId) {
      throw new BadRequestException('Anda tidak dapat menonaktifkan akun sendiri.');
    }

    if (user.role === 'ADMIN') await this.assertAnotherActiveAdminExists(id);

    await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    return { message: 'Akun berhasil dinonaktifkan.' };
  }

  private async assertAnotherActiveAdminExists(excludedId: number) {
    const anotherAdmin = await this.prisma.user.findFirst({
      where: {
        role: 'ADMIN',
        isActive: true,
        id: { not: excludedId },
      },
      select: { id: true },
    });

    if (!anotherAdmin) {
      throw new BadRequestException('Tidak dapat menonaktifkan admin aktif terakhir.');
    }
  }
}

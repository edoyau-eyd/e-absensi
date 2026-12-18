import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto } from './auth.dto.js';
import type { AppRole } from './auth.decorators.js';
import type { AuthenticatedUser } from './auth.types.js';
import { verifyPassword } from './password.js';

interface TokenPayload {
  sub: number;
  email: string;
  role: AppRole;
  exp: number;
}

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (
      !user ||
      !user.isActive ||
      !(await verifyPassword(dto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Email atau kata sandi tidak valid.');
    }

    const accessToken = this.signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }

  async validateToken(token: string): Promise<AuthenticatedUser> {
    const payload = this.verifyToken(token);
    if (!payload) throw new UnauthorizedException('Sesi tidak valid atau kedaluwarsa.');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Akun tidak aktif atau tidak ditemukan.');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    };
  }

  private getSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new Error('JWT_SECRET harus diatur dengan minimal 32 karakter.');
    }
    return secret;
  }

  private signToken(payload: TokenPayload) {
    const header = this.encode({ alg: 'HS256', typ: 'JWT' });
    const body = this.encode(payload);
    const unsignedToken = `${header}.${body}`;
    const signature = createHmac('sha256', this.getSecret())
      .update(unsignedToken)
      .digest('base64url');

    return `${unsignedToken}.${signature}`;
  }

  private verifyToken(token: string): TokenPayload | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerPart, payloadPart, signaturePart] = parts;
    if (!headerPart || !payloadPart || !signaturePart) return null;

    try {
      const header = JSON.parse(
        Buffer.from(headerPart, 'base64url').toString('utf8'),
      ) as { alg?: string; typ?: string };
      if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;

      const unsignedToken = `${headerPart}.${payloadPart}`;
      const expectedSignature = createHmac('sha256', this.getSecret())
        .update(unsignedToken)
        .digest();
      const actualSignature = Buffer.from(signaturePart, 'base64url');

      if (
        actualSignature.length !== expectedSignature.length ||
        !timingSafeEqual(actualSignature, expectedSignature)
      ) {
        return null;
      }

      const payload = JSON.parse(
        Buffer.from(payloadPart, 'base64url').toString('utf8'),
      ) as Partial<TokenPayload>;

      if (
        !Number.isSafeInteger(payload.sub) ||
        typeof payload.email !== 'string' ||
        (payload.role !== 'ADMIN' && payload.role !== 'TEACHER') ||
        !Number.isSafeInteger(payload.exp) ||
        (payload.exp ?? 0) <= Math.floor(Date.now() / 1000)
      ) {
        return null;
      }

      return payload as TokenPayload;
    } catch {
      return null;
    }
  }

  private encode(value: object) {
    return Buffer.from(JSON.stringify(value)).toString('base64url');
  }
}

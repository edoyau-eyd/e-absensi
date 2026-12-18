import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BackupFrequency, BackupRunStatus } from '@prisma/client';
import { randomBytes, createCipheriv } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { appendFile, mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateBackupSettingsDto } from './backup.dto.js';
import { GoogleDriveClient } from './google-drive.client.js';

const BACKUP_TIME_ZONE = 'Asia/Makassar';
const ENCRYPTED_BACKUP_MAGIC = Buffer.from('EABK1');
const SCHEDULE_CHECK_INTERVAL_MS = 60_000;

function getLocalScheduleParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BACKUP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  const weekdays: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    weekday: weekdays[values.weekday],
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

function scheduledAtForMakassar(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
) {
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute));
}

function getEncryptionKey() {
  const encoded = process.env.BACKUP_ENCRYPTION_KEY;
  if (!encoded) return null;

  const key = Buffer.from(encoded, 'base64');
  if (key.length !== 32) return null;
  return key;
}

function getDatabaseConnection() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new ServiceUnavailableException('DATABASE_URL belum dikonfigurasi.');
  }

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new ServiceUnavailableException('DATABASE_URL tidak valid.');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new ServiceUnavailableException(
      'Backup otomatis hanya mendukung PostgreSQL.',
    );
  }

  const databaseName = decodeURIComponent(url.pathname.slice(1));
  if (!databaseName) {
    throw new ServiceUnavailableException(
      'Nama database tidak ditemukan pada DATABASE_URL.',
    );
  }

  return {
    host: url.hostname,
    port: url.port || '5432',
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    databaseName,
    sslMode: url.searchParams.get('sslmode'),
    sslRootCert: url.searchParams.get('sslrootcert'),
  };
}

@Injectable()
export class BackupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackupService.name);
  private scheduler: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly googleDrive: GoogleDriveClient,
  ) {}

  onModuleInit() {
    this.scheduler = setInterval(
      () => void this.checkSchedule(),
      SCHEDULE_CHECK_INTERVAL_MS,
    );
    this.scheduler.unref();
    void this.checkSchedule();
  }

  onModuleDestroy() {
    if (this.scheduler) clearInterval(this.scheduler);
  }

  async getSettings() {
    const settings = await this.ensureSettings();
    const runs = await this.prisma.backupRun.findMany({
      orderBy: { startedAt: 'desc' },
      take: 10,
    });

    return {
      settings: {
        enabled: settings.enabled,
        frequency: settings.frequency,
        dayOfWeek: settings.dayOfWeek,
        hour: settings.hour,
        minute: settings.minute,
        retentionDays: settings.retentionDays,
      },
      backupConfigured:
        this.googleDrive.isConfigured() &&
        getEncryptionKey() !== null &&
        Boolean(process.env.DATABASE_URL),
      timeZone: BACKUP_TIME_ZONE,
      runs: runs.map((run) => ({
        ...run,
        sizeBytes: run.sizeBytes === null ? null : Number(run.sizeBytes),
      })),
    };
  }

  async updateSettings(dto: UpdateBackupSettingsDto) {
    if (
      dto.enabled &&
      (!this.googleDrive.isConfigured() ||
        !getEncryptionKey() ||
        !process.env.DATABASE_URL)
    ) {
      throw new ServiceUnavailableException(
        'Lengkapi OAuth Google Drive, BACKUP_ENCRYPTION_KEY, dan DATABASE_URL pada konfigurasi server sebelum mengaktifkan backup.',
      );
    }

    return this.prisma.backupSettings.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        enabled: dto.enabled,
        frequency: dto.frequency,
        dayOfWeek: dto.dayOfWeek,
        hour: dto.hour,
        minute: dto.minute,
        retentionDays: dto.retentionDays,
      },
      update: dto,
      select: {
        enabled: true,
        frequency: true,
        dayOfWeek: true,
        hour: true,
        minute: true,
        retentionDays: true,
        updatedAt: true,
      },
    });
  }

  async runNow() {
    return this.runBackup();
  }

  private ensureSettings() {
    return this.prisma.backupSettings.upsert({
      where: { id: 1 },
      create: { id: 1 },
      update: {},
    });
  }

  private async checkSchedule() {
    try {
      if (
        !this.googleDrive.isConfigured() ||
        !getEncryptionKey() ||
        !process.env.DATABASE_URL
      ) {
        return;
      }

      const settings = await this.ensureSettings();
      if (!settings.enabled) return;

      const now = new Date();
      const local = getLocalScheduleParts(now);
      if (
        settings.frequency === BackupFrequency.WEEKLY &&
        local.weekday !== settings.dayOfWeek
      ) {
        return;
      }
      if (
        local.hour < settings.hour ||
        (local.hour === settings.hour && local.minute < settings.minute)
      ) {
        return;
      }

      const dueAt = scheduledAtForMakassar(
        local.year,
        local.month,
        local.day,
        settings.hour,
        settings.minute,
      );
      if (settings.lastScheduledAt && settings.lastScheduledAt >= dueAt) return;

      const claimed = await this.prisma.backupSettings.updateMany({
        where: {
          id: 1,
          enabled: true,
          OR: [{ lastScheduledAt: null }, { lastScheduledAt: { lt: dueAt } }],
        },
        data: { lastScheduledAt: dueAt },
      });
      if (claimed.count !== 1) return;

      await this.runBackup();
    } catch (error) {
      this.logger.error(
        `Pemeriksaan jadwal backup gagal: ${this.errorMessage(error)}`,
      );
    }
  }

  private async runBackup() {
    if (this.running) {
      throw new ConflictException('Backup sedang berjalan.');
    }
    if (!this.googleDrive.isConfigured()) {
      throw new ServiceUnavailableException(
        'OAuth Google Drive belum dikonfigurasi pada server.',
      );
    }

    const encryptionKey = getEncryptionKey();
    if (!encryptionKey) {
      throw new ServiceUnavailableException(
        'BACKUP_ENCRYPTION_KEY harus berupa kunci Base64 32 byte.',
      );
    }

    this.running = true;
    let directory: string | undefined;
    let runId: number | undefined;
    try {
      const settings = await this.ensureSettings();
      const run = await this.prisma.backupRun.create({
        data: { status: BackupRunStatus.RUNNING },
      });
      runId = run.id;
      directory = await mkdtemp(join(tmpdir(), 'e-absensi-backup-'));
      const dumpPath = join(directory, 'database.dump');
      const encryptedPath = join(directory, 'database.dump.enc');
      const fileName = `e-absensi-${new Date().toISOString().replaceAll(':', '-')}.dump.enc`;

      await this.createDatabaseDump(dumpPath);
      await this.encryptDump(dumpPath, encryptedPath, encryptionKey);

      const folderId = await this.googleDrive.ensureBackupFolder(
        settings.driveFolderId,
      );
      await this.prisma.backupSettings.update({
        where: { id: 1 },
        data: { driveFolderId: folderId },
      });

      const uploaded = await this.googleDrive.uploadBackup(
        encryptedPath,
        fileName,
        folderId,
      );

      let retentionWarning: string | null = null;
      try {
        await this.googleDrive.removeExpiredBackups(
          uploaded.folderId,
          settings.retentionDays,
        );
      } catch (error) {
        retentionWarning = `Backup berhasil, tetapi penghapusan backup lama gagal: ${this.errorMessage(error)}`;
        this.logger.error(retentionWarning);
      }

      return await this.prisma.backupRun.update({
        where: { id: run.id },
        data: {
          status: BackupRunStatus.SUCCESS,
          completedAt: new Date(),
          fileName,
          driveFileId: uploaded.fileId,
          sizeBytes: BigInt(uploaded.fileSize),
          error: retentionWarning,
        },
      });
    } catch (error) {
      const message = this.errorMessage(error);
      if (runId !== undefined) {
        try {
          await this.prisma.backupRun.update({
            where: { id: runId },
            data: {
              status: BackupRunStatus.FAILED,
              completedAt: new Date(),
              error: message,
            },
          });
        } catch (updateError) {
          this.logger.error(
            `Tidak dapat mencatat kegagalan backup: ${this.errorMessage(updateError)}`,
          );
        }
      }
      throw new ServiceUnavailableException(`Backup gagal: ${message}`);
    } finally {
      this.running = false;
      if (directory) {
        try {
          await rm(directory, { recursive: true, force: true });
        } catch (error) {
          this.logger.error(
            `Gagal membersihkan file sementara backup: ${this.errorMessage(error)}`,
          );
        }
      }
    }
  }

  private async createDatabaseDump(outputPath: string) {
    const connection = getDatabaseConnection();
    const executable = process.env.PG_DUMP_PATH || 'pg_dump';
    const args = [
      '--format=custom',
      '--no-owner',
      '--no-acl',
      '--no-password',
      '--host',
      connection.host,
      '--port',
      connection.port,
      '--username',
      connection.username,
      '--file',
      outputPath,
      connection.databaseName,
    ];

    const child = spawn(executable, args, {
      env: {
        ...process.env,
        PGPASSWORD: connection.password,
        ...(connection.sslMode ? { PGSSLMODE: connection.sslMode } : {}),
        ...(connection.sslRootCert
          ? { PGSSLROOTCERT: connection.sslRootCert }
          : {}),
      },
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });

    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderr = `${stderr}${chunk}`.slice(-4000);
    });

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error('pg_dump melewati batas waktu 15 menit.'));
      }, 15 * 60_000);
      timeout.unref();

      child.once('error', (error) => {
        clearTimeout(timeout);
        reject(
          new Error(
            `pg_dump tidak dapat dijalankan. Pastikan PostgreSQL client tools terpasang atau atur PG_DUMP_PATH. (${error.message})`,
          ),
        );
      });
      child.once('close', (code) => {
        clearTimeout(timeout);
        if (code === 0) {
          resolve();
        } else {
          reject(
            new Error(
              `pg_dump keluar dengan kode ${code ?? 'tidak diketahui'}: ${stderr.trim() || 'tanpa detail error'}`,
            ),
          );
        }
      });
    });

    const dumpStats = await stat(outputPath);
    if (dumpStats.size === 0)
      throw new Error('pg_dump menghasilkan file kosong.');
  }

  private async encryptDump(
    inputPath: string,
    outputPath: string,
    key: Buffer,
  ) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    await writeFile(
      outputPath,
      Buffer.concat([ENCRYPTED_BACKUP_MAGIC, nonce]),
      {
        mode: 0o600,
      },
    );

    await pipeline(
      createReadStream(inputPath),
      cipher,
      createWriteStream(outputPath, { flags: 'a', mode: 0o600 }),
    );
    await appendFile(outputPath, cipher.getAuthTag(), { mode: 0o600 });
  }

  private errorMessage(error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Kesalahan tidak diketahui.';
    const secrets = [
      process.env.GOOGLE_DRIVE_CLIENT_SECRET,
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
      process.env.BACKUP_ENCRYPTION_KEY,
      process.env.DATABASE_URL,
    ].filter((value): value is string => Boolean(value));

    return secrets.reduce(
      (safeMessage, secret) => safeMessage.replaceAll(secret, '[REDACTED]'),
      message,
    );
  }
}

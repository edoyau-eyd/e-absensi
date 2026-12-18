CREATE TYPE "BackupRunStatus" AS ENUM ('RUNNING', 'SUCCESS', 'FAILED');
CREATE TYPE "BackupFrequency" AS ENUM ('DAILY', 'WEEKLY');

CREATE TABLE "backup_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "frequency" "BackupFrequency" NOT NULL DEFAULT 'DAILY',
    "dayOfWeek" INTEGER NOT NULL DEFAULT 1,
    "hour" INTEGER NOT NULL DEFAULT 2,
    "minute" INTEGER NOT NULL DEFAULT 0,
    "retentionDays" INTEGER NOT NULL DEFAULT 30,
    "driveFolderId" TEXT,
    "lastScheduledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "backup_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "backup_settings_singleton_check" CHECK ("id" = 1),
    CONSTRAINT "backup_settings_day_of_week_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6),
    CONSTRAINT "backup_settings_hour_check" CHECK ("hour" BETWEEN 0 AND 23),
    CONSTRAINT "backup_settings_minute_check" CHECK ("minute" BETWEEN 0 AND 59),
    CONSTRAINT "backup_settings_retention_check" CHECK ("retentionDays" BETWEEN 1 AND 3650)
);

CREATE TABLE "backup_runs" (
    "id" SERIAL NOT NULL,
    "status" "BackupRunStatus" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "fileName" TEXT,
    "driveFileId" TEXT,
    "sizeBytes" BIGINT,
    "error" TEXT,

    CONSTRAINT "backup_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "backup_runs_startedAt_idx" ON "backup_runs"("startedAt");

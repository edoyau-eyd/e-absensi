import { Module } from '@nestjs/common';
import { AttendanceModule } from './attendance/attendance.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { StudentsModule } from './students/students.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BackupModule } from './backups/backup.module.js';

@Module({
  imports: [
    PrismaModule,
    AttendanceModule,
    StudentsModule,
    SettingsModule,
    AuthModule,
    BackupModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

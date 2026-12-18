import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BackupController } from './backup.controller.js';
import { BackupService } from './backup.service.js';
import { GoogleDriveClient } from './google-drive.client.js';

@Module({
  imports: [AuthModule],
  controllers: [BackupController],
  providers: [BackupService, GoogleDriveClient],
})
export class BackupModule {}

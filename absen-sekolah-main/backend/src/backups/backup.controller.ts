import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/auth.decorators.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { BackupService } from './backup.service.js';
import { UpdateBackupSettingsDto } from './backup.dto.js';

@Controller('backups')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Get('settings')
  getSettings() {
    return this.backupService.getSettings();
  }

  @Put('settings')
  updateSettings(@Body() dto: UpdateBackupSettingsDto) {
    return this.backupService.updateSettings(dto);
  }

  @Post('run')
  async runNow() {
    const run = await this.backupService.runNow();
    return {
      ...run,
      sizeBytes: run.sizeBytes === null ? null : Number(run.sizeBytes),
    };
  }
}

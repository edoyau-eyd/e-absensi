import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SaveHolidayDto, SaveSemesterDto } from './settings.dto.js';
import { SettingsService } from './settings.service.js';
import { Roles } from '../auth/auth.decorators.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';

@Controller('settings')
@UseGuards(AuthGuard, RolesGuard)
@Roles('ADMIN')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('semesters')
  listSemesters() {
    return this.settingsService.listSemesters();
  }

  @Post('semesters')
  saveSemester(@Body() dto: SaveSemesterDto) {
    return this.settingsService.saveSemester(dto);
  }

  @Get('holidays')
  listHolidays() {
    return this.settingsService.listHolidays();
  }

  @Post('holidays')
  saveHoliday(@Body() dto: SaveHolidayDto) {
    return this.settingsService.saveHoliday(dto);
  }

  @Delete('holidays/:id')
  deleteHoliday(@Param('id', ParseIntPipe) id: number) {
    return this.settingsService.deleteHoliday(id);
  }
}
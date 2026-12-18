import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';
import { CreateMorningAttendanceDto } from './dto/create-morning-attendance.dto.js';
import { Roles } from '../auth/auth.decorators.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('morning')
  getTodayMorningAttendance() {
    return this.attendanceService.getMorningRecords(this.todayInMakassar());
  }

  @Get('morning/by-date')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'TEACHER')
  getMorningAttendanceByDate(@Query('date') date?: string) {
    return this.attendanceService.getMorningRecords(
      date ?? this.todayInMakassar(),
    );
  }

  @Post('morning')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN', 'TEACHER')
  createMorningAttendance(
    @Body() dto: CreateMorningAttendanceDto,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.createMorningRecord(
      dto,
      date ?? this.todayInMakassar(),
    );
  }

  private todayInMakassar() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Makassar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
}
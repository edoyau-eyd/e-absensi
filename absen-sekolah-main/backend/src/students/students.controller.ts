import {
  Body,
  Controller,
  Post,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ImportStudentsDto } from './dto/import-students.dto.js';
import { StudentsService } from './students.service.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { Roles } from '../auth/auth.decorators.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';


@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get('count')
  countActiveStudents() {
    return this.studentsService.countActiveStudents();
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN')
  findStudents(@Query('search') search = '') {
    return this.studentsService.findStudents(search);
  }

  @Post('import')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN')
  importStudents(@Body() dto: ImportStudentsDto) {
    return this.studentsService.importStudents(dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN')
  updateStudent(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentsService.updateStudent(id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('ADMIN')
  deactivateStudent(@Param('id', ParseIntPipe) id: number) {
    return this.studentsService.deactivateStudent(id);
  }
}
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { PERMISSIONS } from '../shared/auth/permissions';
import { RequirePermissions } from '../shared/auth/require-permissions.decorator';
import { CreateSeasonDto } from './dto/create-season.dto';
import { UpdateSeasonDto } from './dto/update-season.dto';
import type { Season } from './entities/season.entity';
import { SeasonsService } from './seasons.service';

@Controller('admin/seasons')
export class AdminSeasonsController {
  constructor(private readonly seasonsService: SeasonsService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.SEASONS_MANAGE)
  create(@Body() dto: CreateSeasonDto): Promise<Season> {
    return this.seasonsService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.SEASONS_MANAGE)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSeasonDto,
  ): Promise<Season> {
    return this.seasonsService.update(id, dto);
  }
}

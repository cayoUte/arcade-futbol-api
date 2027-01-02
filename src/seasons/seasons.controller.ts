import { Controller, Get, Query } from '@nestjs/common';
import type { PaginatedResponse } from '../shared/contracts/paginated-response';
import { PaginationQueryDto } from '../shared/dto/pagination-query.dto';
import type { Season } from './entities/season.entity';
import { SeasonsService } from './seasons.service';

@Controller('seasons')
export class SeasonsController {
  constructor(private readonly seasonsService: SeasonsService) {}

  @Get()
  list(@Query() query: PaginationQueryDto): Promise<PaginatedResponse<Season>> {
    return this.seasonsService.list(query);
  }
}

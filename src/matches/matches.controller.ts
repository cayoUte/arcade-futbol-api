import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser } from '../shared/auth/current-user.decorator';
import { PERMISSIONS } from '../shared/auth/permissions';
import { RequirePermissions } from '../shared/auth/require-permissions.decorator';
import { StartMatchDto } from './dto/start-match.dto';
import { MatchesService } from './matches.service';
import type { StartMatchResult } from './matches.service';

@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Post('start')
  @RequirePermissions(PERMISSIONS.MATCHES_PLAY)
  start(
    @CurrentUser('sub') userId: string,
    @Body() dto: StartMatchDto,
  ): Promise<StartMatchResult> {
    return this.matchesService.start(userId, dto.dificultad);
  }
}

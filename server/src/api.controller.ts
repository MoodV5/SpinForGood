import { Body, Controller, Get, Headers, HttpCode, Ip, Post, Query } from '@nestjs/common';
import { AuthService, invalidInput, readInteger, readUuid } from './auth.service';
import { GameService } from './game.service';

import { RateLimitService } from './rate-limit.service';

type RequestBody = Record<string, unknown>;

@Controller('api/v1')
export class ApiController {
  constructor(private readonly auth: AuthService, private readonly game: GameService, private readonly rate: RateLimitService) {}

  @Get('health')
  health() { return { status: 'ok' }; }

  @Post('auth/guest')
  @HttpCode(200)
  guest(@Body() body: RequestBody, @Ip() ip: string) {
    this.rate.check('login:' + ip, 10);
    return this.auth.guest(body ?? {});
  }

  @Post('auth/signup')
  signup(@Body() body: RequestBody, @Ip() ip: string) {
    this.rate.check('login:' + ip, 10);
    return this.auth.signup(body ?? {});
  }

  @Post('auth/login')
  @HttpCode(200)
  login(@Body() body: RequestBody, @Ip() ip: string) {
    this.rate.check('login:' + ip, 10);
    return this.auth.login(body ?? {});
  }

  @Post('auth/register')
  @HttpCode(200)
  async register(@Body() body: RequestBody, @Ip() ip: string, @Headers('authorization') header?: string) {
    this.rate.check('login:' + ip, 10);
    return this.auth.signup(body ?? {}, await this.actor(header));
  }

  @Post('auth/exchange')
  @HttpCode(200)
  exchange(@Body() body:RequestBody,@Ip() ip:string) {
    this.rate.check('exchange:'+ip,10);
    return this.auth.exchange(body?.code);
  }

  @Post('auth/recovery')
  @HttpCode(200)
  async recovery(@Body() body:RequestBody,@Headers('authorization') header?:string) {
    const user = await this.actor(header);
    this.rate.check('recovery:'+user.id,5);
    return this.auth.recovery(user.id,body?.password);
  }

  @Post('auth/reset')
  @HttpCode(200)
  reset(@Body() body:RequestBody,@Ip() ip:string) {
    this.rate.check('reset:'+ip,5);
    return this.auth.reset(body ?? {});
  }

  @Post('auth/logout')
  @HttpCode(200)
  async logout(@Headers('authorization') header?: string) {
    const { user, token } = await this.auth.authenticate(header, true);
    return this.auth.logout(user, token);
  }

  @Get('me')
  async me(@Headers('authorization') header?: string) {
    return this.game.read((await this.actor(header)).id);
  }

  @Get('projects')
  async projects(@Headers('authorization') header?: string) {
    await this.actor(header);
    return { data: await this.game.projects() };
  }

  @Get('rankings')
  async rankings(@Query('period') period: string, @Headers('authorization') header?: string) {
    return { data: await this.game.rankings(await this.actor(header), undefined, period) };
  }

  @Get('me/report')
  async report(@Query('timezone') timezone: string | undefined, @Headers('authorization') header?: string) {
    const user = await this.actor(header);
    if (timezone !== undefined) {
      if (typeof timezone !== 'string' || timezone.length > 64) return invalidInput('タイムゾーンを確認してください。');
      try { new Intl.DateTimeFormat('en', { timeZone: timezone }); }
      catch { return invalidInput('タイムゾーンを確認してください。'); }
    }
    return this.game.report(user.id, timezone);
  }

  @Get('me/spins')
  async logs(@Query('page') page: string | undefined, @Query('perPage') perPage: string | undefined, @Headers('authorization') header?: string) {
    const user = await this.actor(header);
    return this.game.logs(user.id, readInteger(page ?? 1, 'ページ', 1, 1_000_000), readInteger(perPage ?? 30, '表示件数', 1, 100), '/api/v1/me/spins');
  }

  @Post('me/arcade')
  @HttpCode(200)
  async arcade(@Body() body: RequestBody, @Headers('authorization') header?: string) {
    const user = await this.actor(header);
    if (typeof body?.action !== 'string' || typeof body.value !== 'string' || body.value.length > 100) return invalidInput('操作を確認してください。');
    return this.game.action(user.id, readInteger(body.version, 'バージョン', 0), body.action, body.value);
  }

  @Post('spins')
  @HttpCode(200)
  async spin(@Body() body: RequestBody, @Headers('authorization') header?: string) {
    const user = await this.actor(header);
    const bet = readInteger(body?.bet, 'ベット', 1, 1000);
    return this.game.spin(user.id, readUuid(body?.requestId), bet, readInteger(body?.projectId, '支援先'), body.free === true);
  }

  @Post('me/refills')
  @HttpCode(200)
  async refill(@Body() body: RequestBody, @Headers('authorization') header?: string) {
    return this.game.refill((await this.actor(header)).id, readUuid(body?.requestId));
  }

  private async actor(header?: string) {
    const { user } = await this.auth.authenticate(header);
    this.rate.check('game:' + user.id, 120);
    return user;
  }
}

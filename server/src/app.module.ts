import { Controller, Get, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityController } from './identity.controller';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ApiController } from './api.controller';
import { AuthService } from './auth.service';
import { getDataSourceOptions } from './data-source';
import { GameService } from './game.service';
import { RateLimitService } from './rate-limit.service';

@Controller()
class RootController {
  @Get()
  root() { return { service: 'SpinForGood API', version: 'v1' }; }
}

@Module({
  imports: [TypeOrmModule.forRoot({ ...getDataSourceOptions(), retryAttempts: 0 })],
  controllers: [ApiController, AdminController, IdentityController, RootController],
  providers: [AuthService, GameService, AdminService, RateLimitService],
})
export class AppModule {}

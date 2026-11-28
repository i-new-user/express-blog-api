import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from './features/auth/auth.module';
import { TestingModule } from './features/testing/testing.module';
import { UsersModule } from './features/users/users.module';
import { SecurityModule } from './features/security/security.module';

@Module({
  imports: [
    CqrsModule.forRoot(),
    UsersModule,
    AuthModule,
    TestingModule,
    SecurityModule,
  ],
})
export class AppModule {}

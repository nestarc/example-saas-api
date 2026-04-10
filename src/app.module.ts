import { Module } from '@nestjs/common';
import { TenancyModule } from '@nestarc/tenancy';
import { SafeResponseModule } from '@nestarc/safe-response';
import { AuditLogModule } from '@nestarc/audit-log';
import { FeatureFlagModule } from '@nestarc/feature-flag';
import { PaginationModule } from '@nestarc/pagination';
import { IdempotencyModule, MemoryStorage } from '@nestarc/idempotency';
import { PrismaService } from './prisma.service';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    // 1. Tenancy — extracts tenant_id from X-Tenant-Id header
    TenancyModule.forRoot({
      tenantExtractor: { type: 'header', header: 'x-tenant-id' },
    }),

    // 2. Safe-response — wraps all responses in { success, data, error }
    SafeResponseModule.register(),

    // 3. Audit-log — auto-tracks CUD operations
    AuditLogModule.forRoot({
      prisma: null as any, // will be replaced in PrismaService.onModuleInit
      actorExtractor: (req) => ({
        id: req.headers['x-user-id'] ?? null,
        type: 'user',
        ip: req.ip,
      }),
    }),

    // 4. Feature-flag — DB-backed flags with tenant overrides
    FeatureFlagModule.forRoot({
      environment: process.env.NODE_ENV ?? 'development',
      prisma: null as any, // will be replaced
      cacheTtlMs: 30_000,
      userIdExtractor: (req) => req.headers['x-user-id'] ?? null,
    }),

    // 5. Pagination — registered as module
    PaginationModule,

    // 6. Idempotency — prevents duplicate POST/PATCH/DELETE processing
    IdempotencyModule.forRoot({
      storage: new MemoryStorage(),
      ttl: 86400,
    }),

    // App modules
    UsersModule,
  ],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}

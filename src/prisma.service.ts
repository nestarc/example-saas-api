import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createPrismaTenancyExtension } from '@nestarc/tenancy';
import { createAuditExtension, applyAuditTableSchema } from '@nestarc/audit-log';
import { createPrismaSoftDeleteExtension } from '@nestarc/soft-delete';
import { TenancyService } from '@nestarc/tenancy';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  public extended: any;

  constructor(private readonly tenancyService: TenancyService) {
    super();
  }

  async onModuleInit() {
    await this.$connect();

    // Apply audit log table schema (creates audit_logs table + append-only rules)
    await applyAuditTableSchema(this);

    // Chain Prisma extensions in the correct order:
    // 1. Tenancy (must be first — sets RLS context)
    // 2. Soft-delete (before audit — so audit sees soft-delete, not hard delete)
    // 3. Audit-log (last — captures final state of all operations)
    this.extended = this
      .$extends(createPrismaTenancyExtension(this.tenancyService))
      .$extends(
        createPrismaSoftDeleteExtension({
          softDeleteModels: ['User'],
          deletedAtField: 'deletedAt',
          deletedByField: 'deletedBy',
        }),
      )
      .$extends(
        createAuditExtension({
          trackedModels: ['User'],
          sensitiveFields: [],
        }),
      );
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}

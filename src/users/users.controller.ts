import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseInterceptors,
} from '@nestjs/common';
import { FeatureFlag } from '@nestarc/feature-flag';
import { Paginate } from '@nestarc/pagination';
import { PaginateQuery, paginate } from '@nestarc/pagination';
import { Idempotent, IdempotencyInterceptor } from '@nestarc/idempotency';
import { PrismaService } from '../prisma.service';

@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List users with pagination, filtering, and sorting.
   * Uses: tenancy (RLS), safe-response (wrapping), soft-delete (auto-filter), pagination
   */
  @Get()
  async findAll(@Paginate() query: PaginateQuery) {
    return paginate(query, this.prisma.extended.user, {
      sortableColumns: ['name', 'email', 'createdAt'],
      defaultSortBy: [['createdAt', 'DESC']],
      filterableColumns: {
        role: ['$eq', '$in'],
        name: ['$ilike'],
      },
      searchableColumns: ['name', 'email'],
    });
  }

  /**
   * Create a user.
   * Uses: tenancy (auto tenant_id), safe-response (wrapping), audit-log (auto-tracked),
   *       idempotency (prevents duplicate creation on retries)
   */
  @Post()
  @Idempotent()
  @UseInterceptors(IdempotencyInterceptor)
  async create(@Body() body: { name: string; email: string; role?: string }) {
    return this.prisma.extended.user.create({
      data: {
        name: body.name,
        email: body.email,
        role: body.role ?? 'member',
      },
    });
  }

  /**
   * Update a user.
   * Uses: audit-log (before/after diff tracked automatically),
   *       idempotency (prevents duplicate updates on retries)
   */
  @Patch(':id')
  @Idempotent()
  @UseInterceptors(IdempotencyInterceptor)
  async update(@Param('id') id: string, @Body() body: { name?: string; role?: string }) {
    return this.prisma.extended.user.update({
      where: { id },
      data: body,
    });
  }

  /**
   * Soft-delete a user.
   * Uses: soft-delete (converts DELETE to UPDATE SET deleted_at), audit-log (tracked),
   *       idempotency (prevents duplicate delete processing on retries)
   */
  @Delete(':id')
  @Idempotent()
  @UseInterceptors(IdempotencyInterceptor)
  async remove(@Param('id') id: string) {
    return this.prisma.extended.user.delete({ where: { id } });
  }

  /**
   * Premium endpoint gated by feature flag.
   * Uses: feature-flag (guard checks 'PREMIUM_ANALYTICS' flag)
   */
  @Get('analytics')
  @FeatureFlag('PREMIUM_ANALYTICS')
  async analytics() {
    const count = await this.prisma.extended.user.count();
    return { totalUsers: count };
  }
}

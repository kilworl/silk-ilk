import { asc, eq, inArray } from 'drizzle-orm';
import type { UserRepository } from '../../application/ports/repositories.js';
import type { Role, User } from '../../domain/user/user.js';
import type { Database } from '../db/client.js';
import { users } from '../db/schema.js';

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  list(options: { roles?: Role[] } = {}): Promise<User[]> {
    return this.db
      .select()
      .from(users)
      .where(options.roles?.length ? inArray(users.role, options.roles) : undefined)
      .orderBy(asc(users.name));
  }
}

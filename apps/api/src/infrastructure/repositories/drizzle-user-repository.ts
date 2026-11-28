import { and, asc, eq, inArray } from 'drizzle-orm';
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

  list(options: { roles?: Role[]; includeInactive?: boolean } = {}): Promise<User[]> {
    const conditions = [
      options.roles?.length ? inArray(users.role, options.roles) : undefined,
      options.includeInactive ? undefined : eq(users.active, true),
    ].filter(Boolean);
    return this.db
      .select()
      .from(users)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(users.name));
  }

  async create(user: User): Promise<void> {
    await this.db.insert(users).values(user);
  }

  async update(user: User): Promise<void> {
    const { id, createdAt: _createdAt, ...changes } = user;
    await this.db.update(users).set(changes).where(eq(users.id, id));
  }
}

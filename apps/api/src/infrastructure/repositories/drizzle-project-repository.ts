import { asc, eq } from 'drizzle-orm';
import type { ProjectRepository } from '../../application/ports/repositories.js';
import type { Project } from '../../domain/project/project.js';
import type { Database } from '../db/client.js';
import { projects } from '../db/schema.js';

export class DrizzleProjectRepository implements ProjectRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Project | null> {
    const [row] = await this.db.select().from(projects).where(eq(projects.id, id)).limit(1);
    return row ?? null;
  }

  async findByCode(code: string): Promise<Project | null> {
    const [row] = await this.db.select().from(projects).where(eq(projects.code, code)).limit(1);
    return row ?? null;
  }

  list(options: { activeOnly?: boolean } = {}): Promise<Project[]> {
    return this.db
      .select()
      .from(projects)
      .where(options.activeOnly ? eq(projects.active, true) : undefined)
      .orderBy(asc(projects.name));
  }

  async create(project: Project): Promise<void> {
    await this.db.insert(projects).values(project);
  }

  async update(project: Project): Promise<void> {
    const { id, createdAt: _createdAt, code: _code, ...changes } = project;
    await this.db.update(projects).set(changes).where(eq(projects.id, id));
  }
}

import {
  applyProjectPatch,
  createProject,
  type NewProjectProps,
  type Project,
  type ProjectPatch,
} from '../../domain/project/project.js';
import { ConflictError, NotFoundError } from '../../domain/shared/errors.js';
import type { ProjectRepository, UserProjectsRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator } from '../ports/services.js';
import type { AuditTrail } from '../services/audit-trail.js';
import { authorize } from './authorize.js';

export class ListProjectsUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly userProjects?: UserProjectsRepository,
  ) {}

  async execute(actor: Actor, options: { includeInactive?: boolean } = {}): Promise<Project[]> {
    authorize(actor, 'project:read');
    if (options.includeInactive) authorize(actor, 'project:manage');
    const list = await this.projects.list({ activeOnly: !options.includeInactive });
    if (actor.role === 'cliente' && this.userProjects) {
      const assigned = await this.userProjects.listProjectIds(actor.id);
      if (assigned.length > 0) {
        return list.filter((p) => assigned.includes(p.id));
      }
    }
    return list;
  }
}

export class CreateProjectUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, props: NewProjectProps): Promise<Project> {
    authorize(actor, 'project:create');
    const project = createProject(this.ids.next(), props, this.clock.now());
    if (await this.projects.findByCode(project.code)) {
      throw new ConflictError(`Ya existe un proyecto con código ${project.code}.`);
    }
    await this.projects.create(project);
    await this.audit.record(actor, {
      action: 'project.create',
      entityType: 'project',
      entityId: project.id,
      after: project,
    });
    return project;
  }
}

export class UpdateProjectUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, id: string, patch: ProjectPatch): Promise<Project> {
    authorize(actor, 'project:manage');
    const current = await this.projects.findById(id);
    if (!current) throw new NotFoundError('Proyecto no encontrado.');
    const updated = applyProjectPatch(current, patch);
    await this.projects.update(updated);
    await this.audit.record(actor, {
      action: 'project.update',
      entityType: 'project',
      entityId: id,
      before: current,
      after: updated,
    });
    return updated;
  }
}

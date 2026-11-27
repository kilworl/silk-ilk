import { createProject, type NewProjectProps, type Project } from '../../domain/project/project.js';
import { ConflictError } from '../../domain/shared/errors.js';
import type { ProjectRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator } from '../ports/services.js';
import { authorize } from './authorize.js';

export class ListProjectsUseCase {
  constructor(private readonly projects: ProjectRepository) {}

  execute(actor: Actor): Promise<Project[]> {
    authorize(actor, 'project:read');
    return this.projects.list({ activeOnly: true });
  }
}

export class CreateProjectUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, props: NewProjectProps): Promise<Project> {
    authorize(actor, 'project:create');
    const project = createProject(this.ids.next(), props, this.clock.now());
    if (await this.projects.findByCode(project.code)) {
      throw new ConflictError(`Ya existe un proyecto con código ${project.code}.`);
    }
    await this.projects.create(project);
    return project;
  }
}

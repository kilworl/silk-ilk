import { ASSET_STATUSES, isAssignedStatus, type AssetStatus } from '../asset/asset.js';
import { ValidationError } from '../shared/errors.js';

/**
 * Definición de un tipo de movimiento. Es DATO, no código: la máquina de estados
 * (`planMovement`) se maneja con estas definiciones, ya sean fijas (del sistema)
 * o creadas por el administrador.
 */
export interface MovementTypeDefinition {
  /** UUID para los tipos personalizados; el propio código para los del sistema. */
  id: string;
  /** Identificador estable en minúsculas (`prestamo`, `inspeccion_mensual`). */
  code: string;
  name: string;
  description: string | null;
  /** Estados del activo desde los que se puede registrar. */
  fromStatuses: AssetStatus[];
  /** Estado resultante; `null` = "sin cambio" (el movimiento solo deja registro). */
  toStatus: AssetStatus | null;
  requiresProject: boolean;
  requiresResponsible: boolean;
  requiresPhotos: boolean;
  /** Los del sistema no se editan ni se eliminan. */
  system: boolean;
  active: boolean;
}

export type MovementType = string;

export const MOVEMENT_CODE_PATTERN = /^[a-z][a-z0-9_]{2,39}$/;
const NAME_MIN = 3;
const NAME_MAX = 60;
const DESCRIPTION_MAX = 300;

const builtIn = (
  def: Omit<MovementTypeDefinition, 'id' | 'system' | 'active' | 'description'> & {
    description: string;
  },
): MovementTypeDefinition => ({ ...def, id: def.code, system: true, active: true });

/**
 * Tipos fijos del sistema. Estado "baja" es terminal: ningún tipo sale de él.
 * Mantener sincronizado con el espejo de la web y de la app (ver ADR 009).
 */
export const BUILT_IN_MOVEMENT_TYPES: readonly MovementTypeDefinition[] = [
  builtIn({
    code: 'salida',
    name: 'Salida a obra',
    description: 'Sale de bodega hacia un proyecto con un responsable.',
    fromStatuses: ['disponible'],
    toStatus: 'en_uso',
    requiresProject: true,
    requiresResponsible: true,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'traslado',
    name: 'Traslado',
    description: 'Cambia de proyecto o de responsable sin pasar por bodega.',
    fromStatuses: ['en_uso'],
    toStatus: 'en_uso',
    requiresProject: true,
    requiresResponsible: true,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'devolucion',
    name: 'Devolución a bodega / oficina',
    description: 'Vuelve a bodega u oficina desde obra, préstamo, daño o mantenimiento y queda disponible.',
    fromStatuses: ['en_uso', 'prestado', 'danado', 'mantenimiento'],
    toStatus: 'disponible',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'envio_mantenimiento',
    name: 'Envío a mantenimiento',
    description: 'Se envía a revisión o reparación.',
    fromStatuses: ['disponible', 'en_uso', 'danado'],
    toStatus: 'mantenimiento',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'retorno_mantenimiento',
    name: 'Reparado · Retorno a disponible',
    description: 'Queda reparado o listo tras mantenimiento y vuelve a estar disponible.',
    fromStatuses: ['mantenimiento', 'danado'],
    toStatus: 'disponible',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'prestamo',
    name: 'Préstamo',
    description: 'Se presta a un tercero u otra área; queda un responsable en ILK.',
    fromStatuses: ['disponible'],
    toStatus: 'prestado',
    requiresProject: false,
    requiresResponsible: true,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'reporte_dano',
    name: 'Reportar daño',
    description: 'Se reporta un daño; se exige evidencia fotográfica.',
    fromStatuses: ['disponible', 'en_uso', 'prestado', 'mantenimiento'],
    toStatus: 'danado',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: true,
  }),
  builtIn({
    code: 'reporte_perdida',
    name: 'Reporte de pérdida',
    description: 'Se reporta como perdido o extraviado.',
    fromStatuses: ['disponible', 'en_uso', 'prestado'],
    toStatus: 'perdido',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'recuperacion',
    name: 'Recuperación',
    description: 'Un activo perdido aparece y vuelve a quedar disponible.',
    fromStatuses: ['perdido'],
    toStatus: 'disponible',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'baja',
    name: 'Baja definitiva',
    description: 'Se retira del inventario. No tiene vuelta atrás.',
    fromStatuses: ['disponible', 'mantenimiento', 'danado'],
    toStatus: 'baja',
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: false,
  }),
  builtIn({
    code: 'inspeccion',
    name: 'Revisión / Inspección',
    description: 'Revisión de campo: no cambia el estado, deja fotos y comentarios.',
    fromStatuses: ['disponible', 'en_uso', 'prestado', 'mantenimiento', 'danado'],
    toStatus: null,
    requiresProject: false,
    requiresResponsible: false,
    requiresPhotos: true,
  }),
];

export const BUILT_IN_CODES: readonly string[] = BUILT_IN_MOVEMENT_TYPES.map((t) => t.code);

/** Campos que define el administrador. El código no se puede cambiar después. */
export interface MovementTypeProps {
  name: string;
  description?: string | null;
  fromStatuses: AssetStatus[];
  toStatus: AssetStatus | null;
  requiresProject?: boolean;
  requiresResponsible?: boolean;
  requiresPhotos?: boolean;
}

export interface NewMovementTypeProps extends MovementTypeProps {
  code: string;
}

export type MovementTypePatch = Partial<MovementTypeProps> & { active?: boolean };

/** Reglas de coherencia comunes a crear y editar. */
const validateRules = (def: MovementTypeDefinition): void => {
  if (def.name.length < NAME_MIN || def.name.length > NAME_MAX) {
    throw new ValidationError(`El nombre debe tener entre ${NAME_MIN} y ${NAME_MAX} caracteres.`);
  }
  if (def.description && def.description.length > DESCRIPTION_MAX) {
    throw new ValidationError(`La descripción admite hasta ${DESCRIPTION_MAX} caracteres.`);
  }
  if (def.fromStatuses.length === 0) {
    throw new ValidationError('Indica al menos un estado desde el que aplica.');
  }
  for (const s of [...def.fromStatuses, ...(def.toStatus ? [def.toStatus] : [])]) {
    if (!ASSET_STATUSES.includes(s)) throw new ValidationError(`Estado inválido: ${s}.`);
  }
  if (def.fromStatuses.includes('baja')) {
    throw new ValidationError('Un activo dado de baja no admite más movimientos.');
  }
  if (def.toStatus === 'en_uso' && !(def.requiresProject && def.requiresResponsible)) {
    throw new ValidationError('Dejar el activo "en uso" exige proyecto y responsable.');
  }
  if (def.toStatus === 'prestado' && !def.requiresResponsible) {
    throw new ValidationError('Dejar el activo "prestado" exige un responsable.');
  }
  if (def.toStatus !== null && isAssignedStatus(def.toStatus) === false) {
    // Pasar a un estado "sin dueño" suelta el proyecto: pedirlo no tendría efecto.
    if (def.requiresProject) {
      throw new ValidationError(
        'Pedir proyecto solo tiene sentido si el activo queda en uso o prestado.',
      );
    }
  }
};

const normalizeStatuses = (list: AssetStatus[]): AssetStatus[] =>
  ASSET_STATUSES.filter((s) => list.includes(s));

export const createMovementType = (
  id: string,
  props: NewMovementTypeProps,
): MovementTypeDefinition => {
  const code = props.code.trim().toLowerCase();
  if (!MOVEMENT_CODE_PATTERN.test(code)) {
    throw new ValidationError(
      'El código debe tener 3-40 caracteres: minúsculas, números y guion bajo, empezando por letra.',
    );
  }
  if (BUILT_IN_CODES.includes(code)) {
    throw new ValidationError(`"${code}" es un tipo del sistema; elige otro código.`);
  }
  const def: MovementTypeDefinition = {
    id,
    code,
    name: props.name.trim(),
    description: props.description?.trim() || null,
    fromStatuses: normalizeStatuses(props.fromStatuses),
    toStatus: props.toStatus,
    requiresProject: props.requiresProject ?? false,
    requiresResponsible: props.requiresResponsible ?? false,
    requiresPhotos: props.requiresPhotos ?? false,
    system: false,
    active: true,
  };
  validateRules(def);
  return def;
};

export const applyMovementTypePatch = (
  current: MovementTypeDefinition,
  patch: MovementTypePatch,
): MovementTypeDefinition => {
  if (current.system) throw new ValidationError('Los tipos del sistema no se pueden modificar.');
  const next: MovementTypeDefinition = {
    ...current,
    name: patch.name?.trim() ?? current.name,
    description:
      patch.description !== undefined ? patch.description?.trim() || null : current.description,
    fromStatuses: patch.fromStatuses ? normalizeStatuses(patch.fromStatuses) : current.fromStatuses,
    toStatus: patch.toStatus !== undefined ? patch.toStatus : current.toStatus,
    requiresProject: patch.requiresProject ?? current.requiresProject,
    requiresResponsible: patch.requiresResponsible ?? current.requiresResponsible,
    requiresPhotos: patch.requiresPhotos ?? current.requiresPhotos,
    active: patch.active ?? current.active,
  };
  validateRules(next);
  return next;
};

/** Tipos activos que se pueden registrar sobre un activo en `status`. */
export const allowedMovementTypes = (
  catalog: readonly MovementTypeDefinition[],
  status: AssetStatus,
): MovementTypeDefinition[] => catalog.filter((t) => t.active && t.fromStatuses.includes(status));

export const findMovementType = (
  catalog: readonly MovementTypeDefinition[],
  code: string,
): MovementTypeDefinition | undefined => catalog.find((t) => t.code === code);

/** Evidencia mínima que exige el tipo (se valida con el número de fotos adjuntas). */
export const assertEvidence = (type: MovementTypeDefinition, photoCount: number): void => {
  if (type.requiresPhotos && photoCount === 0) {
    throw new ValidationError(`"${type.name}" exige al menos una foto de evidencia.`);
  }
};

import type { Role } from './user.js';

/**
 * Catálogo único de permisos. El rol es solo la plantilla inicial: el administrador
 * puede activar o quitar cualquiera de estos permisos a cada usuario.
 */
export const PERMISSION_CATALOG = [
  { module: 'Inventario', key: 'asset:read', label: 'Ver inventario' },
  { module: 'Inventario', key: 'asset:create', label: 'Crear y editar activos' },
  { module: 'Inventario', key: 'asset:import', label: 'Carga masiva desde Excel' },
  { module: 'Inventario', key: 'asset:export', label: 'Exportar reportes' },
  {
    module: 'Movimientos',
    key: 'movement:create',
    label: 'Registrar movimientos (salida, traslado, devolución…)',
  },
  { module: 'Movimientos', key: 'movementType:manage', label: 'Configurar tipos de movimiento' },
  { module: 'Proyectos', key: 'project:read', label: 'Ver proyectos y frentes de obra' },
  { module: 'Proyectos', key: 'project:create', label: 'Crear proyectos' },
  { module: 'Proyectos', key: 'project:manage', label: 'Editar y cerrar proyectos' },
  { module: 'Alquileres', key: 'rental:read', label: 'Ver alquileres' },
  { module: 'Alquileres', key: 'rental:manage', label: 'Crear y cerrar alquileres' },
  { module: 'Compras', key: 'purchase:read', label: 'Ver compras' },
  { module: 'Compras', key: 'purchase:manage', label: 'Crear y aprobar compras' },
  { module: 'Materiales', key: 'material:read', label: 'Ver materiales y vencimientos' },
  { module: 'Materiales', key: 'material:manage', label: 'Registrar y ajustar materiales' },
  { module: 'Documentos', key: 'document:read', label: 'Ver documentos e informes' },
  { module: 'Documentos', key: 'document:manage', label: 'Subir documentos e informes OCR' },
  { module: 'Logística GPS', key: 'dispatch:create', label: 'Crear despachos y asignar conductor' },
  {
    module: 'Logística GPS',
    key: 'dispatch:monitor',
    label: 'Ver todos los despachos y su ruta en vivo',
  },
  {
    module: 'Logística GPS',
    key: 'dispatch:drive',
    label: 'Ser conductor: check-in, GPS y entrega de sus despachos',
  },
  { module: 'Alertas', key: 'alert:read', label: 'Ver alertas' },
  { module: 'Alertas', key: 'alert:configure', label: 'Configurar alertas' },
  { module: 'Usuarios', key: 'user:read', label: 'Ver usuarios' },
  { module: 'Usuarios', key: 'user:manage', label: 'Crear usuarios y asignar permisos' },
  { module: 'Auditoría', key: 'audit:read', label: 'Ver bitácora de auditoría' },
] as const;

export type Permission = (typeof PERMISSION_CATALOG)[number]['key'];

export const ALL_PERMISSIONS: readonly Permission[] = PERMISSION_CATALOG.map((p) => p.key);

const ALL_PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

export const isPermission = (value: string): value is Permission => ALL_PERMISSION_SET.has(value);

/**
 * Plantilla de permisos por rol.
 * - admin: todo.
 * - bodega: inventario, movimientos, operaciones y logística.
 * - campo: consulta y registra desde obra; conduce sus despachos.
 * - cliente: solo lectura de lo que ocurre en sus proyectos.
 */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ALL_PERMISSIONS,
  bodega: [
    'asset:read',
    'asset:create',
    'asset:import',
    'asset:export',
    'movement:create',
    'project:read',
    'rental:read',
    'rental:manage',
    'purchase:read',
    'purchase:manage',
    'material:read',
    'material:manage',
    'document:read',
    'document:manage',
    'dispatch:create',
    'dispatch:monitor',
    'dispatch:drive',
    'alert:read',
    'alert:configure',
    'user:read',
  ],
  campo: [
    'asset:read',
    'movement:create',
    'project:read',
    'rental:read',
    'material:read',
    'document:read',
    'dispatch:create',
    'dispatch:drive',
    'user:read',
  ],
  cliente: ['asset:read', 'asset:export', 'project:read', 'document:read'],
};

/** Permisos efectivos: los personalizados del usuario o, si no tiene, los de su rol. */
export const effectivePermissions = (
  role: Role,
  custom: readonly string[] | null | undefined,
): Permission[] =>
  custom ? ALL_PERMISSIONS.filter((p) => custom.includes(p)) : [...ROLE_PERMISSIONS[role]];

export const can = (role: Role, permission: Permission): boolean =>
  ROLE_PERMISSIONS[role].includes(permission);

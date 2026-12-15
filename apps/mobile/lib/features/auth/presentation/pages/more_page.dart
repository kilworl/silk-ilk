import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../domain/entities/user.dart';
import '../controllers/auth_controller.dart';

/// "Más": centro de módulos y administración (paridad con la web) + cuenta.
class MorePage extends ConsumerWidget {
  const MorePage({super.key});

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('¿Cerrar sesión?'),
        content: const Text('Tendrás que volver a escribir tu correo y contraseña para entrar.'),
        actions: [
          TextButton(
            style: TextButton.styleFrom(minimumSize: const Size(88, 44)),
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.danger,
              minimumSize: const Size(120, 44),
            ),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Cerrar sesión'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await ref.read(authControllerProvider.notifier).logout();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).value?.user;
    final perms = ref.watch(myPermissionsProvider).value ?? {...?user?.permissions};
    final isAdmin = user?.role == Role.admin;

    bool can(String permission) => isAdmin || perms.contains(permission);
    bool hasAny(Iterable<String> permissions) => isAdmin || permissions.any(perms.contains);

    final canMovements = hasAny(const ['asset:read', 'movement:create']);
    final canAlerts = can('alert:read');
    final canOperations = hasAny(const [
      'rental:read',
      'purchase:read',
      'material:read',
      'document:read',
    ]);
    final canTracking = hasAny(const [
      'dispatch:create',
      'dispatch:monitor',
      'dispatch:drive',
    ]);
    final canCreateAsset = can('asset:create');
    final canProjects = can('project:read');
    final canMovementTypes = can('movementType:manage');
    final canUsers = hasAny(const ['user:read', 'user:manage']);
    final canAudit = can('audit:read');

    final operationItems = <_MenuEntry>[
      if (canMovements)
        const _MenuEntry(
          icon: LucideIcons.fileText,
          color: SilkColors.primary,
          title: 'Reportes y observaciones',
          subtitle: 'Todos los movimientos, notas de campo y fotos',
          route: '/movements',
        ),
      if (canAlerts)
        const _MenuEntry(
          icon: LucideIcons.triangleAlert,
          color: SilkColors.warning,
          title: 'Alertas operativas',
          subtitle: 'Sin devolver, uso y mantenimiento prolongado',
          route: '/alerts',
        ),
      if (canOperations)
        const _MenuEntry(
          icon: LucideIcons.layers,
          color: Color(0xFF7C3AED),
          title: 'Operaciones ILK',
          subtitle: 'Alquileres, compras con firma, materiales y actas',
          route: '/operaciones',
        ),
      if (canTracking)
        const _MenuEntry(
          icon: LucideIcons.navigation,
          color: SilkColors.success,
          title: 'Despachos y GPS',
          subtitle: 'Mapa en vivo y rutas activas',
          route: '/tracking',
        ),
    ];

    final catalogItems = <_MenuEntry>[
      if (canCreateAsset)
        const _MenuEntry(
          icon: LucideIcons.plusCircle,
          color: SilkColors.primary,
          title: 'Nuevo activo + QR',
          subtitle: 'Registrar herramienta, equipo o andamio y generar QR',
          route: '/assets/new',
        ),
      if (canProjects)
        const _MenuEntry(
          icon: LucideIcons.folderKanban,
          color: Color(0xFF0284C7),
          title: 'Proyectos y obras',
          subtitle: 'Ver y administrar frentes de obra activos',
          route: '/projects',
        ),
      if (canMovementTypes)
        const _MenuEntry(
          icon: LucideIcons.slidersHorizontal,
          color: Color(0xFF7C3AED),
          title: 'Tipos de movimiento',
          subtitle: 'Configurar entradas, salidas y reglas de campo',
          route: '/movement-types',
        ),
    ];

    final securityItems = <_MenuEntry>[
      if (canUsers)
        const _MenuEntry(
          icon: LucideIcons.users,
          color: SilkColors.primary,
          title: 'Usuarios y permisos',
          subtitle: 'Crear cuentas y asignar permisos por usuario',
          route: '/users',
        ),
      if (canAudit)
        const _MenuEntry(
          icon: LucideIcons.shieldCheck,
          color: Color(0xFF475569),
          title: 'Auditoría',
          subtitle: 'Bitácora de cambios, movimientos y seguridad',
          route: '/audit',
        ),
    ];

    final roleLabel = user?.role.label ?? 'Sin asignar';
    final permissionPillLabel = isAdmin
        ? '$roleLabel · Acceso total'
        : '$roleLabel · ${perms.length} ${perms.length == 1 ? 'permiso activo' : 'permisos activos'}';

    return Scaffold(
      appBar: AppBar(title: const Text('Panel y cuenta')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
        children: [
          SilkCard(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 26,
                  backgroundColor: SilkColors.primary,
                  child: Text(
                    (user?.name.isNotEmpty ?? false) ? user!.name[0].toUpperCase() : '?',
                    style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.name ?? 'Usuario',
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                      ),
                      Text(user?.email ?? '', style: const TextStyle(color: SilkColors.muted)),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: SilkColors.primary.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(LucideIcons.shieldCheck, size: 14, color: SilkColors.primary),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                permissionPillLabel,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: SilkColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          if (operationItems.isNotEmpty) ...[
            const SizedBox(height: 20),
            const _SectionHeader('Operación y reportes'),
            const SizedBox(height: 8),
            _MenuGroup(items: operationItems),
          ],
          if (catalogItems.isNotEmpty) ...[
            const SizedBox(height: 20),
            const _SectionHeader('Gestión y catálogos'),
            const SizedBox(height: 8),
            _MenuGroup(items: catalogItems),
          ],
          if (securityItems.isNotEmpty) ...[
            const SizedBox(height: 20),
            const _SectionHeader('Administración'),
            const SizedBox(height: 8),
            _MenuGroup(items: securityItems),
          ],
          const SizedBox(height: 20),
          const _SectionHeader('Sesión'),
          const SizedBox(height: 8),
          SilkCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                const ListTile(
                  leading: Icon(Icons.verified_user_outlined, color: SilkColors.primary),
                  title: Text('Aplicación SILK'),
                  subtitle: Text('Control de herramientas y andamios · ILK Ingeniería'),
                ),
                const Divider(height: 1),
                ListTile(
                  key: const Key('logout'),
                  minVerticalPadding: 14,
                  leading: const Icon(Icons.logout, color: SilkColors.danger),
                  title: const Text(
                    'Cerrar sesión',
                    style: TextStyle(color: SilkColors.danger, fontWeight: FontWeight.w600),
                  ),
                  subtitle: const Text('Salir de esta cuenta en este celular'),
                  onTap: () => _confirmLogout(context, ref),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader(this.title);

  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(left: 4),
    child: Text(
      title.toUpperCase(),
      style: const TextStyle(
        fontSize: 11.5,
        fontWeight: FontWeight.w800,
        letterSpacing: 0.7,
        color: SilkColors.muted,
      ),
    ),
  );
}

class _MenuEntry {
  const _MenuEntry({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    required this.route,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final String route;
}

class _MenuGroup extends StatelessWidget {
  const _MenuGroup({required this.items});

  final List<_MenuEntry> items;

  @override
  Widget build(BuildContext context) => SilkCard(
    padding: EdgeInsets.zero,
    child: Column(
      children: [
        for (var i = 0; i < items.length; i++) ...[
          if (i > 0) const Divider(height: 1),
          ListTile(
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
            leading: Container(
              padding: const EdgeInsets.all(9),
              decoration: BoxDecoration(
                color: items[i].color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(items[i].icon, color: items[i].color, size: 20),
            ),
            title: Text(items[i].title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            subtitle: Text(items[i].subtitle, style: const TextStyle(fontSize: 12.5, color: SilkColors.muted)),
            trailing: const Icon(LucideIcons.chevronRight, size: 18, color: SilkColors.muted),
            onTap: () => context.push(items[i].route),
          ),
        ],
      ],
    ),
  );
}

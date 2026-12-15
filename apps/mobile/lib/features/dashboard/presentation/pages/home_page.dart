import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:skeletonizer/skeletonizer.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/silk_tokens.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../../auth/domain/entities/user.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../movements/presentation/controllers/movement_providers.dart';
import '../../../notifications/presentation/widgets/notifications_bell_button.dart';
import '../../domain/entities/dashboard_summary.dart';
import '../controllers/dashboard_providers.dart';

/// Inicio limpio y guiado: notificaciones en vivo, acciones rápidas 2x2 y resumen operativo.
class HomePage extends ConsumerWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).value?.user;
    final online = ref.watch(onlineStatusProvider).value ?? true;
    final summary = ref.watch(dashboardProvider);
    final sync = ref.watch(syncControllerProvider);

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => ref.refresh(dashboardProvider.future),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
            children: [
              Row(
                children: [
                  const SilkLogo(size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hola, ${user?.name.split(' ').first ?? ''}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                        ),
                        const Text(
                          'SILK · Gestión de Activos',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 12, color: SilkColors.muted),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  const NotificationsBellButton(),
                  if (user != null) ...[
                    const SizedBox(width: 8),
                    _RoleLabel(
                      label: user.role.label,
                      onTap: () => _showAccountSheet(
                        context,
                        name: user.name,
                        roleLabel: user.role.label,
                        online: online,
                        pendingSync: sync.pendingCount,
                      ),
                    ),
                  ],
                ],
              ).animate().fadeIn(duration: 260.ms).slideY(begin: -0.05, end: 0, curve: Curves.easeOutCubic),
              const SizedBox(height: 16),
              if (!online) ...[
                const _OfflineBanner().animate().fadeIn(duration: 240.ms).slideY(begin: -0.08, end: 0),
                const SizedBox(height: 14),
              ],
              const Text(
                '¿Qué necesitas hacer hoy?',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: SilkColors.ink),
              ),
              const SizedBox(height: 4),
              const Text(
                'Toca una opción para empezar rápido.',
                style: TextStyle(fontSize: 13, color: SilkColors.muted),
              ),
              const SizedBox(height: 12),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-scan'),
                        icon: LucideIcons.scanLine,
                        color: SilkColors.primary,
                        title: 'Escanear QR',
                        subtitle: 'Entrada o salida rápida',
                        highlighted: true,
                        onTap: () => context.push('/scan'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-tracking'),
                        icon: LucideIcons.navigation,
                        color: SilkColors.success,
                        title: 'Despachos y GPS',
                        subtitle: 'Comparte ruta en vivo',
                        onTap: () => context.push('/tracking'),
                      ),
                    ),
                  ],
                ),
              ).animate().fadeIn(delay: 60.ms, duration: 260.ms).slideY(begin: 0.04, end: 0),
              const SizedBox(height: 12),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-operations'),
                        icon: LucideIcons.layers,
                        color: const Color(0xFF7C3AED),
                        title: 'Operaciones ILK',
                        subtitle: _operationsSubtitle(user?.role),
                        onTap: () => context.push('/operaciones'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-assets'),
                        icon: LucideIcons.boxes,
                        color: SilkColors.orange,
                        title: 'Inventario',
                        subtitle: 'Ver equipos y estado',
                        onTap: () => context.go('/assets'),
                      ),
                    ),
                  ],
                ),
              ).animate().fadeIn(delay: 100.ms, duration: 260.ms).slideY(begin: 0.04, end: 0),
              const SizedBox(height: 12),
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-movements'),
                        icon: LucideIcons.fileText,
                        color: const Color(0xFF0284C7),
                        title: 'Reportes y obs.',
                        subtitle: 'Movimientos y notas',
                        onTap: () => context.push('/movements'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _QuickActionCard(
                        key: const Key('home-alerts'),
                        icon: (user?.role == Role.admin || user?.role == Role.bodega)
                            ? LucideIcons.triangleAlert
                            : LucideIcons.folderKanban,
                        color: (user?.role == Role.admin || user?.role == Role.bodega)
                            ? SilkColors.warning
                            : SilkColors.primary,
                        title: (user?.role == Role.admin || user?.role == Role.bodega)
                            ? 'Alertas'
                            : 'Proyectos',
                        subtitle: (user?.role == Role.admin || user?.role == Role.bodega)
                            ? 'Sin devolver y demoras'
                            : 'Frentes de obra activos',
                        onTap: () => context.push(
                          (user?.role == Role.admin || user?.role == Role.bodega) ? '/alerts' : '/projects',
                        ),
                      ),
                    ),
                  ],
                ),
              ).animate().fadeIn(delay: 120.ms, duration: 260.ms).slideY(begin: 0.04, end: 0),
              const SizedBox(height: 16),
              TextField(
                key: const Key('home-search'),
                textInputAction: TextInputAction.search,
                decoration: const InputDecoration(
                  prefixIcon: Icon(LucideIcons.search, size: 18),
                  hintText: 'Buscar activo por código, nombre o marca',
                ),
                onSubmitted: (text) {
                  ref.read(inventoryFilterProvider.notifier).setSearch(text);
                  context.go('/assets');
                },
              ).animate().fadeIn(delay: 130.ms, duration: 260.ms),
              const SizedBox(height: 18),
              summary.when(
                loading: () => Skeletonizer(
                  enabled: true,
                  child: _Summary(
                    summary: DashboardSummary(
                      totalAssets: 128,
                      movementsToday: 14,
                      fetchedAt: DateTime.now(),
                      fromCache: false,
                      alerts: const {
                        AlertKind.sinDevolver: 3,
                        AlertKind.usoProlongado: 2,
                        AlertKind.mantenimientoProlongado: 1,
                      },
                    ),
                    pendingSync: 0,
                  ),
                ),
                error: (e, _) => SilkCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        humanizeError(
                          e,
                          fallback: 'No pudimos cargar el resumen ahora. Revisa tu señal e intenta de nuevo.',
                        ),
                        style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(minimumSize: const Size(0, 44)),
                        onPressed: () => ref.invalidate(dashboardProvider),
                        icon: const Icon(LucideIcons.refreshCw, size: 16),
                        label: const Text('Reintentar'),
                      ),
                    ],
                  ),
                ),
                data: (s) => _Summary(summary: s, pendingSync: sync.pendingCount),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _operationsSubtitle(Role? role) => switch (role) {
    Role.admin || Role.bodega => 'Compras, alquileres y actas',
    Role.campo => 'Firmar compras y sobrantes',
    Role.cliente => 'Avance y actas de obra',
    null => 'Compras, alquileres y actas',
  };

  void _showAccountSheet(
    BuildContext context, {
    required String name,
    required String roleLabel,
    required bool online,
    required int pendingSync,
  }) {
    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const SilkLogo(size: 44),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                      Text(
                        'Rol activo: $roleLabel',
                        style: const TextStyle(color: SilkColors.muted, fontSize: 13),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: (online ? SilkColors.success : SilkColors.warning).withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    online ? 'Con señal' : 'Sin señal',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: online ? SilkColors.success : const Color(0xFFB45309),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            ListTile(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              tileColor: SilkColors.background,
              leading: const Icon(LucideIcons.scanLine, color: SilkColors.primary),
              title: const Text('Escanear activo QR', style: TextStyle(fontWeight: FontWeight.w600)),
              trailing: const Icon(LucideIcons.chevronRight, size: 18),
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.push('/scan');
              },
            ),
            const SizedBox(height: 8),
            ListTile(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              tileColor: SilkColors.background,
              leading: const Icon(LucideIcons.refreshCw, color: SilkColors.primary),
              title: Text(
                pendingSync > 0 ? 'Envíos pendientes ($pendingSync)' : 'Envíos pendientes',
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
              trailing: const Icon(LucideIcons.chevronRight, size: 18),
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.go('/sync');
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _QuickActionCard extends StatelessWidget {
  const _QuickActionCard({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.highlighted = false,
    super.key,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool highlighted;

  @override
  Widget build(BuildContext context) {
    final bgColor = highlighted ? SilkColors.primary : SilkColors.surface;
    final titleColor = highlighted ? Colors.white : SilkColors.ink;
    final subColor = highlighted ? Colors.white.withValues(alpha: 0.85) : SilkColors.muted;
    final iconBg = highlighted ? Colors.white.withValues(alpha: 0.18) : color.withValues(alpha: 0.12);
    final iconColor = highlighted ? Colors.white : color;

    return Container(
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(20),
        border: highlighted ? null : Border.all(color: SilkColors.border.withValues(alpha: 0.8)),
        boxShadow: SilkTokens.softShadow,
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(20),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(14)),
                  child: Icon(icon, color: iconColor, size: 22),
                ),
                const SizedBox(height: 12),
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: titleColor),
                ),
                const SizedBox(height: 3),
                Text(
                  subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12, color: subColor, height: 1.25),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RoleLabel extends StatelessWidget {
  const _RoleLabel({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: 'Rol de tu cuenta',
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        constraints: const BoxConstraints(minHeight: 44),
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: SilkColors.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(LucideIcons.shieldCheck, size: 15, color: SilkColors.primary),
            const SizedBox(width: 5),
            Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
            const SizedBox(width: 2),
            const Icon(LucideIcons.chevronDown, size: 15, color: SilkColors.muted),
          ],
        ),
      ),
    ),
  );
}

class _OfflineBanner extends StatelessWidget {
  const _OfflineBanner();

  @override
  Widget build(BuildContext context) => Container(
    key: const Key('offline-banner'),
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: SilkColors.warningSoft,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: SilkColors.warning.withValues(alpha: 0.5)),
    ),
    child: const Row(
      children: [
        Icon(LucideIcons.wifiOff, color: Color(0xFFB45309), size: 20),
        SizedBox(width: 12),
        Expanded(
          child: Text(
            'Sin señal: puedes seguir trabajando. Todo se guardará en tu celular y se enviará solo al volver el internet.',
            style: TextStyle(color: Color(0xFF92400E), fontWeight: FontWeight.w600),
          ),
        ),
      ],
    ),
  );
}

class _Summary extends StatelessWidget {
  const _Summary({required this.summary, required this.pendingSync});

  final DashboardSummary summary;
  final int pendingSync;

  @override
  Widget build(BuildContext context) {
    final alerts = summary.alerts;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: _Kpi(
                label: 'Total activos',
                value: summary.totalAssets,
                icon: LucideIcons.boxes,
                color: SilkColors.primary,
              ).animate().fadeIn(delay: 140.ms, duration: 300.ms).slideY(begin: 0.08, end: 0),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _Kpi(
                label: 'Movimientos hoy',
                value: summary.movementsToday,
                icon: LucideIcons.arrowUpDown,
                color: const Color(0xFF8B5CF6),
              ).animate().fadeIn(delay: 200.ms, duration: 300.ms).slideY(begin: 0.08, end: 0),
            ),
          ],
        ),
        if (summary.fromCache)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              'Datos guardados el ${formatDateTime(summary.fetchedAt)}',
              style: const TextStyle(color: SilkColors.muted, fontSize: 12),
            ),
          ),
        const SizedBox(height: 20),
        const Text(
          'Tareas pendientes / alertas',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 10),
        SilkCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            children: [
              if (pendingSync > 0)
                _TaskTile(
                  color: SilkColors.primary,
                  icon: LucideIcons.cloudUpload,
                  label: 'Movimientos sin enviar',
                  count: pendingSync,
                  onTap: () => context.go('/sync'),
                ),
              if (alerts != null) ...[
                _TaskTile(
                  color: SilkTokens.alertSinDevolver,
                  icon: LucideIcons.triangleAlert,
                  label: AlertKind.sinDevolver.label,
                  count: alerts[AlertKind.sinDevolver] ?? 0,
                ),
                _TaskTile(
                  color: SilkTokens.alertUsoProlongado,
                  icon: LucideIcons.clock,
                  label: AlertKind.usoProlongado.label,
                  count: alerts[AlertKind.usoProlongado] ?? 0,
                ),
                _TaskTile(
                  color: SilkTokens.alertMantenimiento,
                  icon: LucideIcons.wrench,
                  label: AlertKind.mantenimientoProlongado.label,
                  count: alerts[AlertKind.mantenimientoProlongado] ?? 0,
                ),
              ] else if (pendingSync == 0)
                const ListTile(
                  leading: Icon(LucideIcons.circleCheck, color: SilkColors.success),
                  title: Text('Sin tareas pendientes'),
                ),
            ],
          ),
        ).animate().fadeIn(delay: 260.ms, duration: 320.ms).slideY(begin: 0.06, end: 0),
      ],
    );
  }
}

class _Kpi extends StatelessWidget {
  const _Kpi({required this.label, required this.value, required this.icon, required this.color});

  final String label;
  final int value;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) => SilkCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: color, size: 22),
        ),
        const SizedBox(height: 12),
        Text('$value', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
        Text(label, style: const TextStyle(color: SilkColors.muted)),
      ],
    ),
  );
}

class _TaskTile extends StatelessWidget {
  const _TaskTile({
    required this.color,
    required this.icon,
    required this.label,
    required this.count,
    this.onTap,
  });

  final Color color;
  final IconData icon;
  final String label;
  final int count;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => ListTile(
    onTap: onTap,
    leading: Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Icon(icon, color: color, size: 20),
    ),
    title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
    trailing: Container(
      constraints: const BoxConstraints(minWidth: 32),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: count > 0 ? color : SilkColors.border,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        '$count',
        textAlign: TextAlign.center,
        style: TextStyle(color: count > 0 ? Colors.white : SilkColors.muted, fontWeight: FontWeight.w700),
      ),
    ),
  );
}

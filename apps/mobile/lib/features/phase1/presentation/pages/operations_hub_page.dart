import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/domain/entities/user.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/phase1_repository.dart';
import '../widgets/mobile_signature_pad.dart';

enum _OpsTabKind {
  rentals('Alquileres', LucideIcons.clock),
  purchases('Compras + Firma', LucideIcons.clipboardCheck),
  materials('Materiales', LucideIcons.package),
  documents('Proyectos/Actas', LucideIcons.folderKanban);

  const _OpsTabKind(this.label, this.icon);

  final String label;
  final IconData icon;
}

List<_OpsTabKind> _tabsForRole(Role role) => switch (role) {
  Role.admin || Role.bodega => const [
    _OpsTabKind.rentals,
    _OpsTabKind.purchases,
    _OpsTabKind.materials,
    _OpsTabKind.documents,
  ],
  Role.campo => const [_OpsTabKind.purchases, _OpsTabKind.materials, _OpsTabKind.rentals],
  Role.cliente => const [_OpsTabKind.documents, _OpsTabKind.rentals],
};

bool _canWriteRentals(Role role) => role == Role.admin || role == Role.bodega;
bool _canWritePurchases(Role role) => role == Role.admin || role == Role.bodega || role == Role.campo;
bool _canWriteMaterials(Role role) => role == Role.admin || role == Role.bodega || role == Role.campo;

final _copFormat = NumberFormat.currency(locale: 'es_CO', symbol: r'$', decimalDigits: 0);

/// Hub de Operaciones ILK (Fase 1) con control de acceso por rol y conmutador multi-tenant.
class OperationsHubPage extends ConsumerStatefulWidget {
  const OperationsHubPage({super.key});

  @override
  ConsumerState<OperationsHubPage> createState() => _OperationsHubPageState();
}

class _OperationsHubPageState extends ConsumerState<OperationsHubPage> with TickerProviderStateMixin {
  String _tenantId = Phase1Tenant.ilk.id;
  late Role _currentRole;
  late List<_OpsTabKind> _tabs;
  late TabController _tabController;

  List<Phase1Rental> _rentals = const [];
  List<Phase1PurchaseOrder> _purchases = const [];
  List<Phase1MaterialBatch> _materials = const [];
  List<Phase1ProjectDoc> _documents = const [];

  bool _loadingRentals = false;
  bool _loadingPurchases = false;
  bool _loadingMaterials = false;
  bool _loadingDocuments = false;

  String? _rentalsError;
  String? _purchasesError;
  String? _materialsError;
  String? _documentsError;

  final Set<String> _busyIds = <String>{};

  @override
  void initState() {
    super.initState();
    _currentRole = ref.read(authControllerProvider).value?.user.role ?? Role.cliente;
    _tabs = _tabsForRole(_currentRole);
    _tabController = TabController(length: _tabs.length, vsync: this);
    unawaited(_loadAllForRole());
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  void _syncRoleIfNeeded(Role role) {
    if (role == _currentRole) return;
    _currentRole = role;
    final nextTabs = _tabsForRole(role);
    _tabs = nextTabs;
    _tabController.dispose();
    _tabController = TabController(length: _tabs.length, vsync: this);
    if (role != Role.admin) {
      _tenantId = Phase1Tenant.ilk.id;
    }
    unawaited(_loadAllForRole());
  }

  Future<void> _loadAllForRole() async {
    final tasks = <Future<void>>[];
    if (_tabs.contains(_OpsTabKind.rentals)) tasks.add(_loadRentals());
    if (_tabs.contains(_OpsTabKind.purchases)) tasks.add(_loadPurchases());
    if (_tabs.contains(_OpsTabKind.materials)) tasks.add(_loadMaterials());
    if (_tabs.contains(_OpsTabKind.documents)) tasks.add(_loadDocuments());
    await Future.wait(tasks);
  }

  Future<void> _switchTenant(String tenantId) async {
    if (_tenantId == tenantId) return;
    setState(() => _tenantId = tenantId);
    await _loadAllForRole();
  }

  Future<void> _loadRentals() async {
    setState(() {
      _loadingRentals = true;
      _rentalsError = null;
    });
    try {
      final items = await ref.read(phase1RepositoryProvider).listRentals(tenantId: _tenantId);
      if (!mounted) return;
      setState(() {
        _rentals = items;
        _loadingRentals = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _rentalsError = e.toString();
        _loadingRentals = false;
      });
    }
  }

  Future<void> _loadPurchases() async {
    setState(() {
      _loadingPurchases = true;
      _purchasesError = null;
    });
    try {
      final items = await ref.read(phase1RepositoryProvider).listPurchases(tenantId: _tenantId);
      if (!mounted) return;
      setState(() {
        _purchases = items;
        _loadingPurchases = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _purchasesError = e.toString();
        _loadingPurchases = false;
      });
    }
  }

  Future<void> _loadMaterials() async {
    setState(() {
      _loadingMaterials = true;
      _materialsError = null;
    });
    try {
      final items = await ref.read(phase1RepositoryProvider).listMaterials(tenantId: _tenantId);
      if (!mounted) return;
      setState(() {
        _materials = items;
        _loadingMaterials = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _materialsError = e.toString();
        _loadingMaterials = false;
      });
    }
  }

  Future<void> _loadDocuments() async {
    setState(() {
      _loadingDocuments = true;
      _documentsError = null;
    });
    try {
      final items = await ref.read(phase1RepositoryProvider).listDocuments(tenantId: _tenantId);
      if (!mounted) return;
      setState(() {
        _documents = items;
        _loadingDocuments = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _documentsError = e.toString();
        _loadingDocuments = false;
      });
    }
  }

  Future<void> _updateRentalStatus(
    Phase1Rental rental, {
    required String status,
    bool markReturned = false,
  }) async {
    setState(() => _busyIds.add(rental.id));
    try {
      final updated = await ref
          .read(phase1RepositoryProvider)
          .updateRental(
            rental.id,
            tenantId: _tenantId,
            status: status,
            returnedAt: markReturned ? DateTime.now() : null,
          );
      if (!mounted) return;
      setState(() {
        _rentals = [for (final item in _rentals) item.id == rental.id ? updated : item];
      });
      _showSnack(
        markReturned
            ? 'Equipo ${rental.assetCode} marcado como devuelto.'
            : 'Estado de ${rental.assetCode} actualizado a $status.',
      );
    } catch (e) {
      _showSnack(
        humanizeError(e, fallback: 'No pudimos actualizar el alquiler. Intenta de nuevo.'),
        isError: true,
      );
    } finally {
      if (mounted) setState(() => _busyIds.remove(rental.id));
    }
  }

  Future<void> _openPurchaseReceptionSheet(Phase1PurchaseOrder order, String defaultReceiverName) async {
    final result = await showModalBottomSheet<Phase1PurchaseOrder>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _PurchaseReceptionSheet(
        order: order,
        tenantId: _tenantId,
        defaultReceiverName: defaultReceiverName,
      ),
    );
    if (result == null || !mounted) return;
    setState(() {
      _purchases = [for (final item in _purchases) item.id == result.id ? result : item];
    });
    _showSnack('Recepción de ${result.orderNumber} guardada con firma digital.');
  }

  Future<void> _openMaterialLeftoverSheet(Phase1MaterialBatch batch) async {
    final result = await showModalBottomSheet<Phase1MaterialBatch>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _MaterialLeftoverSheet(batch: batch, tenantId: _tenantId),
    );
    if (result == null || !mounted) return;
    setState(() {
      _materials = [for (final item in _materials) item.id == result.id ? result : item];
    });
    _showSnack('Sobrante de ${result.materialName} actualizado.');
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: isError ? SilkColors.danger : SilkColors.ink,
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authControllerProvider).value?.user;
    final role = user?.role ?? Role.cliente;
    _syncRoleIfNeeded(role);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Operaciones ILK'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: _RoleBadge(role: role),
          ),
        ],
        bottom: PreferredSize(
          preferredSize: Size.fromHeight(role == Role.admin ? 104 : 52),
          child: Column(
            children: [
              if (role == Role.admin)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: _TenantSwitcher(selectedTenantId: _tenantId, onChanged: _switchTenant),
                ),
              TabBar(
                controller: _tabController,
                isScrollable: _tabs.length > 2,
                tabAlignment: _tabs.length > 2 ? TabAlignment.start : TabAlignment.fill,
                indicatorColor: SilkColors.primary,
                labelColor: SilkColors.primary,
                unselectedLabelColor: SilkColors.muted,
                labelStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                tabs: [
                  for (final tab in _tabs)
                    Tab(
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [Icon(tab.icon, size: 16), const SizedBox(width: 6), Text(tab.label)],
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          for (final tab in _tabs)
            switch (tab) {
              _OpsTabKind.rentals => _RentalsTab(
                rentals: _rentals,
                loading: _loadingRentals,
                error: _rentalsError,
                canWrite: _canWriteRentals(role),
                busyIds: _busyIds,
                onRefresh: _loadRentals,
                onStandby: (r) => _updateRentalStatus(r, status: r.isStandby ? 'activo' : 'standby'),
                onReturn: (r) => _updateRentalStatus(r, status: 'devuelto', markReturned: true),
              ),
              _OpsTabKind.purchases => _PurchasesTab(
                purchases: _purchases,
                loading: _loadingPurchases,
                error: _purchasesError,
                canWrite: _canWritePurchases(role),
                onRefresh: _loadPurchases,
                onReceiveAndSign: (order) => _openPurchaseReceptionSheet(order, user?.name ?? ''),
              ),
              _OpsTabKind.materials => _MaterialsTab(
                materials: _materials,
                loading: _loadingMaterials,
                error: _materialsError,
                canWrite: _canWriteMaterials(role),
                onRefresh: _loadMaterials,
                onEditLeftover: _openMaterialLeftoverSheet,
              ),
              _OpsTabKind.documents => _DocumentsTab(
                documents: _documents,
                loading: _loadingDocuments,
                error: _documentsError,
                isReadOnly: role == Role.cliente,
                onRefresh: _loadDocuments,
              ),
            },
        ],
      ),
    );
  }
}

class _RoleBadge extends StatelessWidget {
  const _RoleBadge({required this.role});

  final Role role;

  @override
  Widget build(BuildContext context) {
    final color = switch (role) {
      Role.admin => SilkColors.primary,
      Role.bodega => const Color(0xFF7C3AED),
      Role.campo => SilkColors.orange,
      Role.cliente => SilkColors.success,
    };
    return Container(
      key: const Key('ops-role-badge'),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(LucideIcons.shieldCheck, size: 14, color: color),
          const SizedBox(width: 5),
          Text(
            role.label,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: color),
          ),
        ],
      ),
    );
  }
}

class _TenantSwitcher extends StatelessWidget {
  const _TenantSwitcher({required this.selectedTenantId, required this.onChanged});

  final String selectedTenantId;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      key: const Key('ops-tenant-switcher'),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: SilkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SilkColors.border),
      ),
      child: Row(
        children: [
          for (final tenant in Phase1Tenant.all)
            Expanded(
              child: GestureDetector(
                onTap: () => onChanged(tenant.id),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
                  decoration: BoxDecoration(
                    color: selectedTenantId == tenant.id ? SilkColors.primary : Colors.transparent,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        LucideIcons.building2,
                        size: 14,
                        color: selectedTenantId == tenant.id ? Colors.white : SilkColors.muted,
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          tenant.name,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: selectedTenantId == tenant.id ? Colors.white : SilkColors.ink,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _RentalsTab extends StatelessWidget {
  const _RentalsTab({
    required this.rentals,
    required this.loading,
    required this.error,
    required this.canWrite,
    required this.busyIds,
    required this.onRefresh,
    required this.onStandby,
    required this.onReturn,
  });

  final List<Phase1Rental> rentals;
  final bool loading;
  final String? error;
  final bool canWrite;
  final Set<String> busyIds;
  final Future<void> Function() onRefresh;
  final ValueChanged<Phase1Rental> onStandby;
  final ValueChanged<Phase1Rental> onReturn;

  @override
  Widget build(BuildContext context) {
    if (loading && rentals.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (error != null && rentals.isEmpty) {
      return _ErrorState(message: error!, onRetry: onRefresh);
    }

    final activeCount = rentals.where((r) => !r.isReturned).length;
    final alertCount = rentals.where((r) => r.effectiveAlertLevel != 'ok').length;
    final totalCost = rentals.fold<double>(0, (sum, r) => sum + r.effectiveCost);

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          _GuidedHintBanner(
            text: canWrite
                ? 'Paso 1: Revisa las horas · Paso 2: Usa Standby o toca Devolver'
                : 'Consulta tiempos de alquiler y alertas activas en obra',
          ),
          if (!canWrite)
            const _ReadOnlyBanner(
              text: 'Vista de consulta y alertas de sobreuso. Solo Admin y Bodega pueden devolver equipos.',
            ),
          Row(
            children: [
              Expanded(
                child: _MiniKpi(label: 'Activos', value: '$activeCount', color: SilkColors.primary),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MiniKpi(label: 'Alertas', value: '$alertCount', color: SilkColors.danger),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MiniKpi(
                  label: 'Costo est.',
                  value: _copFormat.format(totalCost),
                  color: SilkColors.success,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (rentals.isEmpty)
            const _EmptyState(
              icon: LucideIcons.clock,
              title: 'Sin equipos alquilados',
              subtitle: 'No hay alquileres registrados para esta empresa.',
            )
          else
            for (final rental in rentals) ...[
              _RentalCard(
                rental: rental,
                canWrite: canWrite,
                busy: busyIds.contains(rental.id),
                onStandby: () => onStandby(rental),
                onReturn: () => onReturn(rental),
              ),
              const SizedBox(height: 12),
            ],
        ],
      ),
    );
  }
}

class _RentalCard extends StatelessWidget {
  const _RentalCard({
    required this.rental,
    required this.canWrite,
    required this.busy,
    required this.onStandby,
    required this.onReturn,
  });

  final Phase1Rental rental;
  final bool canWrite;
  final bool busy;
  final VoidCallback onStandby;
  final VoidCallback onReturn;

  @override
  Widget build(BuildContext context) {
    final alert = rental.effectiveAlertLevel;
    final alertColor = switch (alert) {
      'critical' => SilkColors.danger,
      'warning' => SilkColors.warning,
      _ => SilkColors.success,
    };
    final alertText = switch (alert) {
      'critical' => 'Sobreuso',
      'warning' => 'Por vencer',
      _ => rental.isReturned ? 'Devuelto' : (rental.isStandby ? 'Standby' : 'En regla'),
    };
    final elapsed = rental.effectiveElapsedHours;
    final progress = (rental.maxHours != null && rental.maxHours! > 0)
        ? (elapsed / rental.maxHours!).clamp(0.0, 1.0)
        : 0.0;

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${rental.assetCode} · ${rental.assetName}',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${rental.providerName} · ${rental.projectName}',
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              _StatusChip(label: alertText, color: alertColor),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              _InfoPill(
                icon: LucideIcons.timer,
                text:
                    '${elapsed.toStringAsFixed(1)} h'
                    '${rental.maxHours != null ? ' / ${rental.maxHours!.toStringAsFixed(0)} h' : ''}',
              ),
              _InfoPill(icon: LucideIcons.banknote, text: '${_copFormat.format(rental.hourlyRate)}/h'),
              Text(
                _copFormat.format(rental.effectiveCost),
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: SilkColors.ink),
              ),
            ],
          ),
          if (rental.maxHours != null && rental.maxHours! > 0) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(999),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 7,
                backgroundColor: SilkColors.border,
                color: alertColor,
              ),
            ),
          ],
          if (canWrite && !rental.isReturned) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: busy ? null : onStandby,
                    icon: Icon(rental.isStandby ? LucideIcons.play : LucideIcons.pause, size: 16),
                    label: Text(rental.isStandby ? 'Reactivar' : 'Standby'),
                    style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: busy ? null : onReturn,
                    icon: const Icon(LucideIcons.undo2, size: 16),
                    label: const Text('Devolver'),
                    style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _PurchasesTab extends StatelessWidget {
  const _PurchasesTab({
    required this.purchases,
    required this.loading,
    required this.error,
    required this.canWrite,
    required this.onRefresh,
    required this.onReceiveAndSign,
  });

  final List<Phase1PurchaseOrder> purchases;
  final bool loading;
  final String? error;
  final bool canWrite;
  final Future<void> Function() onRefresh;
  final ValueChanged<Phase1PurchaseOrder> onReceiveAndSign;

  @override
  Widget build(BuildContext context) {
    if (loading && purchases.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (error != null && purchases.isEmpty) {
      return _ErrorState(message: error!, onRetry: onRefresh);
    }

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          const _GuidedHintBanner(text: 'Paso 1: Marca lo recibido · Paso 2: Firma abajo · Paso 3: Guardar'),
          if (purchases.isEmpty)
            const _EmptyState(
              icon: LucideIcons.clipboardCheck,
              title: 'Sin órdenes de compra',
              subtitle: 'Las órdenes abiertas para recepción en bodega o frente aparecerán aquí.',
            )
          else
            for (final order in purchases) ...[
              _PurchaseCard(
                order: order,
                canWrite: canWrite,
                onReceiveAndSign: () => onReceiveAndSign(order),
              ),
              const SizedBox(height: 12),
            ],
        ],
      ),
    );
  }
}

class _PurchaseCard extends StatelessWidget {
  const _PurchaseCard({required this.order, required this.canWrite, required this.onReceiveAndSign});

  final Phase1PurchaseOrder order;
  final bool canWrite;
  final VoidCallback onReceiveAndSign;

  @override
  Widget build(BuildContext context) {
    final statusColor = switch (order.status) {
      'cerrada' || 'recibida_completa' => SilkColors.success,
      'recibida_parcial' => SilkColors.warning,
      'cancelada' => SilkColors.danger,
      _ => SilkColors.primary,
    };

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${order.orderNumber} · ${order.supplierName}',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${order.projectName} · '
                      '${order.deliveryMode == 'directo_frente' ? 'Directo a frente' : 'Bodega'}',
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              _StatusChip(label: order.status.replaceAll('_', ' '), color: statusColor),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _InfoPill(
                icon: LucideIcons.listChecks,
                text: '${order.completedItemsCount}/${order.items.length} ítems OK',
              ),
              if (order.hasSignature)
                const _InfoPill(icon: LucideIcons.badgeCheck, text: 'Firmada', color: SilkColors.success),
            ],
          ),
          if (order.receiverName != null) ...[
            const SizedBox(height: 6),
            Text(
              'Recibió: ${order.receiverName} · ${formatDateTime(order.receivedAt)}',
              style: const TextStyle(fontSize: 12, color: SilkColors.muted),
            ),
          ],
          if (canWrite && !order.isClosed) ...[
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: onReceiveAndSign,
              icon: const Icon(LucideIcons.penTool, size: 17),
              label: const Text('Checklist y firma digital'),
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(46)),
            ),
          ],
        ],
      ),
    );
  }
}

class _PurchaseReceptionSheet extends ConsumerStatefulWidget {
  const _PurchaseReceptionSheet({
    required this.order,
    required this.tenantId,
    required this.defaultReceiverName,
  });

  final Phase1PurchaseOrder order;
  final String tenantId;
  final String defaultReceiverName;

  @override
  ConsumerState<_PurchaseReceptionSheet> createState() => _PurchaseReceptionSheetState();
}

class _PurchaseReceptionSheetState extends ConsumerState<_PurchaseReceptionSheet> {
  late List<Phase1PurchaseItem> _items;
  late TextEditingController _receiverController;
  final MobileSignatureController _signatureController = MobileSignatureController();
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _items = List<Phase1PurchaseItem>.from(widget.order.items);
    _receiverController = TextEditingController(
      text: widget.order.receiverName ?? widget.defaultReceiverName,
    );
  }

  @override
  void dispose() {
    _receiverController.dispose();
    _signatureController.dispose();
    super.dispose();
  }

  void _toggleItemComplete(int index) {
    final item = _items[index];
    final nextComplete = item.status != 'completo';
    setState(() {
      _items[index] = item.copyWith(
        status: nextComplete ? 'completo' : 'pendiente',
        receivedQty: nextComplete ? item.orderedQty : 0,
      );
    });
  }

  void _updateItemStatus(int index, String status) {
    final item = _items[index];
    final qty = switch (status) {
      'completo' => item.orderedQty,
      'parcial' => (item.orderedQty / 2).clamp(1, item.orderedQty).toDouble(),
      _ => 0.0,
    };
    setState(() {
      _items[index] = item.copyWith(status: status, receivedQty: qty);
    });
  }

  Future<void> _submit() async {
    final receiver = _receiverController.text.trim();
    if (receiver.isEmpty) {
      setState(() => _error = 'Ingresa el nombre de quien recibe.');
      return;
    }
    if (_signatureController.isEmpty) {
      setState(() => _error = 'Dibuja la firma digital antes de confirmar.');
      return;
    }

    setState(() {
      _saving = true;
      _error = null;
    });

    try {
      final signatureDataUrl = await _signatureController.toPngDataUrl();
      final allComplete = _items.isNotEmpty && _items.every((e) => e.status == 'completo');
      final nextStatus = allComplete ? 'cerrada' : 'recibida_parcial';

      final updated = await ref
          .read(phase1RepositoryProvider)
          .updatePurchase(
            widget.order.id,
            tenantId: widget.tenantId,
            status: nextStatus,
            receiverName: receiver,
            signatureDataUrl: signatureDataUrl,
            items: _items,
            receivedAt: DateTime.now(),
          );
      if (!mounted) return;
      Navigator.of(context).pop(updated);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = humanizeError(
          e,
          fallback: 'No pudimos guardar la recepción. Revisa los datos e intenta de nuevo.',
        );
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + bottomInset),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(color: SilkColors.border, borderRadius: BorderRadius.circular(999)),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              'Recepción ${widget.order.orderNumber}',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            Text(
              '${widget.order.supplierName} · ${widget.order.projectName}',
              style: const TextStyle(fontSize: 13, color: SilkColors.muted),
            ),
            const SizedBox(height: 10),
            const _GuidedHintBanner(
              text: 'Paso 1: Marca lo recibido · Paso 2: Firma abajo · Paso 3: Guardar',
            ),
            const Text('Checklist de ítems', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            for (var i = 0; i < _items.length; i++) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: SilkColors.background,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: SilkColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Checkbox(
                          value: _items[i].status == 'completo',
                          onChanged: (_) => _toggleItemComplete(i),
                          activeColor: SilkColors.primary,
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _items[i].description,
                                style: const TextStyle(fontWeight: FontWeight.w600),
                              ),
                              Text(
                                'Recibido ${_items[i].receivedQty.toStringAsFixed(0)} / '
                                '${_items[i].orderedQty.toStringAsFixed(0)} ${_items[i].unit}',
                                style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    Wrap(
                      spacing: 6,
                      children: [
                        for (final st in const ['completo', 'parcial', 'faltante', 'danado'])
                          ChoiceChip(
                            label: Text(st),
                            selected: _items[i].status == st,
                            onSelected: (_) => _updateItemStatus(i, st),
                            visualDensity: VisualDensity.compact,
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
            ],
            const SizedBox(height: 8),
            TextField(
              controller: _receiverController,
              decoration: const InputDecoration(
                labelText: 'Recibido por',
                prefixIcon: Icon(LucideIcons.userCheck, size: 18),
              ),
            ),
            const SizedBox(height: 14),
            MobileSignaturePad(controller: _signatureController),
            if (_error != null) ...[
              const SizedBox(height: 10),
              Text(_error!, style: const TextStyle(color: SilkColors.danger, fontSize: 13)),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              key: const Key('purchase-confirm-sign-btn'),
              onPressed: _saving ? null : _submit,
              icon: _saving
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Icon(LucideIcons.check, size: 18),
              label: Text(_saving ? 'Guardando...' : 'Confirmar y firmar recepción'),
            ),
          ],
        ),
      ),
    );
  }
}

class _MaterialsTab extends StatelessWidget {
  const _MaterialsTab({
    required this.materials,
    required this.loading,
    required this.error,
    required this.canWrite,
    required this.onRefresh,
    required this.onEditLeftover,
  });

  final List<Phase1MaterialBatch> materials;
  final bool loading;
  final String? error;
  final bool canWrite;
  final Future<void> Function() onRefresh;
  final ValueChanged<Phase1MaterialBatch> onEditLeftover;

  @override
  Widget build(BuildContext context) {
    if (loading && materials.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (error != null && materials.isEmpty) {
      return _ErrorState(message: error!, onRetry: onRefresh);
    }

    final expiring = materials.where((m) => m.effectiveExpirationStatus == 'por_vencer').length;
    final expired = materials.where((m) => m.effectiveExpirationStatus == 'vencido').length;

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          const _GuidedHintBanner(
            text: 'Paso 1: Elige el lote · Paso 2: Ajusta el sobrante · Paso 3: Guardar',
          ),
          Row(
            children: [
              Expanded(
                child: _MiniKpi(label: 'Lotes', value: '${materials.length}', color: SilkColors.primary),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MiniKpi(label: 'Por vencer', value: '$expiring', color: SilkColors.warning),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _MiniKpi(label: 'Vencidos', value: '$expired', color: SilkColors.danger),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (materials.isEmpty)
            const _EmptyState(
              icon: LucideIcons.package,
              title: 'Sin lotes de materiales',
              subtitle: 'No hay sobrantes ni lotes registrados en esta empresa.',
            )
          else
            for (final batch in materials) ...[
              _MaterialCard(batch: batch, canWrite: canWrite, onEditLeftover: () => onEditLeftover(batch)),
              const SizedBox(height: 12),
            ],
        ],
      ),
    );
  }
}

class _MaterialCard extends StatelessWidget {
  const _MaterialCard({required this.batch, required this.canWrite, required this.onEditLeftover});

  final Phase1MaterialBatch batch;
  final bool canWrite;
  final VoidCallback onEditLeftover;

  @override
  Widget build(BuildContext context) {
    final expStatus = batch.effectiveExpirationStatus;
    final statusColor = switch (expStatus) {
      'vencido' => SilkColors.danger,
      'por_vencer' => SilkColors.warning,
      _ => SilkColors.success,
    };
    final statusLabel = switch (expStatus) {
      'vencido' => 'Vencido',
      'por_vencer' => 'Por vencer',
      _ => 'Vigente',
    };

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${batch.materialCode} · ${batch.materialName}',
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${batch.projectName}'
                      '${batch.containerCode != null ? ' · Contenedor ${batch.containerCode}' : ''}',
                      style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                    ),
                  ],
                ),
              ),
              _StatusChip(label: statusLabel, color: statusColor),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Sobrante: ${batch.remainingQuantity.toStringAsFixed(1)} / '
                  '${batch.quantity.toStringAsFixed(1)} ${batch.unit}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                ),
              ),
              if (batch.expiresAt != null) ...[
                const SizedBox(width: 8),
                Text(
                  'Vence ${DateFormat('d MMM yyyy', 'es').format(batch.expiresAt!.toLocal())}',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: statusColor),
                ),
              ],
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: batch.remainingRatio,
              minHeight: 7,
              backgroundColor: SilkColors.border,
              color: SilkColors.primary,
            ),
          ),
          if (canWrite) ...[
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: onEditLeftover,
              icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
              label: const Text('Actualizar sobrante'),
              style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
            ),
          ],
        ],
      ),
    );
  }
}

class _MaterialLeftoverSheet extends ConsumerStatefulWidget {
  const _MaterialLeftoverSheet({required this.batch, required this.tenantId});

  final Phase1MaterialBatch batch;
  final String tenantId;

  @override
  ConsumerState<_MaterialLeftoverSheet> createState() => _MaterialLeftoverSheetState();
}

class _MaterialLeftoverSheetState extends ConsumerState<_MaterialLeftoverSheet> {
  late TextEditingController _qtyController;
  late TextEditingController _containerController;
  late TextEditingController _notesController;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _qtyController = TextEditingController(text: widget.batch.remainingQuantity.toStringAsFixed(1));
    _containerController = TextEditingController(text: widget.batch.containerCode ?? '');
    _notesController = TextEditingController(text: widget.batch.observations ?? '');
  }

  @override
  void dispose() {
    _qtyController.dispose();
    _containerController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  void _step(double delta) {
    final current = double.tryParse(_qtyController.text.replaceAll(',', '.')) ?? 0;
    final next = (current + delta).clamp(0.0, widget.batch.quantity > 0 ? widget.batch.quantity : 999999.0);
    _qtyController.text = next.toStringAsFixed(1);
  }

  Future<void> _save() async {
    final parsed = double.tryParse(_qtyController.text.trim().replaceAll(',', '.'));
    if (parsed == null || parsed < 0) {
      setState(() => _error = 'Ingresa una cantidad válida mayor o igual a 0.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final updated = await ref
          .read(phase1RepositoryProvider)
          .updateMaterial(
            widget.batch.id,
            tenantId: widget.tenantId,
            remainingQuantity: parsed,
            containerCode: _containerController.text,
            observations: _notesController.text,
          );
      if (!mounted) return;
      Navigator.of(context).pop(updated);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = humanizeError(e, fallback: 'No pudimos actualizar el material. Intenta de nuevo.');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Actualizar sobrante · ${widget.batch.materialCode}',
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          Text(
            '${widget.batch.materialName} (inicial: ${widget.batch.quantity.toStringAsFixed(1)} ${widget.batch.unit})',
            style: const TextStyle(fontSize: 12, color: SilkColors.muted),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              IconButton.filledTonal(
                onPressed: () => _step(-1),
                style: IconButton.styleFrom(minimumSize: const Size(44, 44)),
                icon: const Icon(LucideIcons.minus),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _qtyController,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  textAlign: TextAlign.center,
                  decoration: InputDecoration(labelText: 'Saldo (${widget.batch.unit})'),
                ),
              ),
              const SizedBox(width: 10),
              IconButton.filledTonal(
                onPressed: () => _step(1),
                style: IconButton.styleFrom(minimumSize: const Size(44, 44)),
                icon: const Icon(LucideIcons.plus),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _containerController,
            decoration: const InputDecoration(
              labelText: 'Contenedor / ubicación',
              prefixIcon: Icon(LucideIcons.box, size: 18),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _notesController,
            maxLines: 2,
            decoration: const InputDecoration(labelText: 'Observaciones de obra'),
          ),
          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(_error!, style: const TextStyle(color: SilkColors.danger, fontSize: 13)),
          ],
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: _saving ? null : _save,
            icon: const Icon(LucideIcons.save, size: 18),
            label: Text(_saving ? 'Guardando...' : 'Guardar sobrante'),
          ),
        ],
      ),
    );
  }
}

class _DocumentsTab extends StatelessWidget {
  const _DocumentsTab({
    required this.documents,
    required this.loading,
    required this.error,
    required this.isReadOnly,
    required this.onRefresh,
  });

  final List<Phase1ProjectDoc> documents;
  final bool loading;
  final String? error;
  final bool isReadOnly;
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    if (loading && documents.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (error != null && documents.isEmpty) {
      return _ErrorState(message: error!, onRetry: onRefresh);
    }

    final withProgress = documents.where((d) => d.progressPercent != null).toList();
    final avgProgress = withProgress.isEmpty
        ? null
        : withProgress.fold<double>(0, (sum, d) => sum + (d.progressPercent ?? 0)) / withProgress.length;
    final daysList = documents.map((d) => d.estimatedDaysRemaining).whereType<int>().toList();
    final minDays = daysList.isEmpty ? null : daysList.reduce((a, b) => a < b ? a : b);

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          const _GuidedHintBanner(
            text: 'Consulta el avance del proyecto, plazo proyectado y actas oficiales',
          ),
          if (isReadOnly)
            const _ReadOnlyBanner(
              text:
                  'Portal Cliente: consulta de avance proyectado, tiempos y actas oficiales en modo solo lectura.',
            ),
          if (avgProgress != null || minDays != null) ...[
            SilkCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(LucideIcons.trendingUp, size: 18, color: SilkColors.primary),
                      SizedBox(width: 8),
                      Text(
                        'Proyección de avance y tiempo',
                        style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      if (avgProgress != null)
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${avgProgress.toStringAsFixed(0)}%',
                                style: const TextStyle(
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                  color: SilkColors.primary,
                                ),
                              ),
                              const Text(
                                'Avance general',
                                style: TextStyle(fontSize: 12, color: SilkColors.muted),
                              ),
                            ],
                          ),
                        ),
                      if (minDays != null)
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '$minDays días',
                                style: const TextStyle(
                                  fontSize: 26,
                                  fontWeight: FontWeight.w800,
                                  color: SilkColors.ink,
                                ),
                              ),
                              const Text(
                                'Plazo proyectado',
                                style: TextStyle(fontSize: 12, color: SilkColors.muted),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                  if (avgProgress != null) ...[
                    const SizedBox(height: 10),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: (avgProgress / 100).clamp(0.0, 1.0),
                        minHeight: 8,
                        backgroundColor: SilkColors.border,
                        color: SilkColors.primary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],
          if (documents.isEmpty)
            const _EmptyState(
              icon: LucideIcons.folderKanban,
              title: 'Sin actas ni documentos',
              subtitle: 'Los planos, certificados y actas de proyecto aparecerán aquí.',
            )
          else
            for (final doc in documents) ...[
              SilkCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(9),
                          decoration: BoxDecoration(
                            color: SilkColors.primary.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(LucideIcons.fileText, size: 18, color: SilkColors.primary),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                doc.title,
                                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                              ),
                              Text(
                                doc.projectName,
                                style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                              ),
                            ],
                          ),
                        ),
                        _StatusChip(label: doc.category.toUpperCase(), color: SilkColors.primary),
                      ],
                    ),
                    if (doc.notes != null) ...[
                      const SizedBox(height: 8),
                      Text(doc.notes!, style: const TextStyle(fontSize: 13, color: SilkColors.ink)),
                    ],
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        if (doc.progressPercent != null)
                          _InfoPill(
                            icon: LucideIcons.gauge,
                            text: 'Avance ${doc.progressPercent!.toStringAsFixed(0)}%',
                            color: SilkColors.primary,
                          ),
                        if (doc.estimatedDaysRemaining != null)
                          _InfoPill(
                            icon: LucideIcons.calendarClock,
                            text: '${doc.estimatedDaysRemaining} días rest.',
                          ),
                        _InfoPill(icon: LucideIcons.calendar, text: formatDateTime(doc.uploadedAt)),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
            ],
        ],
      ),
    );
  }
}

class _GuidedHintBanner extends StatelessWidget {
  const _GuidedHintBanner({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(
        color: SilkColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: SilkColors.border),
      ),
      child: Row(
        children: [
          const Icon(LucideIcons.sparkles, size: 15, color: SilkColors.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: SilkColors.ink),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReadOnlyBanner extends StatelessWidget {
  const _ReadOnlyBanner({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: SilkColors.primary.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: SilkColors.primary.withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          const Icon(LucideIcons.eye, size: 16, color: SilkColors.primary),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: SilkColors.ink),
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniKpi extends StatelessWidget {
  const _MiniKpi({required this.label, required this.value, required this.color});

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return SilkCard(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: color),
          ),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 11, color: SilkColors.muted)),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: color),
      ),
    );
  }
}

class _InfoPill extends StatelessWidget {
  const _InfoPill({required this.icon, required this.text, this.color = SilkColors.muted});

  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: SilkColors.background, borderRadius: BorderRadius.circular(8)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 13, color: color),
          const SizedBox(width: 5),
          Text(
            text,
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: color),
          ),
        ],
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.icon, required this.title, required this.subtitle});

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return SilkCard(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 28),
      child: Column(
        children: [
          Icon(icon, size: 34, color: SilkColors.muted),
          const SizedBox(height: 10),
          Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, color: SilkColors.muted),
          ),
        ],
      ),
    );
  }
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});

  final String message;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: SilkCard(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(LucideIcons.triangleAlert, size: 32, color: SilkColors.danger),
              const SizedBox(height: 10),
              const Text(
                'No se pudieron cargar los datos',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              Text(
                message,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 12, color: SilkColors.muted),
              ),
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: onRetry,
                icon: const Icon(LucideIcons.refreshCw, size: 16),
                label: const Text('Reintentar'),
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

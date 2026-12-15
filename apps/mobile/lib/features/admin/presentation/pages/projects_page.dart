import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../auth/domain/entities/user.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../data/admin_catalog_repository.dart';

enum _ProjectStatusFilter { all, active, inactive }

class ProjectsPage extends ConsumerStatefulWidget {
  const ProjectsPage({super.key});

  @override
  ConsumerState<ProjectsPage> createState() => _ProjectsPageState();
}

class _ProjectsPageState extends ConsumerState<ProjectsPage> {
  final TextEditingController _searchController = TextEditingController();

  List<AdminProject> _projects = const [];
  bool _loading = true;
  String? _error;
  String _query = '';
  _ProjectStatusFilter _filter = _ProjectStatusFilter.all;
  final Set<String> _busyIds = <String>{};

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = _projects.isEmpty;
      _error = null;
    });
    try {
      final items = await ref.read(adminCatalogRepositoryProvider).listProjects();
      if (!mounted) return;
      setState(() {
        _projects = items;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(e);
        _loading = false;
      });
    }
  }

  List<AdminProject> get _filtered {
    final q = _query.trim().toLowerCase();
    return _projects.where((p) {
      final matchesFilter = switch (_filter) {
        _ProjectStatusFilter.all => true,
        _ProjectStatusFilter.active => p.active,
        _ProjectStatusFilter.inactive => !p.active,
      };
      if (!matchesFilter) return false;
      if (q.isEmpty) return true;
      return p.code.toLowerCase().contains(q) ||
          p.name.toLowerCase().contains(q) ||
          (p.client?.toLowerCase().contains(q) ?? false) ||
          (p.location?.toLowerCase().contains(q) ?? false);
    }).toList();
  }

  Future<void> _toggleProject(AdminProject project) async {
    if (_busyIds.contains(project.id)) return;
    setState(() => _busyIds.add(project.id));
    try {
      final updated = await ref
          .read(adminCatalogRepositoryProvider)
          .toggleProject(project.id, active: !project.active);
      if (!mounted) return;
      ref.invalidate(catalogProvider);
      setState(() {
        _projects = [for (final p in _projects) p.id == updated.id ? updated : p];
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            updated.active
                ? 'Frente «${updated.name}» reactivado.'
                : 'Frente «${updated.name}» marcado como inactivo.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(humanizeError(e)), backgroundColor: SilkColors.danger),
      );
    } finally {
      if (mounted) setState(() => _busyIds.remove(project.id));
    }
  }

  Future<void> _openCreateSheet() async {
    final created = await showModalBottomSheet<AdminProject>(
      context: context,
      isScrollControlled: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => const _CreateProjectSheet(),
    );
    if (created == null || !mounted) return;
    ref.invalidate(catalogProvider);
    setState(() {
      _projects = [created, ..._projects];
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Proyecto «${created.name}» creado.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(authControllerProvider).value;
    final role = session?.user.role;
    final perms = ref.watch(myPermissionsProvider).value ?? {...?session?.user.permissions};

    final canCreate = perms.contains('project:create') || role == Role.admin || role == Role.bodega;
    final canManage = perms.contains('project:manage') || role == Role.admin;

    final items = _filtered;
    final activeCount = _projects.where((p) => p.active).length;
    final inactiveCount = _projects.length - activeCount;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Proyectos y frentes'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            onPressed: _load,
            icon: const Icon(LucideIcons.refreshCw, size: 20),
          ),
        ],
      ),
      floatingActionButton: canCreate
          ? FloatingActionButton.extended(
              onPressed: _openCreateSheet,
              backgroundColor: SilkColors.primary,
              foregroundColor: Colors.white,
              icon: const Icon(LucideIcons.plus),
              label: const Text('Nuevo frente'),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: _load,
        child: _buildBody(
          items: items,
          activeCount: activeCount,
          inactiveCount: inactiveCount,
          canManage: canManage,
        ),
      ),
    );
  }

  Widget _buildBody({
    required List<AdminProject> items,
    required int activeCount,
    required int inactiveCount,
    required bool canManage,
  }) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _projects.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: [
          const SizedBox(height: 48),
          SilkCard(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(LucideIcons.triangleAlert, size: 36, color: SilkColors.danger),
                const SizedBox(height: 12),
                const Text(
                  'No pudimos cargar los proyectos',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 6),
                Text(
                  _error!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                ),
                const SizedBox(height: 16),
                FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size(180, 48)),
                  onPressed: _load,
                  icon: const Icon(LucideIcons.refreshCw, size: 18),
                  label: const Text('Reintentar'),
                ),
              ],
            ),
          ),
        ],
      );
    }

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
      children: [
        TextField(
          controller: _searchController,
          onChanged: (v) => setState(() => _query = v),
          decoration: InputDecoration(
            hintText: 'Buscar por código, nombre, cliente o ubicación…',
            prefixIcon: const Icon(LucideIcons.search, size: 20, color: SilkColors.muted),
            suffixIcon: _query.isNotEmpty
                ? IconButton(
                    icon: const Icon(LucideIcons.x, size: 18),
                    onPressed: () {
                      _searchController.clear();
                      setState(() => _query = '');
                    },
                  )
                : null,
          ),
        ),
        const SizedBox(height: 12),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _FilterPill(
                label: 'Todos (${_projects.length})',
                selected: _filter == _ProjectStatusFilter.all,
                onTap: () => setState(() => _filter = _ProjectStatusFilter.all),
              ),
              const SizedBox(width: 8),
              _FilterPill(
                label: 'Activos ($activeCount)',
                selected: _filter == _ProjectStatusFilter.active,
                onTap: () => setState(() => _filter = _ProjectStatusFilter.active),
              ),
              const SizedBox(width: 8),
              _FilterPill(
                label: 'Inactivos ($inactiveCount)',
                selected: _filter == _ProjectStatusFilter.inactive,
                onTap: () => setState(() => _filter = _ProjectStatusFilter.inactive),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (items.isEmpty)
          SilkCard(
            padding: const EdgeInsets.all(28),
            child: Column(
              children: [
                const Icon(LucideIcons.folderKanban, size: 36, color: SilkColors.muted),
                const SizedBox(height: 10),
                Text(
                  _projects.isEmpty
                      ? 'Todavía no hay frentes de obra registrados.'
                      : 'Ningún proyecto coincide con tu búsqueda.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: SilkColors.muted, fontSize: 14),
                ),
              ],
            ),
          )
        else
          for (final project in items) ...[
            _ProjectCard(
              project: project,
              canManage: canManage,
              busy: _busyIds.contains(project.id),
              onToggle: () => _toggleProject(project),
            ),
            const SizedBox(height: 12),
          ],
      ],
    );
  }
}

class _FilterPill extends StatelessWidget {
  const _FilterPill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ChoiceChip(
    label: Text(label),
    selected: selected,
    onSelected: (_) => onTap(),
    selectedColor: SilkColors.primary.withValues(alpha: 0.14),
    labelStyle: TextStyle(
      fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
      color: selected ? SilkColors.primary : SilkColors.ink,
    ),
    side: BorderSide(color: selected ? SilkColors.primary : SilkColors.border),
  );
}

class _ProjectCard extends StatelessWidget {
  const _ProjectCard({
    required this.project,
    required this.canManage,
    required this.busy,
    required this.onToggle,
  });

  final AdminProject project;
  final bool canManage;
  final bool busy;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final badgeBg = project.active
        ? SilkColors.success.withValues(alpha: 0.12)
        : SilkColors.muted.withValues(alpha: 0.12);
    final badgeFg = project.active ? SilkColors.success : SilkColors.muted;

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: SilkColors.background,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: SilkColors.border),
                      ),
                      child: Text(
                        project.code,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: SilkColors.ink,
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      project.name,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: SilkColors.ink,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: badgeBg,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  project.active ? 'Activo' : 'Inactivo',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: badgeFg,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: SilkColors.background,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    const Icon(LucideIcons.building2, size: 15, color: SilkColors.muted),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Cliente: ${project.client ?? 'Sin asignar'}',
                        style: const TextStyle(fontSize: 13, color: SilkColors.ink),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(LucideIcons.mapPin, size: 15, color: SilkColors.muted),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Ubicación: ${project.location ?? 'Sin especificar'}',
                        style: const TextStyle(fontSize: 13, color: SilkColors.ink),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (canManage) ...[
            const SizedBox(height: 10),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                onPressed: busy ? null : onToggle,
                icon: busy
                    ? const SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Icon(
                        project.active ? LucideIcons.circleOff : LucideIcons.circleCheck,
                        size: 16,
                      ),
                label: Text(project.active ? 'Desactivar' : 'Reactivar'),
                style: TextButton.styleFrom(
                  foregroundColor: project.active ? SilkColors.danger : SilkColors.success,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CreateProjectSheet extends ConsumerStatefulWidget {
  const _CreateProjectSheet();

  @override
  ConsumerState<_CreateProjectSheet> createState() => _CreateProjectSheetState();
}

class _CreateProjectSheetState extends ConsumerState<_CreateProjectSheet> {
  final _formKey = GlobalKey<FormState>();
  final _codeCtrl = TextEditingController();
  final _nameCtrl = TextEditingController();
  final _clientCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();

  bool _submitting = false;
  String? _error;

  static final _codeRegex = RegExp(r'^[A-Za-z0-9-]{2,20}$');

  @override
  void dispose() {
    _codeCtrl.dispose();
    _nameCtrl.dispose();
    _clientCtrl.dispose();
    _locationCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final created = await ref
          .read(adminCatalogRepositoryProvider)
          .createProject(
            code: _codeCtrl.text,
            name: _nameCtrl.text,
            client: _clientCtrl.text,
            location: _locationCtrl.text,
          );
      if (!mounted) return;
      Navigator.of(context).pop(created);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(e);
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(20, 16, 20, bottomInset + 24),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: SilkColors.border,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Nuevo frente de obra',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: SilkColors.ink),
              ),
              const SizedBox(height: 4),
              const Text(
                'Registra un proyecto o frente para asignar herramientas y equipos.',
                style: TextStyle(fontSize: 13, color: SilkColors.muted),
              ),
              const SizedBox(height: 16),
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: SilkColors.danger.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: SilkColors.danger.withValues(alpha: 0.3)),
                  ),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: SilkColors.danger, fontSize: 13),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              TextFormField(
                controller: _codeCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration: const InputDecoration(
                  labelText: 'Código *',
                  hintText: 'OBR-003',
                  helperText: '2 a 20 caracteres (letras, números o guion).',
                ),
                validator: (value) {
                  final v = value?.trim() ?? '';
                  if (!_codeRegex.hasMatch(v)) {
                    return 'Usa de 2 a 20 caracteres: A-Z, 0-9 o guion.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _nameCtrl,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Nombre del frente *',
                  hintText: 'Ej. Planta Yara — Zona Norte',
                ),
                validator: (value) {
                  final v = value?.trim() ?? '';
                  if (v.length < 3) return 'Escribe al menos 3 caracteres.';
                  if (v.length > 160) return 'Máximo 160 caracteres.';
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _clientCtrl,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Cliente (opcional)',
                  hintText: 'Ej. Yara Colombia',
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _locationCtrl,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Ubicación (opcional)',
                  hintText: 'Ej. Mamonal, Cartagena',
                ),
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                child: _submitting
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                      )
                    : const Text('Crear proyecto'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

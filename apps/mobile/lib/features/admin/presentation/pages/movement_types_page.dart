import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/domain/entities/asset.dart';
import '../../../auth/domain/entities/user.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../data/admin_catalog_repository.dart';

enum _MovementTypeFilter { all, system, custom }

/// "baja" es terminal: ningún tipo de movimiento puede salir de ese estado.
const List<AssetStatus> _originStatuses = [
  AssetStatus.disponible,
  AssetStatus.enUso,
  AssetStatus.prestado,
  AssetStatus.mantenimiento,
  AssetStatus.danado,
  AssetStatus.perdido,
];

class MovementTypesPage extends ConsumerStatefulWidget {
  const MovementTypesPage({super.key});

  @override
  ConsumerState<MovementTypesPage> createState() => _MovementTypesPageState();
}

class _MovementTypesPageState extends ConsumerState<MovementTypesPage> {
  List<AdminMovementType> _types = const [];
  bool _loading = true;
  String? _error;
  _MovementTypeFilter _filter = _MovementTypeFilter.all;
  final Set<String> _busyIds = <String>{};

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = _types.isEmpty;
      _error = null;
    });
    try {
      final items = await ref.read(adminCatalogRepositoryProvider).listMovementTypes();
      if (!mounted) return;
      setState(() {
        _types = items;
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

  List<AdminMovementType> get _filtered => switch (_filter) {
    _MovementTypeFilter.all => _types,
    _MovementTypeFilter.system => _types.where((t) => t.system).toList(),
    _MovementTypeFilter.custom => _types.where((t) => !t.system).toList(),
  };

  Future<void> _toggleType(AdminMovementType type) async {
    if (type.system || _busyIds.contains(type.id)) return;
    setState(() => _busyIds.add(type.id));
    try {
      final updated = await ref
          .read(adminCatalogRepositoryProvider)
          .toggleMovementType(type.id, active: !type.active);
      if (!mounted) return;
      ref.invalidate(catalogProvider);
      setState(() {
        _types = [for (final t in _types) t.id == updated.id ? updated : t];
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            updated.active
                ? 'Tipo «${updated.name}» activado.'
                : 'Tipo «${updated.name}» desactivado.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(humanizeError(e)), backgroundColor: SilkColors.danger),
      );
    } finally {
      if (mounted) setState(() => _busyIds.remove(type.id));
    }
  }

  Future<void> _openEditor({AdminMovementType? existing}) async {
    final saved = await showModalBottomSheet<AdminMovementType>(
      context: context,
      isScrollControlled: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _MovementTypeFormSheet(existing: existing),
    );
    if (saved == null || !mounted) return;
    ref.invalidate(catalogProvider);
    setState(() {
      if (existing == null) {
        _types = [..._types, saved];
      } else {
        _types = [for (final t in _types) t.id == saved.id ? saved : t];
      }
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          existing == null
              ? 'Tipo «${saved.name}» creado.'
              : 'Cambios guardados en «${saved.name}».',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = ref.watch(authControllerProvider).value;
    final role = session?.user.role;
    final perms = ref.watch(myPermissionsProvider).value ?? {...?session?.user.permissions};
    final canManage = perms.contains('movementType:manage') || role == Role.admin;

    final systemCount = _types.where((t) => t.system).length;
    final customCount = _types.length - systemCount;
    final items = _filtered;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Tipos de movimiento'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            onPressed: _load,
            icon: const Icon(LucideIcons.refreshCw, size: 20),
          ),
        ],
      ),
      floatingActionButton: canManage
          ? FloatingActionButton.extended(
              onPressed: () => _openEditor(),
              backgroundColor: SilkColors.primary,
              foregroundColor: Colors.white,
              icon: const Icon(LucideIcons.plus),
              label: const Text('Nuevo tipo'),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: _load,
        child: _buildBody(
          items: items,
          systemCount: systemCount,
          customCount: customCount,
          canManage: canManage,
        ),
      ),
    );
  }

  Widget _buildBody({
    required List<AdminMovementType> items,
    required int systemCount,
    required int customCount,
    required bool canManage,
  }) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null && _types.isEmpty) {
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
                  'No pudimos cargar los tipos de movimiento',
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
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _TypeFilterChip(
                label: 'Todos (${_types.length})',
                selected: _filter == _MovementTypeFilter.all,
                onTap: () => setState(() => _filter = _MovementTypeFilter.all),
              ),
              const SizedBox(width: 8),
              _TypeFilterChip(
                label: 'Incluidos ($systemCount)',
                selected: _filter == _MovementTypeFilter.system,
                onTap: () => setState(() => _filter = _MovementTypeFilter.system),
              ),
              const SizedBox(width: 8),
              _TypeFilterChip(
                label: 'Personalizados ($customCount)',
                selected: _filter == _MovementTypeFilter.custom,
                onTap: () => setState(() => _filter = _MovementTypeFilter.custom),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        if (items.isEmpty)
          const SilkCard(
            padding: EdgeInsets.all(28),
            child: Column(
              children: [
                Icon(LucideIcons.slidersHorizontal, size: 36, color: SilkColors.muted),
                SizedBox(height: 10),
                Text(
                  'No hay tipos de movimiento en esta categoría.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: SilkColors.muted, fontSize: 14),
                ),
              ],
            ),
          )
        else
          for (final type in items) ...[
            _MovementTypeCard(
              type: type,
              canManage: canManage && !type.system,
              busy: _busyIds.contains(type.id),
              onEdit: () => _openEditor(existing: type),
              onToggle: () => _toggleType(type),
            ),
            const SizedBox(height: 12),
          ],
      ],
    );
  }
}

class _TypeFilterChip extends StatelessWidget {
  const _TypeFilterChip({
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

class _MovementTypeCard extends StatelessWidget {
  const _MovementTypeCard({
    required this.type,
    required this.canManage,
    required this.busy,
    required this.onEdit,
    required this.onToggle,
  });

  final AdminMovementType type;
  final bool canManage;
  final bool busy;
  final VoidCallback onEdit;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final requiredFields = <String>[
      if (type.requiresProject) 'Proyecto',
      if (type.requiresResponsible) 'Responsable',
      if (type.requiresPhotos) 'Fotos',
    ];

    return Opacity(
      opacity: type.active ? 1 : 0.65,
      child: SilkCard(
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
                      Text(
                        type.name,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: SilkColors.ink,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        type.code,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12,
                          color: SilkColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _StatusPill(
                      label: type.system ? 'Incluido' : 'Personalizado',
                      color: type.system ? SilkColors.muted : SilkColors.primary,
                    ),
                    _StatusPill(
                      label: type.active ? 'Activo' : 'Inactivo',
                      color: type.active ? SilkColors.success : SilkColors.muted,
                    ),
                  ],
                ),
              ],
            ),
            if (type.description != null && type.description!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                type.description!,
                style: const TextStyle(fontSize: 13, color: SilkColors.muted),
              ),
            ],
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
                  _DetailRow(
                    label: 'Disponible cuando está',
                    value: type.fromStatuses.map((s) => s.label).join(', '),
                  ),
                  const SizedBox(height: 6),
                  _DetailRow(
                    label: 'Cambia el estado a',
                    value: type.toStatus?.label ?? 'Mantiene el mismo estado',
                  ),
                  const SizedBox(height: 6),
                  _DetailRow(
                    label: 'Datos obligatorios',
                    value: requiredFields.isEmpty ? 'Ninguno' : requiredFields.join(', '),
                  ),
                ],
              ),
            ),
            if (canManage) ...[
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton.icon(
                    onPressed: busy ? null : onEdit,
                    icon: const Icon(LucideIcons.pencil, size: 15),
                    label: const Text('Editar'),
                  ),
                  const SizedBox(width: 4),
                  TextButton.icon(
                    onPressed: busy ? null : onToggle,
                    icon: busy
                        ? const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Icon(
                            type.active ? LucideIcons.circleOff : LucideIcons.circleCheck,
                            size: 15,
                          ),
                    label: Text(type.active ? 'Desactivar' : 'Activar'),
                    style: TextButton.styleFrom(
                      foregroundColor: type.active ? SilkColors.danger : SilkColors.success,
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      label,
      style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: color),
    ),
  );
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Expanded(
        flex: 5,
        child: Text(label, style: const TextStyle(fontSize: 12.5, color: SilkColors.muted)),
      ),
      const SizedBox(width: 8),
      Expanded(
        flex: 6,
        child: Text(
          value,
          textAlign: TextAlign.right,
          style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: SilkColors.ink),
        ),
      ),
    ],
  );
}

class _MovementTypeFormSheet extends ConsumerStatefulWidget {
  const _MovementTypeFormSheet({this.existing});

  final AdminMovementType? existing;

  @override
  ConsumerState<_MovementTypeFormSheet> createState() => _MovementTypeFormSheetState();
}

class _MovementTypeFormSheetState extends ConsumerState<_MovementTypeFormSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _nameCtrl;
  late final TextEditingController _codeCtrl;
  late final TextEditingController _descCtrl;

  late final Set<AssetStatus> _fromStatuses;
  AssetStatus? _toStatus;
  bool _requiresProject = false;
  bool _requiresResponsible = false;
  bool _requiresPhotos = false;

  bool _submitting = false;
  String? _error;

  static final _codeRegex = RegExp(r'^[a-z][a-z0-9_]{2,39}$');

  bool get _editing => widget.existing != null;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _nameCtrl = TextEditingController(text: e?.name ?? '');
    _codeCtrl = TextEditingController(text: e?.code ?? '');
    _descCtrl = TextEditingController(text: e?.description ?? '');
    _fromStatuses = e != null ? {...e.fromStatuses} : {AssetStatus.disponible};
    _toStatus = e?.toStatus;
    _requiresProject = e?.requiresProject ?? false;
    _requiresResponsible = e?.requiresResponsible ?? false;
    _requiresPhotos = e?.requiresPhotos ?? false;
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _codeCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  void _onTargetStatusChanged(AssetStatus? next) {
    setState(() {
      _toStatus = next;
      if (next == AssetStatus.enUso) {
        _requiresProject = true;
        _requiresResponsible = true;
      } else if (next == AssetStatus.prestado) {
        _requiresResponsible = true;
      } else if (next != null && !next.isAssigned) {
        _requiresProject = false;
      }
    });
  }

  String? _validateBusinessRules() {
    if (_fromStatuses.isEmpty) {
      return 'Selecciona al menos un estado desde el que aplica.';
    }
    if (_toStatus == AssetStatus.enUso && !(_requiresProject && _requiresResponsible)) {
      return 'Dejar el activo "En obra" exige proyecto y responsable.';
    }
    if (_toStatus == AssetStatus.prestado && !_requiresResponsible) {
      return 'Dejar el activo "Prestado" exige responsable.';
    }
    if (_toStatus != null && !_toStatus!.isAssigned && _requiresProject) {
      return 'Pedir proyecto solo aplica cuando el estado resultante es En obra o Prestado.';
    }
    return null;
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final ruleError = _validateBusinessRules();
    if (ruleError != null) {
      setState(() => _error = ruleError);
      return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final repo = ref.read(adminCatalogRepositoryProvider);
      final orderedFrom = [for (final s in _originStatuses) if (_fromStatuses.contains(s)) s];
      final saved = _editing
          ? await repo.updateMovementType(
              widget.existing!.id,
              name: _nameCtrl.text,
              description: _descCtrl.text,
              fromStatuses: orderedFrom,
              toStatus: _toStatus,
              requiresProject: _requiresProject,
              requiresResponsible: _requiresResponsible,
              requiresPhotos: _requiresPhotos,
            )
          : await repo.createMovementType(
              code: _codeCtrl.text,
              name: _nameCtrl.text,
              description: _descCtrl.text,
              fromStatuses: orderedFrom,
              toStatus: _toStatus,
              requiresProject: _requiresProject,
              requiresResponsible: _requiresResponsible,
              requiresPhotos: _requiresPhotos,
            );
      if (!mounted) return;
      Navigator.of(context).pop(saved);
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
    final allowProject = _toStatus == null || _toStatus!.isAssigned;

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
              Text(
                _editing ? 'Editar «${widget.existing!.name}»' : 'Nuevo tipo de movimiento',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: SilkColors.ink,
                ),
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
                controller: _nameCtrl,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Nombre *',
                  hintText: 'Ej. Inspección de seguridad',
                ),
                validator: (value) {
                  final v = value?.trim() ?? '';
                  if (v.length < 3) return 'Mínimo 3 caracteres.';
                  if (v.length > 60) return 'Máximo 60 caracteres.';
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _codeCtrl,
                enabled: !_editing,
                decoration: const InputDecoration(
                  labelText: 'Código *',
                  hintText: 'inspeccion_seguridad',
                  helperText: 'Minúsculas, números y guion bajo. No se puede cambiar después.',
                ),
                validator: (value) {
                  if (_editing) return null;
                  final v = value?.trim().toLowerCase() ?? '';
                  if (!_codeRegex.hasMatch(v)) {
                    return '3-40 caracteres: inicia con letra, usa minúsculas, números o _.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _descCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Descripción (opcional)',
                  hintText: 'Explica brevemente cuándo usar este movimiento.',
                ),
              ),
              const SizedBox(height: 16),
              const Text(
                'Aplica cuando el activo está…',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: SilkColors.ink),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  for (final status in _originStatuses)
                    FilterChip(
                      label: Text(status.label),
                      selected: _fromStatuses.contains(status),
                      onSelected: (selected) {
                        setState(() {
                          if (selected) {
                            _fromStatuses.add(status);
                          } else {
                            _fromStatuses.remove(status);
                          }
                        });
                      },
                    ),
                ],
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<AssetStatus?>(
                initialValue: _toStatus,
                decoration: const InputDecoration(labelText: 'Estado resultante'),
                items: [
                  const DropdownMenuItem<AssetStatus?>(
                    value: null,
                    child: Text('Sin cambio (solo deja registro)'),
                  ),
                  for (final status in AssetStatus.values)
                    DropdownMenuItem<AssetStatus?>(
                      value: status,
                      child: Text(status.label),
                    ),
                ],
                onChanged: _onTargetStatusChanged,
              ),
              const SizedBox(height: 12),
              const Text(
                'Datos obligatorios al registrar',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: SilkColors.ink),
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                title: const Text('Proyecto / frente de obra'),
                value: _requiresProject,
                onChanged: allowProject ? (v) => setState(() => _requiresProject = v) : null,
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                title: const Text('Responsable'),
                value: _requiresResponsible,
                onChanged: (v) => setState(() => _requiresResponsible = v),
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                title: const Text('Al menos una foto de evidencia'),
                value: _requiresPhotos,
                onChanged: (v) => setState(() => _requiresPhotos = v),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                child: _submitting
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                      )
                    : Text(_editing ? 'Guardar cambios' : 'Crear tipo'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

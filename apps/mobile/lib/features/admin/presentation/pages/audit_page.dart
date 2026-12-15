import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../data/admin_security_repository.dart';

const _auditEntities = <String>['asset', 'movement', 'movement_type', 'project', 'user'];

const _auditActions = <String>[
  'asset.create',
  'asset.import',
  'movement.create',
  'movement_type.create',
  'movement_type.update',
  'project.create',
  'project.update',
  'user.create',
  'user.update',
  'user.permissions',
];

const _hiddenFields = <String>{
  'id',
  'clientId',
  'assetId',
  'performedById',
  'userId',
  'projectId',
  'movementId',
  'recordedAt',
  'createdAt',
  'updatedAt',
  'passwordHash',
  'tenantId',
  'version',
  'actorId',
  'responsibleId',
  'currentProjectId',
  'currentResponsibleId',
};

final _uuidRegex = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  caseSensitive: false,
);
final _isoDateRegex = RegExp(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}');

/// Bitácora cronológica de auditoría (solo usuarios con permiso `audit:read`).
class AuditPage extends ConsumerStatefulWidget {
  const AuditPage({super.key});

  @override
  ConsumerState<AuditPage> createState() => _AuditPageState();
}

class _AuditPageState extends ConsumerState<AuditPage> {
  final TextEditingController _searchController = TextEditingController();

  List<AuditLogEntry> _entries = const <AuditLogEntry>[];
  int _total = 0;
  String? _entityFilter;
  String? _actionFilter;
  String _searchQuery = '';
  bool _loading = true;
  String? _error;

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
      _loading = true;
      _error = null;
    });
    try {
      final page = await ref.read(adminSecurityRepositoryProvider).listAuditLogs(
        entity: _entityFilter,
        action: _actionFilter,
        limit: 60,
      );
      if (!mounted) return;
      setState(() {
        _entries = page.items;
        _total = page.total;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(error);
        _loading = false;
      });
    }
  }

  List<AuditLogEntry> get _filteredEntries {
    final query = _searchQuery.trim().toLowerCase();
    if (query.isEmpty) return _entries;
    return _entries.where((entry) {
      final subtitle = _friendlyEntitySubtitle(entry) ?? '';
      final summary = _buildHumanSummary(entry, _humanChanges(entry));
      return entry.actorName.toLowerCase().contains(query) ||
          _actionLabel(entry.action).toLowerCase().contains(query) ||
          _entityLabel(entry.entityType).toLowerCase().contains(query) ||
          entry.entityId.toLowerCase().contains(query) ||
          subtitle.toLowerCase().contains(query) ||
          summary.toLowerCase().contains(query);
    }).toList();
  }

  bool get _hasActiveFilters =>
      _entityFilter != null || _actionFilter != null || _searchQuery.trim().isNotEmpty;

  void _clearFilters() {
    _searchController.clear();
    setState(() {
      _entityFilter = null;
      _actionFilter = null;
      _searchQuery = '';
    });
    unawaited(_load());
  }

  @override
  Widget build(BuildContext context) {
    final visible = _filteredEntries;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Auditoría'),
        actions: [
          IconButton(
            tooltip: 'Actualizar',
            icon: const Icon(LucideIcons.refreshCw, size: 20),
            onPressed: _loading ? null : () => unawaited(_load()),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading && _entries.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _entries.isEmpty
            ? _AuditErrorState(message: _error!, onRetry: () => unawaited(_load()))
            : ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
                children: [
                  TextField(
                    controller: _searchController,
                    onChanged: (value) => setState(() => _searchQuery = value),
                    decoration: InputDecoration(
                      hintText: 'Buscar por responsable, acción o registro…',
                      prefixIcon: const Icon(LucideIcons.search, size: 18, color: SilkColors.muted),
                      suffixIcon: _searchQuery.isEmpty
                          ? null
                          : IconButton(
                              icon: const Icon(LucideIcons.x, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                setState(() => _searchQuery = '');
                              },
                            ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: const Text('Todos'),
                            selected: _entityFilter == null,
                            onSelected: (_) {
                              setState(() => _entityFilter = null);
                              unawaited(_load());
                            },
                          ),
                        ),
                        for (final entity in _auditEntities)
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text(_entityLabel(entity)),
                              selected: _entityFilter == entity,
                              onSelected: (_) {
                                setState(
                                  () => _entityFilter = _entityFilter == entity ? null : entity,
                                );
                                unawaited(_load());
                              },
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: DropdownButtonFormField<String?>(
                          initialValue: _actionFilter,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Filtrar por acción',
                            contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                          ),
                          items: [
                            const DropdownMenuItem<String?>(
                              value: null,
                              child: Text('Todas las acciones'),
                            ),
                            for (final action in _auditActions)
                              DropdownMenuItem<String?>(
                                value: action,
                                child: Text(_actionLabel(action)),
                              ),
                          ],
                          onChanged: (value) {
                            setState(() => _actionFilter = value);
                            unawaited(_load());
                          },
                        ),
                      ),
                      if (_hasActiveFilters) ...[
                        const SizedBox(width: 8),
                        IconButton.filledTonal(
                          tooltip: 'Limpiar filtros',
                          onPressed: _clearFilters,
                          icon: const Icon(LucideIcons.filterX, size: 18),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 12),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Mostrando ${visible.length} de $_total registros',
                            style: const TextStyle(fontSize: 12, color: SilkColors.muted),
                          ),
                        ),
                        if (_loading)
                          const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (visible.isEmpty)
                    const SilkCard(
                      child: Padding(
                        padding: EdgeInsets.symmetric(vertical: 28),
                        child: Column(
                          children: [
                            Icon(LucideIcons.clipboardList, size: 32, color: SilkColors.muted),
                            SizedBox(height: 8),
                            Text(
                              'No encontramos registros con los filtros seleccionados.',
                              textAlign: TextAlign.center,
                              style: TextStyle(color: SilkColors.muted, fontWeight: FontWeight.w500),
                            ),
                          ],
                        ),
                      ),
                    )
                  else
                    for (final entry in visible) ...[
                      _AuditEntryCard(entry: entry),
                      const SizedBox(height: 10),
                    ],
                ],
              ),
      ),
    );
  }
}

class _AuditEntryCard extends StatefulWidget {
  const _AuditEntryCard({required this.entry});

  final AuditLogEntry entry;

  @override
  State<_AuditEntryCard> createState() => _AuditEntryCardState();
}

class _AuditEntryCardState extends State<_AuditEntryCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final entry = widget.entry;
    final changes = _humanChanges(entry);
    final summary = _buildHumanSummary(entry, changes);
    final subtitle = _friendlyEntitySubtitle(entry);
    final badgeColor = _actionColor(entry.action);
    final shortEntityId = entry.entityId.length > 8
        ? entry.entityId.substring(0, 8)
        : entry.entityId;

    return SilkCard(
      onTap: changes.isEmpty ? null : () => setState(() => _expanded = !_expanded),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: badgeColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: badgeColor.withValues(alpha: 0.25)),
                ),
                child: Text(
                  _actionLabel(entry.action),
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: badgeColor,
                  ),
                ),
              ),
              const Spacer(),
              Text(
                formatDateTime(entry.occurredAt),
                style: const TextStyle(fontSize: 11.5, color: SilkColors.muted),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(
                  subtitle == null
                      ? _entityLabel(entry.entityType)
                      : '${_entityLabel(entry.entityType)} · $subtitle',
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: SilkColors.ink,
                  ),
                ),
              ),
              if (shortEntityId.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    color: SilkColors.background,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: SilkColors.border),
                  ),
                  child: Text(
                    '#$shortEntityId',
                    style: const TextStyle(
                      fontSize: 11,
                      fontFamily: 'monospace',
                      color: SilkColors.muted,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              const Icon(LucideIcons.user, size: 13, color: SilkColors.muted),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  '${entry.actorName} (${adminRoleLabel(entry.actorRole)})',
                  style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: SilkColors.background,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  summary,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: SilkColors.ink,
                  ),
                ),
                if (changes.isNotEmpty) ...[
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Text(
                        _expanded
                            ? 'Ocultar detalle'
                            : 'Ver detalle (${changes.length} ${changes.length == 1 ? 'dato' : 'datos'})',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: SilkColors.primary,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Icon(
                        _expanded ? LucideIcons.chevronUp : LucideIcons.chevronDown,
                        size: 14,
                        color: SilkColors.primary,
                      ),
                    ],
                  ),
                ],
                if (_expanded && changes.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const Divider(height: 1),
                  const SizedBox(height: 8),
                  for (final change in changes) ...[
                    Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            change.label,
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: SilkColors.muted,
                            ),
                          ),
                          const SizedBox(height: 2),
                          if (entry.before != null)
                            Text.rich(
                              TextSpan(
                                style: const TextStyle(fontSize: 12.5),
                                children: [
                                  TextSpan(
                                    text: change.before,
                                    style: const TextStyle(
                                      color: SilkColors.danger,
                                      decoration: TextDecoration.lineThrough,
                                    ),
                                  ),
                                  const TextSpan(
                                    text: ' → ',
                                    style: TextStyle(color: SilkColors.muted),
                                  ),
                                  TextSpan(
                                    text: change.after,
                                    style: const TextStyle(
                                      color: SilkColors.success,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            )
                          else
                            Text(
                              change.after,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: SilkColors.success,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AuditErrorState extends StatelessWidget {
  const _AuditErrorState({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(20),
    children: [
      SilkCard(
        child: Column(
          children: [
            const Icon(LucideIcons.shieldAlert, size: 36, color: SilkColors.danger),
            const SizedBox(height: 10),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(color: SilkColors.ink, fontSize: 14),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: onRetry,
              icon: const Icon(LucideIcons.refreshCw, size: 18),
              label: const Text('Reintentar'),
            ),
          ],
        ),
      ),
    ],
  );
}

class _HumanChange {
  const _HumanChange({
    required this.field,
    required this.label,
    required this.before,
    required this.after,
  });

  final String field;
  final String label;
  final String before;
  final String after;
}

String _actionLabel(String action) => switch (action) {
  'asset.create' => 'Creó activo',
  'asset.import' => 'Importó activo (Excel)',
  'movement.create' => 'Registró movimiento',
  'movement_type.create' => 'Creó tipo de movimiento',
  'movement_type.update' => 'Editó tipo de movimiento',
  'project.create' => 'Creó proyecto',
  'project.update' => 'Editó proyecto',
  'user.create' => 'Creó usuario',
  'user.update' => 'Editó usuario',
  'user.permissions' => 'Cambió permisos',
  _ => action,
};

String _entityLabel(String entity) => switch (entity) {
  'asset' => 'Activo',
  'movement' => 'Movimiento',
  'movement_type' => 'Tipo de movimiento',
  'project' => 'Proyecto',
  'user' => 'Usuario',
  _ => entity,
};

Color _actionColor(String action) {
  if (action == 'user.permissions') return const Color(0xFF7C3AED);
  if (action.endsWith('.create') || action.endsWith('.import')) return SilkColors.success;
  if (action.endsWith('.update')) return SilkColors.primary;
  return SilkColors.muted;
}

bool _isHiddenField(String field) => _hiddenFields.contains(field) || field.endsWith('Id');

String _fieldLabel(String field, String entityType) {
  if (field == 'type' && entityType == 'asset') return 'Tipo de activo';
  return switch (field) {
    'type' => 'Tipo de movimiento',
    'location' => 'Ubicación',
    'fromStatus' => 'Estado anterior',
    'toStatus' => 'Estado nuevo',
    'status' => 'Estado',
    'name' => 'Nombre',
    'code' => 'Código',
    'brand' => 'Marca',
    'serial' => 'Serial',
    'role' => 'Rol',
    'email' => 'Correo',
    'active' => 'Activo',
    'notes' => 'Observaciones',
    'description' => 'Descripción',
    'photos' => 'Fotos',
    'permissions' => 'Permisos',
    'customPermissions' => 'Permisos personalizados',
    'occurredAt' => 'Fecha y hora',
    'expectedReturnAt' => 'Devolución pactada',
    'lastMovementAt' => 'Último movimiento',
    'fromStatuses' => 'Estados permitidos',
    'requiresProject' => 'Exige proyecto',
    'requiresResponsible' => 'Exige responsable',
    'requiresPhotos' => 'Exige fotos',
    'system' => 'Incluido en el sistema',
    'address' => 'Dirección',
    'city' => 'Ciudad',
    'phone' => 'Teléfono',
    _ => field,
  };
}

String _statusLabel(String raw) => switch (raw) {
  'disponible' => 'Disponible',
  'en_uso' => 'En obra',
  'prestado' => 'En obra / Prestado',
  'mantenimiento' => 'En mantenimiento',
  'danado' => 'Dañado',
  'perdido' => 'Perdido',
  'baja' => 'De baja',
  _ => raw.replaceAll('_', ' '),
};

String _movementTypeLabel(String raw) => switch (raw) {
  'devolucion' => 'Devolución',
  'salida' => 'Salida a obra',
  'traslado' => 'Traslado entre frentes',
  'mantenimiento' => 'Envío a mantenimiento',
  'retorno' => 'Retorno de mantenimiento',
  'prestamo' => 'Préstamo',
  'baja' => 'Baja',
  'dano' => 'Reporte de daño',
  'perdida' => 'Reporte de pérdida',
  _ => _statusLabel(raw),
};

String _assetTypeLabel(String raw) => switch (raw) {
  'herramienta' => 'Herramienta',
  'equipo' => 'Equipo',
  'andamio' => 'Andamio',
  'componente' => 'Componente',
  _ => raw,
};

String _formatEnumValue(String field, String raw, String entityType) {
  if (field == 'type') {
    if (entityType == 'asset') return _assetTypeLabel(raw);
    return _movementTypeLabel(raw);
  }
  if (field == 'status' || field == 'fromStatus' || field == 'toStatus') {
    return _statusLabel(raw);
  }
  if (field == 'role') {
    return adminRoleLabel(raw);
  }
  return raw;
}

String _formatAuditValue(String field, Object? value, String entityType) {
  if (value == null || (value is String && value.isEmpty)) {
    return field == 'notes' ? 'Sin observaciones' : 'Sin dato';
  }
  if (value is bool) return value ? 'Sí' : 'No';
  if (field == 'photos' && value is List<dynamic>) {
    if (value.isEmpty) return 'Sin fotos';
    return value.length == 1 ? '1 foto' : '${value.length} fotos';
  }
  if (field == 'fromStatuses' && value is List<dynamic>) {
    if (value.isEmpty) return 'Ninguno';
    return value.map((e) => _statusLabel(e.toString())).join(', ');
  }
  if (field == 'permissions' && value is List<dynamic>) {
    return '${value.length} ${value.length == 1 ? 'permiso' : 'permisos'}';
  }
  if (value is List<dynamic>) {
    return value.isEmpty ? 'Ninguno' : '${value.length} elemento(s)';
  }
  if (value is String) {
    if (field == 'occurredAt' ||
        field == 'expectedReturnAt' ||
        field == 'lastMovementAt' ||
        _isoDateRegex.hasMatch(value)) {
      return formatDateTime(DateTime.tryParse(value));
    }
    if (_uuidRegex.hasMatch(value)) return 'Referencia interna';
    return _formatEnumValue(field, value, entityType);
  }
  if (value is num) return value.toString();
  return 'Detalle registrado';
}

List<_HumanChange> _humanChanges(AuditLogEntry entry) {
  final result = <_HumanChange>[];
  for (final field in entry.changedFields) {
    if (_isHiddenField(field)) continue;
    final rawBefore = entry.before?[field];
    final rawAfter = entry.after?[field];
    if ((rawBefore is String && _uuidRegex.hasMatch(rawBefore)) ||
        (rawAfter is String && _uuidRegex.hasMatch(rawAfter))) {
      continue;
    }
    result.add(
      _HumanChange(
        field: field,
        label: _fieldLabel(field, entry.entityType),
        before: _formatAuditValue(field, rawBefore, entry.entityType),
        after: _formatAuditValue(field, rawAfter, entry.entityType),
      ),
    );
  }
  return result;
}

String? _pickString(Map<String, dynamic>? map, String key) {
  final value = map?[key];
  if (value is String && value.isNotEmpty && !_uuidRegex.hasMatch(value)) {
    return value;
  }
  return null;
}

String? _friendlyEntitySubtitle(AuditLogEntry entry) {
  final snap = entry.after ?? entry.before;
  if (entry.entityType == 'asset') {
    final code = _pickString(snap, 'code');
    final name = _pickString(snap, 'name');
    if (code != null && name != null) return '$code · $name';
    return code ?? name;
  }
  if (entry.entityType == 'movement') {
    final rawType = _pickString(snap, 'type');
    final typeLabel = rawType == null ? null : _formatEnumValue('type', rawType, 'movement');
    final location = _pickString(snap, 'location');
    if (typeLabel != null && location != null) return '$typeLabel · $location';
    return typeLabel ?? location;
  }
  if (entry.entityType == 'project') {
    final code = _pickString(snap, 'code');
    final name = _pickString(snap, 'name');
    if (code != null && name != null) return '$code · $name';
    return name ?? code;
  }
  if (entry.entityType == 'user') {
    return _pickString(snap, 'name') ?? _pickString(snap, 'email');
  }
  if (entry.entityType == 'movement_type') {
    return _pickString(snap, 'name');
  }
  return null;
}

String _buildHumanSummary(AuditLogEntry entry, List<_HumanChange> changes) {
  final after = entry.after;

  if (entry.entityType == 'movement' && entry.before == null) {
    final rawType = _pickString(after, 'type');
    final typeLabel = rawType == null ? 'Movimiento' : _formatEnumValue('type', rawType, 'movement');
    final location = _pickString(after, 'location');
    final fromStatus = _pickString(after, 'fromStatus');
    final toStatus = _pickString(after, 'toStatus');
    final head = location != null ? '$typeLabel en $location' : typeLabel;
    if (fromStatus != null && toStatus != null) {
      return '$head · ${_statusLabel(fromStatus)} → ${_statusLabel(toStatus)}';
    }
    return head;
  }

  if (entry.entityType == 'asset' && entry.before == null) {
    final rawType = _pickString(after, 'type');
    final typeLabel = rawType == null ? 'Activo' : _formatEnumValue('type', rawType, 'asset');
    final name = _pickString(after, 'name');
    final code = _pickString(after, 'code');
    final status = _pickString(after, 'status');
    final buffer = StringBuffer(name != null ? '$typeLabel «$name»' : typeLabel);
    if (code != null) buffer.write(' ($code)');
    if (status != null) buffer.write(' · ${_statusLabel(status)}');
    return buffer.toString();
  }

  if (entry.before != null) {
    if (changes.isEmpty) return 'Actualización registrada';
    if (changes.length == 1) {
      final only = changes.first;
      return '${only.label}: ${only.before} → ${only.after}';
    }
    final preview = changes.take(3).map((c) => c.label).join(', ');
    final extra = changes.length > 3 ? ' y ${changes.length - 3} más' : '';
    return 'Actualizó $preview$extra';
  }

  final name = _pickString(after, 'name');
  if (entry.entityType == 'user' && name != null) {
    final role = _pickString(after, 'role');
    return role != null ? '$name · ${adminRoleLabel(role)}' : name;
  }
  if (name != null) {
    return '${_entityLabel(entry.entityType)} «$name»';
  }
  return changes.isNotEmpty ? '${changes.length} dato(s) registrado(s)' : 'Registro creado';
}

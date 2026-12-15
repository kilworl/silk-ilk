import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Roles válidos en SILK.
const kAdminRoles = <String>['admin', 'bodega', 'campo', 'cliente'];

/// Etiqueta legible para cada rol.
String adminRoleLabel(String role) => switch (role) {
  'admin' => 'Administrador',
  'bodega' => 'Bodega',
  'campo' => 'Campo',
  'cliente' => 'Cliente',
  _ => role,
};

/// Descripción breve de cada rol (igual que en web).
String adminRoleDescription(String role) => switch (role) {
  'admin' => 'Control total: catálogo, usuarios, proyectos, tipos de movimiento y auditoría.',
  'bodega' => 'Gestiona inventario, carga masiva, etiquetas QR y movimientos.',
  'campo' => 'Consulta activos y registra movimientos desde obra con GPS y fotos.',
  'cliente' => 'Consulta de solo lectura del inventario y exportación de reportes.',
  _ => '',
};

/// Usuario devuelto por `GET /users`, `POST /users`, `PATCH /users/:id` y `PUT /users/:id/permissions`.
class AdminUser {
  const AdminUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.active,
    required this.permissions,
    required this.customPermissions,
    this.createdAt,
  });

  factory AdminUser.fromJson(Map<String, dynamic> json) {
    final rawPerms = json['permissions'];
    final permissions = rawPerms is List<dynamic>
        ? rawPerms.map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
        : const <String>[];
    return AdminUser(
      id: _asString(json['id']),
      name: _asString(json['name'], fallback: 'Sin nombre'),
      email: _asString(json['email']),
      role: _asString(json['role'], fallback: 'campo'),
      active: _asBool(json['active'], fallback: true),
      permissions: permissions,
      customPermissions: _asBool(json['customPermissions']),
      createdAt: _asDateTime(json['createdAt']),
    );
  }

  final String id;
  final String name;
  final String email;
  final String role;
  final bool active;
  final List<String> permissions;
  final bool customPermissions;
  final DateTime? createdAt;

  AdminUser copyWith({
    String? name,
    String? role,
    bool? active,
    List<String>? permissions,
    bool? customPermissions,
  }) => AdminUser(
    id: id,
    name: name ?? this.name,
    email: email,
    role: role ?? this.role,
    active: active ?? this.active,
    permissions: permissions ?? this.permissions,
    customPermissions: customPermissions ?? this.customPermissions,
    createdAt: createdAt,
  );
}

/// Definición de un permiso individual dentro de un módulo.
class PermissionDefinition {
  const PermissionDefinition({
    required this.module,
    required this.key,
    required this.label,
  });

  factory PermissionDefinition.fromJson(Map<String, dynamic> json) => PermissionDefinition(
    module: _asString(json['module'], fallback: 'General'),
    key: _asString(json['key']),
    label: _asString(json['label']),
  );

  final String module;
  final String key;
  final String label;
}

/// Catálogo de permisos y plantilla por rol (`GET /permissions`).
class PermissionCatalog {
  const PermissionCatalog({
    required this.permissions,
    required this.roles,
  });

  factory PermissionCatalog.fromJson(Map<String, dynamic> json) {
    final rawPermissions = json['permissions'];
    final permissions = rawPermissions is List<dynamic>
        ? rawPermissions.whereType<Map<String, dynamic>>().map(PermissionDefinition.fromJson).toList()
        : const <PermissionDefinition>[];
    final rawRoles = json['roles'];
    final roles = <String, List<String>>{};
    if (rawRoles is Map<String, dynamic>) {
      for (final entry in rawRoles.entries) {
        final value = entry.value;
        if (value is List<dynamic>) {
          roles[entry.key] = value.map((e) => e.toString()).toList();
        }
      }
    }
    return PermissionCatalog(permissions: permissions, roles: roles);
  }

  final List<PermissionDefinition> permissions;
  final Map<String, List<String>> roles;

  /// Agrupa los permisos conservando el orden de módulos del servidor.
  Map<String, List<PermissionDefinition>> get groupedByModule {
    final groups = <String, List<PermissionDefinition>>{};
    for (final item in permissions) {
      groups.putIfAbsent(item.module, () => <PermissionDefinition>[]).add(item);
    }
    return groups;
  }

  List<String> defaultsForRole(String role) => roles[role] ?? const <String>[];
}

/// Registro individual de `GET /audit-log`.
class AuditLogEntry {
  const AuditLogEntry({
    required this.id,
    required this.actorId,
    required this.actorName,
    required this.actorRole,
    required this.action,
    required this.entityType,
    required this.entityId,
    required this.before,
    required this.after,
    required this.changedFields,
    required this.occurredAt,
  });

  factory AuditLogEntry.fromJson(Map<String, dynamic> json) {
    final rawFields = json['changedFields'];
    final changedFields = rawFields is List<dynamic>
        ? rawFields.map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
        : const <String>[];
    return AuditLogEntry(
      id: _asString(json['id']),
      actorId: _asString(json['actorId']),
      actorName: _asString(json['actorName'], fallback: 'Sistema'),
      actorRole: _asString(json['actorRole'], fallback: 'admin'),
      action: _asString(json['action']),
      entityType: _asString(json['entityType']),
      entityId: _asString(json['entityId']),
      before: _asMap(json['before']),
      after: _asMap(json['after']),
      changedFields: changedFields,
      occurredAt: _asDateTime(json['occurredAt']) ?? DateTime.now(),
    );
  }

  final String id;
  final String actorId;
  final String actorName;
  final String actorRole;
  final String action;
  final String entityType;
  final String entityId;
  final Map<String, dynamic>? before;
  final Map<String, dynamic>? after;
  final List<String> changedFields;
  final DateTime occurredAt;
}

/// Respuesta paginada de `GET /audit-log`.
class AuditLogPage {
  const AuditLogPage({required this.total, required this.items});

  final int total;
  final List<AuditLogEntry> items;
}

/// Repositorio de administración de usuarios, permisos y bitácora de auditoría.
class AdminSecurityRepository {
  const AdminSecurityRepository(this._api);

  final ApiClient _api;

  Future<List<AdminUser>> listUsers({bool includeInactive = true, String? role}) async {
    final query = <String, dynamic>{
      if (includeInactive) 'includeInactive': 'true',
      if (role != null && role.isNotEmpty) 'role': role,
    };
    final json = await _api.get('/users', query: query);
    final raw = json['items'];
    if (raw is! List<dynamic>) return const <AdminUser>[];
    return raw.whereType<Map<String, dynamic>>().map(AdminUser.fromJson).toList();
  }

  Future<PermissionCatalog> getPermissionCatalog() async {
    final json = await _api.get('/permissions');
    return PermissionCatalog.fromJson(json);
  }

  Future<AdminUser> createUser({
    required String name,
    required String email,
    required String role,
    required String password,
  }) async {
    final json = await _api.post('/users', <String, dynamic>{
      'name': name.trim(),
      'email': email.trim().toLowerCase(),
      'role': role,
      'password': password,
    });
    return AdminUser.fromJson(json);
  }

  Future<AdminUser> updateUser(
    String id, {
    String? name,
    String? role,
    bool? active,
    String? password,
  }) async {
    final body = <String, dynamic>{
      if (name != null) 'name': name.trim(),
      'role': ?role,
      'active': ?active,
      if (password != null && password.isNotEmpty) 'password': password,
    };
    final json = await _api.patch('/users/${Uri.encodeComponent(id)}', body);
    return AdminUser.fromJson(json);
  }

  /// Asigna permisos personalizados; `null` restaura la plantilla del rol.
  Future<AdminUser> updateUserPermissions(String id, List<String>? permissions) async {
    final json = await _api.put('/users/${Uri.encodeComponent(id)}/permissions', <String, dynamic>{
      'permissions': permissions,
    });
    return AdminUser.fromJson(json);
  }

  Future<AuditLogPage> listAuditLogs({
    String? entity,
    String? action,
    int limit = 60,
    int offset = 0,
  }) async {
    final query = <String, dynamic>{
      'limit': limit,
      if (offset > 0) 'offset': offset,
      if (entity != null && entity.isNotEmpty) 'entityType': entity,
      if (action != null && action.isNotEmpty) 'action': action,
    };
    final json = await _api.get('/audit-log', query: query);
    final raw = json['items'];
    final items = raw is List<dynamic>
        ? raw.whereType<Map<String, dynamic>>().map(AuditLogEntry.fromJson).toList()
        : const <AuditLogEntry>[];
    final total = _asInt(json['total']) ?? items.length;
    return AuditLogPage(total: total, items: items);
  }
}

final adminSecurityRepositoryProvider = Provider<AdminSecurityRepository>(
  (ref) => AdminSecurityRepository(ref.watch(apiClientProvider)),
);

String _asString(Object? value, {String fallback = ''}) {
  if (value == null) return fallback;
  final text = value.toString().trim();
  return text.isEmpty ? fallback : text;
}

bool _asBool(Object? value, {bool fallback = false}) {
  if (value is bool) return value;
  if (value is num) return value != 0;
  if (value is String) {
    final lower = value.trim().toLowerCase();
    if (lower == 'true' || lower == '1') return true;
    if (lower == 'false' || lower == '0') return false;
  }
  return fallback;
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value);
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

Map<String, dynamic>? _asMap(Object? value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) {
    return value.map((key, val) => MapEntry(key.toString(), val));
  }
  return null;
}

import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../domain/entities/catalog.dart';

abstract final class CatalogModel {
  static Project projectFromJson(Map<String, dynamic> j) =>
      Project(id: j['id'] as String, code: j['code'] as String, name: j['name'] as String);

  static Person personFromJson(Map<String, dynamic> j) =>
      Person(id: j['id'] as String, name: j['name'] as String, role: j['role'] as String);

  static MovementType movementTypeFromJson(Map<String, dynamic> j) => MovementType(
    apiValue: j['code'] as String,
    label: j['name'] as String,
    description: j['description'] as String?,
    from: [for (final s in (j['fromStatuses'] as List<dynamic>).cast<String>()) AssetStatus.parse(s)],
    to: j['toStatus'] == null ? null : AssetStatus.parse(j['toStatus'] as String),
    requiresProject: j['requiresProject'] as bool? ?? false,
    requiresResponsible: j['requiresResponsible'] as bool? ?? false,
    requiresPhotos: j['requiresPhotos'] as bool? ?? false,
    system: j['system'] as bool? ?? false,
    active: j['active'] as bool? ?? true,
  );

  static Map<String, dynamic> movementTypeToJson(MovementType t) => {
    'code': t.apiValue,
    'name': t.label,
    'description': t.description,
    'fromStatuses': [for (final s in t.from) s.apiValue],
    'toStatus': t.to?.apiValue,
    'requiresProject': t.requiresProject,
    'requiresResponsible': t.requiresResponsible,
    'requiresPhotos': t.requiresPhotos,
    'system': t.system,
    'active': t.active,
  };

  static Map<String, dynamic> toJson(Catalog c) => {
    'projects': [
      for (final p in c.projects) {'id': p.id, 'code': p.code, 'name': p.name},
    ],
    'people': [
      for (final p in c.people) {'id': p.id, 'name': p.name, 'role': p.role},
    ],
    'movementTypes': [for (final t in c.movementTypes) movementTypeToJson(t)],
  };

  static Catalog fromJson(Map<String, dynamic> j) => Catalog(
    projects: (j['projects'] as List<dynamic>).cast<Map<String, dynamic>>().map(projectFromJson).toList(),
    people: (j['people'] as List<dynamic>).cast<Map<String, dynamic>>().map(personFromJson).toList(),
    // Cachés anteriores a los tipos configurables no traen la lista: usa los del sistema.
    movementTypes: j['movementTypes'] == null
        ? MovementType.builtIns
        : (j['movementTypes'] as List<dynamic>)
              .cast<Map<String, dynamic>>()
              .map(movementTypeFromJson)
              .toList(),
  );
}

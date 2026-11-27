import '../../domain/entities/catalog.dart';

abstract final class CatalogModel {
  static Project projectFromJson(Map<String, dynamic> j) =>
      Project(id: j['id'] as String, code: j['code'] as String, name: j['name'] as String);

  static Person personFromJson(Map<String, dynamic> j) =>
      Person(id: j['id'] as String, name: j['name'] as String, role: j['role'] as String);

  static Map<String, dynamic> toJson(Catalog c) => {
    'projects': [
      for (final p in c.projects) {'id': p.id, 'code': p.code, 'name': p.name},
    ],
    'people': [
      for (final p in c.people) {'id': p.id, 'name': p.name, 'role': p.role},
    ],
  };

  static Catalog fromJson(Map<String, dynamic> j) => Catalog(
    projects: (j['projects'] as List<dynamic>).cast<Map<String, dynamic>>().map(projectFromJson).toList(),
    people: (j['people'] as List<dynamic>).cast<Map<String, dynamic>>().map(personFromJson).toList(),
  );
}

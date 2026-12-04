import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';

class Project {
  const Project({required this.id, required this.code, required this.name});

  final String id;
  final String code;
  final String name;

  String get display => '$code · $name';
}

class Person {
  const Person({required this.id, required this.name, required this.role});

  final String id;
  final String name;
  final String role;
}

/// Proyectos, personas y tipos de movimiento disponibles sin conexión.
class Catalog {
  const Catalog({required this.projects, required this.people, this.movementTypes = MovementType.builtIns});

  final List<Project> projects;
  final List<Person> people;

  /// Tipos del sistema + personalizados activos o no (la caché más reciente).
  final List<MovementType> movementTypes;

  /// Tipos que se pueden registrar sobre un activo en [status].
  List<MovementType> allowedFor(AssetStatus status) =>
      MovementType.allowedFor(status, catalog: movementTypes);

  MovementType movementType(String code) => MovementType.parse(code, catalog: movementTypes);

  Project? project(String? id) => projects.where((p) => p.id == id).firstOrNull;
  Person? person(String? id) => people.where((p) => p.id == id).firstOrNull;
}

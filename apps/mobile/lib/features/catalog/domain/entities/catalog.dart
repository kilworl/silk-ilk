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

/// Proyectos y personas disponibles para asignar un activo.
class Catalog {
  const Catalog({required this.projects, required this.people});

  final List<Project> projects;
  final List<Person> people;

  Project? project(String? id) => projects.where((p) => p.id == id).firstOrNull;
  Person? person(String? id) => people.where((p) => p.id == id).firstOrNull;
}

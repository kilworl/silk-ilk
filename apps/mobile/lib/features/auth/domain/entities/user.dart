enum Role {
  admin,
  bodega,
  campo,
  cliente;

  static Role parse(String value) =>
      Role.values.firstWhere((r) => r.name == value, orElse: () => Role.cliente);

  /// Solo estos roles registran movimientos desde campo.
  bool get canRegisterMovements => this != Role.cliente;

  /// Mismo criterio que la API (permiso alert:read).
  bool get canViewAlerts => this == Role.admin || this == Role.bodega;

  String get label => switch (this) {
    Role.admin => 'Admin',
    Role.bodega => 'Bodega',
    Role.campo => 'Campo',
    Role.cliente => 'Cliente',
  };
}

class User {
  const User({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.permissions = const [],
  });

  final String id;
  final String name;
  final String email;
  final Role role;

  /// Permisos efectivos que asigna el admin (o los de su rol).
  final List<String> permissions;

  bool can(String permission) => permissions.contains(permission);
}

class Session {
  const Session({required this.token, required this.user});

  final String token;
  final User user;
}

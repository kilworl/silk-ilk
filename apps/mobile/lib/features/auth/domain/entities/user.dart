enum Role {
  admin,
  bodega,
  campo,
  cliente;

  static Role parse(String value) =>
      Role.values.firstWhere((r) => r.name == value, orElse: () => Role.cliente);

  /// Solo estos roles registran movimientos desde campo.
  bool get canRegisterMovements => this != Role.cliente;
}

class User {
  const User({required this.id, required this.name, required this.email, required this.role});

  final String id;
  final String name;
  final String email;
  final Role role;
}

class Session {
  const Session({required this.token, required this.user});

  final String token;
  final User user;
}

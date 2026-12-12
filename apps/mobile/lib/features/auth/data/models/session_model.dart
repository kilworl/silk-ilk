import 'dart:convert';

import '../../domain/entities/user.dart';

/// Conversión JSON ↔ entidades. Las entidades de dominio no conocen JSON.
abstract final class SessionModel {
  static User userFromJson(Map<String, dynamic> json) => User(
    id: json['id'] as String,
    name: json['name'] as String,
    email: json['email'] as String,
    role: Role.parse(json['role'] as String),
    permissions: [for (final p in (json['permissions'] as List<dynamic>? ?? const [])) p.toString()],
  );

  static Map<String, dynamic> userToJson(User user) => {
    'id': user.id,
    'name': user.name,
    'email': user.email,
    'role': user.role.name,
    'permissions': user.permissions,
  };

  static Session fromJson(Map<String, dynamic> json) =>
      Session(token: json['token'] as String, user: userFromJson(json['user'] as Map<String, dynamic>));

  static String encodeUser(User user) => jsonEncode(userToJson(user));

  static User decodeUser(String raw) => userFromJson(jsonDecode(raw) as Map<String, dynamic>);
}

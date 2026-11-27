import '../../../../core/error/failure.dart';
import '../entities/user.dart';
import '../repositories/auth_repository.dart';

class Login {
  const Login(this._repository);

  final AuthRepository _repository;

  Future<Session> call({required String email, required String password}) {
    final normalized = email.trim().toLowerCase();
    if (!normalized.contains('@')) throw const BusinessFailure('Escribe un correo válido.');
    if (password.isEmpty) throw const BusinessFailure('Escribe tu contraseña.');
    return _repository.login(email: normalized, password: password);
  }
}

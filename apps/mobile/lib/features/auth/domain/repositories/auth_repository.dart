import '../entities/user.dart';

abstract interface class AuthRepository {
  Future<Session> login({required String email, required String password});
  Future<Session?> restore();
  Future<void> logout();
}

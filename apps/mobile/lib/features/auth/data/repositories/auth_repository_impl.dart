import '../../../../core/storage/key_value_store.dart';
import '../../../../core/storage/token_storage.dart';
import '../../domain/entities/user.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/auth_remote_data_source.dart';
import '../models/session_model.dart';

class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl({required this._remote, required this._tokens, required this._store});

  static const _userKey = 'current_user';

  final AuthRemoteDataSource _remote;
  final TokenStorage _tokens;
  final KeyValueStore _store;

  @override
  Future<Session> login({required String email, required String password}) async {
    final session = await _remote.login(email, password);
    await _tokens.write(session.token);
    await _store.put(_userKey, SessionModel.encodeUser(session.user));
    return session;
  }

  /// Restaura la sesión sin red: en obra se debe poder abrir la app sin señal.
  @override
  Future<Session?> restore() async {
    final token = await _tokens.read();
    final rawUser = _store.get(_userKey);
    if (token == null || rawUser == null) return null;
    return Session(token: token, user: SessionModel.decodeUser(rawUser));
  }

  @override
  Future<void> logout() async {
    await _tokens.clear();
    await _store.delete(_userKey);
  }
}

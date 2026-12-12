import '../../../../core/network/api_client.dart';
import '../../domain/entities/user.dart';
import '../models/session_model.dart';

class AuthRemoteDataSource {
  const AuthRemoteDataSource(this._api);

  final ApiClient _api;

  Future<Session> login(String email, String password) async =>
      SessionModel.fromJson(
        await _api.post('/auth/login', {'email': email, 'password': password}),
      );
}

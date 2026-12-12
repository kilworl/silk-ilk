import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../data/datasources/auth_remote_data_source.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../../domain/entities/user.dart';
import '../../domain/repositories/auth_repository.dart';
import '../../domain/usecases/login.dart';

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepositoryImpl(
    remote: AuthRemoteDataSource(ref.watch(apiClientProvider)),
    tokens: ref.watch(tokenStorageProvider),
    store: ref.watch(sessionStoreProvider),
  ),
);

final loginUseCaseProvider = Provider((ref) => Login(ref.watch(authRepositoryProvider)));

/// Estado de sesión global. `null` = sin sesión.
class AuthController extends AsyncNotifier<Session?> {
  @override
  Future<Session?> build() => ref.read(authRepositoryProvider).restore();

  Future<void> login(String email, String password) async {
    state = const AsyncLoading();
    state = await AsyncValue.guard(
      () => ref.read(loginUseCaseProvider).call(email: email, password: password),
    );
  }

  Future<void> logout() async {
    await ref.read(authRepositoryProvider).logout();
    state = const AsyncData(null);
  }
}

final authControllerProvider = AsyncNotifierProvider<AuthController, Session?>(AuthController.new);

/// Permisos actuales desde la API, para que un cambio del admin se note sin volver a entrar.
/// Sin conexión usa los que llegaron al iniciar sesión.
final myPermissionsProvider = FutureProvider.autoDispose<Set<String>>((ref) async {
  final session = ref.watch(authControllerProvider).value;
  final cached = {...?session?.user.permissions};
  if (session == null) return cached;
  try {
    final me = await ref.read(apiClientProvider).get('/auth/me');
    final list = me['permissions'];
    return list is List ? {for (final p in list) p.toString()} : cached;
  } catch (_) {
    return cached;
  }
});

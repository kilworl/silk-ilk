import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../location/location_service.dart';
import '../network/api_client.dart';
import '../network/connectivity_service.dart';
import '../storage/key_value_store.dart';
import '../storage/token_storage.dart';
import '../utils/clock.dart';

/// Almacenes locales: se abren en `main()` y se inyectan con `overrideWithValue`.
/// En pruebas se reemplazan por [MemoryKeyValueStore].
final sessionStoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('sessionStore'));
final assetCacheStoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('assetCache'));
final catalogStoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('catalogStore'));
final pendingMovementsStoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('pending'));
final dashboardStoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('dashboard'));

final tokenStorageProvider = Provider<TokenStorage>((ref) => SecureTokenStorage());

final dioProvider = Provider<Dio>(
  (ref) => Dio(
    BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: AppConfig.requestTimeout,
      receiveTimeout: AppConfig.requestTimeout,
      contentType: 'application/json',
    ),
  ),
);

final apiClientProvider = Provider<ApiClient>(
  (ref) => ApiClient(dio: ref.watch(dioProvider), tokens: ref.watch(tokenStorageProvider)),
);

final connectivityServiceProvider = Provider<ConnectivityService>((ref) => ConnectivityPlusService());

final onlineStatusProvider = StreamProvider<bool>(
  (ref) => ref.watch(connectivityServiceProvider).onStatusChange,
);

final locationServiceProvider = Provider<LocationService>((ref) => const GeolocatorLocationService());
final clockProvider = Provider<Clock>((ref) => const SystemClock());
final idGeneratorProvider = Provider<IdGenerator>((ref) => const UuidGenerator());

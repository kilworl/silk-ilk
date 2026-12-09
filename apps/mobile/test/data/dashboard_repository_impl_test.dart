import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/network/api_client.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_category.dart';
import 'package:silk_mobile/features/auth/domain/entities/user.dart';
import 'package:silk_mobile/features/dashboard/data/repositories/dashboard_repository_impl.dart';
import 'package:silk_mobile/features/dashboard/domain/entities/dashboard_summary.dart';
import 'package:silk_mobile/features/dashboard/domain/usecases/get_dashboard_summary.dart';

class MockApi extends Mock implements ApiClient {}

void main() {
  late MockApi api;
  late MemoryKeyValueStore store;
  late DashboardRepositoryImpl repository;
  final now = DateTime.utc(2026, 12, 9, 15);

  setUp(() {
    api = MockApi();
    store = MemoryKeyValueStore();
    repository = DashboardRepositoryImpl(api: api, store: store, now: () => now);
    when(() => api.get('/dashboard')).thenAnswer((_) async => {'totalAssets': 12, 'movementsToday': 3});
    when(() => api.get('/alerts')).thenAnswer(
      (_) async => {
        'alerts': [
          {'type': 'sin_devolver'},
          {'type': 'sin_devolver'},
          {'type': 'mantenimiento_prolongado'},
        ],
      },
    );
  });

  test('combina tablero y alertas y guarda una copia', () async {
    final summary = await repository.load(includeAlerts: true);
    expect(summary.totalAssets, 12);
    expect(summary.movementsToday, 3);
    expect(summary.alerts![AlertKind.sinDevolver], 2);
    expect(summary.alerts![AlertKind.usoProlongado], 0);
    expect(summary.alerts![AlertKind.mantenimientoProlongado], 1);
    expect(summary.fromCache, isFalse);
    expect(store.get('summary'), isNotNull);
  });

  test('sin permiso de alertas no llama a /alerts', () async {
    final summary = await repository.load(includeAlerts: false);
    expect(summary.alerts, isNull);
    verifyNever(() => api.get('/alerts'));
  });

  test('sin señal devuelve la última copia marcada como guardada', () async {
    await repository.load(includeAlerts: true);
    when(() => api.get('/dashboard')).thenThrow(const NetworkFailure());
    final cached = await repository.load(includeAlerts: true);
    expect(cached.fromCache, isTrue);
    expect(cached.totalAssets, 12);
    expect(cached.alerts![AlertKind.sinDevolver], 2);
  });

  test('sin señal y sin copia propaga el error', () async {
    when(() => api.get('/dashboard')).thenThrow(const NetworkFailure());
    expect(() => repository.load(includeAlerts: false), throwsA(isA<NetworkFailure>()));
  });

  test('GetDashboardSummary pide alertas solo para admin y bodega', () async {
    final useCase = GetDashboardSummary(repository);
    expect((await useCase(Role.bodega)).alerts, isNotNull);
    expect((await useCase(Role.campo)).alerts, isNull);
    expect((await useCase(Role.cliente)).alerts, isNull);
  });

  test('MovementCategory agrupa códigos como el panel web', () {
    expect(MovementCategory.of('envio_mantenimiento'), MovementCategory.mantenimiento);
    expect(MovementCategory.of('retorno_mantenimiento'), MovementCategory.mantenimiento);
    expect(MovementCategory.of('reporte_dano'), MovementCategory.dano);
    expect(MovementCategory.of('calibracion'), MovementCategory.otro);
  });
}

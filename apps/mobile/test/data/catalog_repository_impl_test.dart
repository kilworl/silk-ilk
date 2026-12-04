import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/network/api_client.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_type.dart';
import 'package:silk_mobile/features/catalog/data/repositories/catalog_repository_impl.dart';

class MockApi extends Mock implements ApiClient {}

const _custom = {
  'id': 'mt-1',
  'code': 'cuarentena',
  'name': 'Cuarentena',
  'description': 'Aislar un activo sospechoso',
  'fromStatuses': ['disponible', 'danado'],
  'toStatus': 'mantenimiento',
  'requiresProject': false,
  'requiresResponsible': true,
  'requiresPhotos': true,
  'system': false,
  'active': true,
};

void main() {
  late MockApi api;
  late MemoryKeyValueStore store;
  late CatalogRepositoryImpl repository;

  void online({Object? movementTypes}) {
    when(() => api.get('/projects')).thenAnswer(
      (_) async => {
        'items': [
          {'id': 'p1', 'code': 'P-1', 'name': 'Manga'},
        ],
      },
    );
    when(() => api.get('/users')).thenAnswer(
      (_) async => {
        'items': [
          {'id': 'u1', 'name': 'Ana', 'role': 'residente'},
        ],
      },
    );
    if (movementTypes is Failure) {
      when(() => api.get('/movement-types')).thenThrow(movementTypes);
    } else {
      when(() => api.get('/movement-types')).thenAnswer(
        (_) async => {
          'items': [
            ...MovementType.builtIns.map(
              (t) => {
                'id': t.apiValue,
                'code': t.apiValue,
                'name': t.label,
                'fromStatuses': [for (final s in t.from) s.apiValue],
                'toStatus': t.to?.apiValue,
                'requiresProject': t.requiresProject,
                'requiresResponsible': t.requiresResponsible,
                'requiresPhotos': t.requiresPhotos,
                'system': true,
                'active': true,
              },
            ),
            _custom,
          ],
        },
      );
    }
  }

  setUp(() {
    api = MockApi();
    store = MemoryKeyValueStore();
    repository = CatalogRepositoryImpl(api: api, store: store);
  });

  test('con señal trae los tipos personalizados con sus reglas', () async {
    online();
    final catalog = await repository.load();
    final custom = catalog.movementType('cuarentena');
    expect(custom.label, 'Cuarentena');
    expect(custom.system, isFalse);
    expect(custom.to, AssetStatus.mantenimiento);
    expect(custom.requiresPhotos, isTrue);
    expect(custom.responsibleRule, FieldRule.required);
    expect(catalog.allowedFor(AssetStatus.disponible), contains(custom));
    expect(catalog.allowedFor(AssetStatus.enUso), isNot(contains(custom)));
  });

  test('sin señal usa la última copia guardada, incluidos los tipos personalizados', () async {
    online();
    await repository.load();

    final offline = MockApi();
    when(() => offline.get(any())).thenThrow(const NetworkFailure());
    final catalog = await CatalogRepositoryImpl(api: offline, store: store).load();

    expect(catalog.projects.single.name, 'Manga');
    expect(catalog.movementType('cuarentena').requiresPhotos, isTrue);
    expect(catalog.allowedFor(AssetStatus.danado).map((t) => t.apiValue), contains('cuarentena'));
  });

  test('una caché anterior a los tipos configurables usa los del sistema', () async {
    await store.put(
      'catalog',
      jsonEncode({
        'projects': [
          {'id': 'p1', 'code': 'P-1', 'name': 'Manga'},
        ],
        'people': <Object>[],
      }),
    );
    when(() => api.get(any())).thenThrow(const NetworkFailure());
    final catalog = await repository.load();
    expect(catalog.movementTypes, MovementType.builtIns);
  });

  test('si el backend aún no tiene /movement-types usa los del sistema', () async {
    online(movementTypes: const NotFoundFailure());
    final catalog = await repository.load();
    expect(catalog.movementTypes.map((t) => t.apiValue), MovementType.builtIns.map((t) => t.apiValue));
  });

  test('sin señal y sin copia informa el problema', () async {
    when(() => api.get(any())).thenThrow(const NetworkFailure());
    expect(repository.load(), throwsA(isA<NetworkFailure>()));
  });
}

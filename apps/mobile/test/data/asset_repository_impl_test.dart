import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/features/assets/data/datasources/asset_cache_data_source.dart';
import 'package:silk_mobile/features/assets/data/datasources/asset_remote_data_source.dart';
import 'package:silk_mobile/features/assets/data/repositories/asset_repository_impl.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset.dart';
import 'package:silk_mobile/features/assets/domain/repositories/asset_repository.dart';

import '../helpers/fakes.dart';

class MockAssetRemote extends Mock implements AssetRemoteDataSource {}

void main() {
  late MockAssetRemote remote;
  late AssetCacheDataSource cache;
  late AssetRepositoryImpl repository;

  setUpAll(() => registerFallbackValue(const AssetFilter()));

  setUp(() {
    remote = MockAssetRemote();
    cache = AssetCacheDataSource(MemoryKeyValueStore());
    repository = AssetRepositoryImpl(remote: remote, cache: cache);
  });

  test('con señal consulta la API y guarda copia local', () async {
    when(() => remote.findByCode('AND-000001')).thenAnswer((_) async => availableAsset);
    expect((await repository.findByCode('AND-000001')).id, 'asset-1');
    expect(cache.byCode('AND-000001')?.name, availableAsset.name);
  });

  test('sin señal resuelve el escaneo desde la caché', () async {
    await cache.save([availableAsset]);
    when(() => remote.findByCode(any())).thenThrow(const NetworkFailure());
    expect((await repository.findByCode('AND-000001')).code, 'AND-000001');
  });

  test('sin señal y sin caché informa el problema', () async {
    when(() => remote.findByCode(any())).thenThrow(const NetworkFailure());
    expect(() => repository.findByCode('AND-000999'), throwsA(isA<NetworkFailure>()));
  });

  test('list offline filtra la caché por estado y texto', () async {
    await cache.save([availableAsset]);
    when(() => remote.list(any())).thenThrow(const NetworkFailure());
    expect(await repository.list(const AssetFilter(status: AssetStatus.enUso)), isEmpty);
    expect(await repository.list(const AssetFilter(search: 'andamio')), hasLength(1));
  });
}

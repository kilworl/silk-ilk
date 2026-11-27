import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../data/repositories/catalog_repository_impl.dart';
import '../../domain/entities/catalog.dart';
import '../../domain/repositories/catalog_repository.dart';
import '../../domain/usecases/get_catalog.dart';

final catalogRepositoryProvider = Provider<CatalogRepository>(
  (ref) => CatalogRepositoryImpl(api: ref.watch(apiClientProvider), store: ref.watch(catalogStoreProvider)),
);

final catalogProvider = FutureProvider<Catalog>(
  (ref) => GetCatalog(ref.watch(catalogRepositoryProvider)).call(),
);

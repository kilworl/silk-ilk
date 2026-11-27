import '../entities/catalog.dart';
import '../repositories/catalog_repository.dart';

class GetCatalog {
  const GetCatalog(this._repository);

  final CatalogRepository _repository;

  Future<Catalog> call() => _repository.load();
}

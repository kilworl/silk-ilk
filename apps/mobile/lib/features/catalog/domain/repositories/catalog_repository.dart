import '../entities/catalog.dart';

abstract interface class CatalogRepository {
  /// Catálogo actual; sin señal devuelve la última copia guardada.
  Future<Catalog> load();
}

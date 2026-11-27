import 'package:hive_ce/hive.dart';

/// Almacén local clave → JSON (string). Oculta Hive detrás de una interfaz mínima
/// para que los data sources sean fáciles de probar (DIP).
abstract interface class KeyValueStore {
  String? get(String key);
  Iterable<String> get values;
  Future<void> put(String key, String value);
  Future<void> putAll(Map<String, String> entries);
  Future<void> delete(String key);
  Future<void> clear();
}

class HiveKeyValueStore implements KeyValueStore {
  HiveKeyValueStore(this._box);

  final Box<String> _box;

  static Future<HiveKeyValueStore> open(String name) async =>
      HiveKeyValueStore(await Hive.openBox<String>(name));

  @override
  String? get(String key) => _box.get(key);

  @override
  Iterable<String> get values => _box.values;

  @override
  Future<void> put(String key, String value) => _box.put(key, value);

  @override
  Future<void> putAll(Map<String, String> entries) => _box.putAll(entries);

  @override
  Future<void> delete(String key) => _box.delete(key);

  @override
  Future<void> clear() async => _box.clear();
}

/// Implementación en memoria (pruebas y previsualizaciones).
class MemoryKeyValueStore implements KeyValueStore {
  final Map<String, String> _data = {};

  @override
  String? get(String key) => _data[key];

  @override
  Iterable<String> get values => _data.values;

  @override
  Future<void> put(String key, String value) async => _data[key] = value;

  @override
  Future<void> putAll(Map<String, String> entries) async => _data.addAll(entries);

  @override
  Future<void> delete(String key) async => _data.remove(key);

  @override
  Future<void> clear() async => _data.clear();
}

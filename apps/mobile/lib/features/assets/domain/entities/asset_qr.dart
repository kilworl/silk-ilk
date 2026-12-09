/// Value object: contenido de una etiqueta QR de SILK.
/// Acepta `AND-000123` o `silk://asset/AND-000123` (mismo formato que imprime la web).
class AssetQr {
  const AssetQr._(this.code);

  final String code;

  static final _pattern = RegExp(r'^(HER|EQP|AND|COM)-\d{6}$');

  static AssetQr? tryParse(String raw) {
    final value = raw.trim().replaceFirst(RegExp(r'^silk://asset/', caseSensitive: false), '').toUpperCase();
    return _pattern.hasMatch(value) ? AssetQr._(value) : null;
  }
}

/// Contenido que se imprime en el QR (mismo formato que la web): `silk://asset/AND-000123`.
String assetQrPayload(String code) => 'silk://asset/$code';

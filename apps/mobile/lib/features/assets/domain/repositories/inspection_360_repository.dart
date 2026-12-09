/// Guarda la captura 360° de un activo (fotos + ángulos) en el backend.
abstract interface class Inspection360Repository {
  /// Sube cada foto y luego registra la inspección. Las fotos ya subidas en un intento
  /// anterior (mismas rutas) no se vuelven a enviar. Lanza un [Failure] si algo falla.
  Future<void> save(
    String assetId,
    List<String> photoPaths, {
    void Function(int done, int total)? onProgress,
  });
}

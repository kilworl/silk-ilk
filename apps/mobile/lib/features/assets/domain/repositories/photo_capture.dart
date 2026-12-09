/// Puerto para tomar fotos con la cámara del celular (la implementación usa image_picker).
abstract interface class PhotoCapture {
  /// Abre la cámara. Devuelve la ruta de la foto ya guardada de forma persistente,
  /// o `null` si el usuario canceló. Lanza un [Failure] si la cámara no está disponible.
  Future<String?> takePhoto();

  /// Android puede destruir la actividad mientras la cámara está abierta. Si pasó,
  /// devuelve la foto que se tomó y se perdió; si no, `null`.
  Future<String?> recoverLostPhoto();
}

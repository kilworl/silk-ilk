class Inspection360FrameData {
  const Inspection360FrameData({required this.url, required this.angleDeg});

  final String url;
  final int angleDeg;
}

class Inspection360PinData {
  const Inspection360PinData({
    required this.id,
    required this.frameIndex,
    required this.x,
    required this.y,
    required this.severity,
    required this.note,
  });

  final String id;
  final int frameIndex;
  final double x;
  final double y;
  final String severity;
  final String note;
}

class Inspection360Data {
  const Inspection360Data({
    required this.assetId,
    required this.frames,
    required this.pins,
    required this.capturedByName,
  });

  final String assetId;
  final List<Inspection360FrameData> frames;
  final List<Inspection360PinData> pins;
  final String capturedByName;
}

/// Persiste y consulta las vistas 360° de un activo.
abstract interface class Inspection360Repository {
  Future<void> save(
    String assetId,
    List<String> photoPaths, {
    void Function(int done, int total)? onProgress,
  });

  Future<Inspection360Data?> getByAssetId(String assetId);
}

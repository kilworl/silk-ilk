import 'dart:io';

import '../../../../core/error/failure.dart';
import '../../../../core/network/api_client.dart';
import '../../../movements/data/datasources/evidence_uploader_impl.dart';
import '../../domain/repositories/inspection_360_repository.dart';

class Inspection360RepositoryImpl implements Inspection360Repository {
  Inspection360RepositoryImpl(this._api, this._uploader);

  final ApiClient _api;
  final HttpEvidenceUploader _uploader;

  /// ruta local → llave en el storage, para no resubir al reintentar.
  final Map<String, String> _uploaded = {};

  @override
  Future<void> save(
    String assetId,
    List<String> photoPaths, {
    void Function(int done, int total)? onProgress,
  }) async {
    final frames = <Map<String, dynamic>>[];
    for (var i = 0; i < photoPaths.length; i++) {
      final path = photoPaths[i];
      onProgress?.call(i, photoPaths.length);
      final file = File(path);
      if (!file.existsSync()) {
        throw const BusinessFailure('Una de las fotos ya no está en el celular. Quítala y vuelve a tomarla.');
      }
      final key = _uploaded[path] ??= await _uploader.uploadFile(file);
      frames.add({'objectKey': key, 'angleDeg': ((i / photoPaths.length) * 360).round()});
    }
    onProgress?.call(photoPaths.length, photoPaths.length);
    await _api.put('/assets/$assetId/inspection-360', {'frames': frames, 'pins': <dynamic>[]});
  }

  @override
  Future<Inspection360Data?> getByAssetId(String assetId) async {
    try {
      final res = await _api.get('/assets/$assetId/inspection-360');
      final raw = res['inspection'];
      if (raw is! Map<String, dynamic>) return null;
      final framesRaw = (raw['frames'] as List? ?? const []).cast<Map<String, dynamic>>();
      if (framesRaw.isEmpty) return null;
      final pinsRaw = (raw['pins'] as List? ?? const []).cast<Map<String, dynamic>>();
      return Inspection360Data(
        assetId: raw['assetId'] as String? ?? assetId,
        capturedByName: raw['capturedByName'] as String? ?? '',
        frames: [
          for (final f in framesRaw)
            Inspection360FrameData(
              url: f['url'] as String? ?? '',
              angleDeg: (f['angleDeg'] as num?)?.round() ?? 0,
            ),
        ],
        pins: [
          for (final p in pinsRaw)
            Inspection360PinData(
              id: p['id'] as String? ?? '',
              frameIndex: (p['frameIndex'] as num?)?.toInt() ?? 0,
              x: (p['x'] as num?)?.toDouble() ?? 0.5,
              y: (p['y'] as num?)?.toDouble() ?? 0.5,
              severity: p['severity'] as String? ?? 'medio',
              note: p['note'] as String? ?? '',
            ),
        ],
      );
    } on Failure {
      return null;
    } on Object {
      return null;
    }
  }
}

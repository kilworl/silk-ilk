import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';

class AssetModel3dData {
  const AssetModel3dData({required this.url, required this.uploadedByName});

  final String url;
  final String uploadedByName;
}

/// Consulta si el activo tiene un modelo 3D (.glb) personalizado en la API.
/// Si no existe o no hay red, devuelve `null` para usar el modelo 3D industrial local.
final assetModel3dProvider = FutureProvider.autoDispose.family<AssetModel3dData?, String>((
  ref,
  assetId,
) async {
  try {
    final res = await ref.watch(apiClientProvider).get('/assets/$assetId/model-3d');
    final raw = res['model'];
    if (raw is! Map<String, dynamic>) return null;
    final url = raw['url'] as String?;
    if (url == null || url.isEmpty) return null;
    return AssetModel3dData(
      url: url,
      uploadedByName: raw['uploadedByName'] as String? ?? 'Administrador',
    );
  } on Failure {
    return null;
  } on Object {
    return null;
  }
});

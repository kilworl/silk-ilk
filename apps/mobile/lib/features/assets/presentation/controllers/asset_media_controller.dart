import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/network/api_client.dart';

class AssetMediaItem {
  const AssetMediaItem({
    required this.id,
    required this.assetId,
    required this.kind,
    required this.url,
    required this.contentType,
    required this.uploadedByName,
    required this.createdAt,
    this.caption,
  });

  final String id;
  final String assetId;
  final String kind; // 'photo' | 'video'
  final String url;
  final String contentType;
  final String? caption;
  final String uploadedByName;
  final DateTime createdAt;

  bool get isVideo => kind == 'video';

  factory AssetMediaItem.fromJson(Map<String, dynamic> json) => AssetMediaItem(
    id: json['id'] as String? ?? '',
    assetId: json['assetId'] as String? ?? '',
    kind: json['kind'] as String? ?? 'photo',
    url: json['url'] as String? ?? '',
    contentType: json['contentType'] as String? ?? 'image/jpeg',
    caption: json['caption'] as String?,
    uploadedByName: json['uploadedByName'] as String? ?? 'Usuario',
    createdAt:
        DateTime.tryParse(json['createdAt'] as String? ?? '') ?? DateTime.now(),
  );
}

class AssetMediaRepository {
  AssetMediaRepository(this._api)
    : _raw = Dio(
        BaseOptions(
          connectTimeout: const Duration(seconds: 25),
          sendTimeout: const Duration(seconds: 180),
          receiveTimeout: const Duration(seconds: 45),
        ),
      );

  final ApiClient _api;
  final Dio _raw;

  Future<List<AssetMediaItem>> list(String assetId) async {
    try {
      final res = await _api.get('/assets/$assetId/media');
      final raw = (res['items'] as List? ?? const [])
          .cast<Map<String, dynamic>>();
      return raw.map(AssetMediaItem.fromJson).toList();
    } on Failure {
      return const [];
    } on Object {
      return const [];
    }
  }

  Future<AssetMediaItem> uploadAndAttach(
    String assetId,
    File file, {
    required String contentType,
    String? caption,
  }) async {
    final size = await file.length();
    if (size <= 0) {
      throw const BusinessFailure('El archivo está vacío.');
    }
    final signed = await _api.post('/uploads/presign', {
      'contentType': contentType,
      'byteSize': size,
    });
    try {
      final response = await _raw.put<void>(
        signed['uploadUrl'] as String,
        data: file.openRead(),
        options: Options(
          headers: {
            ...Map<String, dynamic>.from(signed['headers'] as Map? ?? {}),
            Headers.contentLengthHeader: size,
          },
        ),
      );
      if ((response.statusCode ?? 0) >= 400) {
        throw const NetworkFailure();
      }
    } on DioException catch (e) {
      throw mapDioError(e);
    }

    final saved = await _api.post('/assets/$assetId/media', {
      'objectKey': signed['key'] as String,
      'contentType': contentType,
      if (caption != null && caption.trim().isNotEmpty)
        'caption': caption.trim(),
    });
    return AssetMediaItem.fromJson(
      Map<String, dynamic>.from(saved['item'] as Map),
    );
  }

  Future<void> delete(String assetId, String mediaId) async {
    await _api.delete('/assets/$assetId/media/$mediaId');
  }
}

final assetMediaRepositoryProvider = Provider<AssetMediaRepository>(
  (ref) => AssetMediaRepository(ref.watch(apiClientProvider)),
);

final assetMediaProvider = FutureProvider.autoDispose
    .family<List<AssetMediaItem>, String>(
      (ref, assetId) => ref.watch(assetMediaRepositoryProvider).list(assetId),
    );

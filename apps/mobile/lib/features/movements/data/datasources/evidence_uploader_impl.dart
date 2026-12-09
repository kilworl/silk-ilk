import 'dart:io';

import 'package:dio/dio.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/repositories/evidence_uploader.dart';

class HttpEvidenceUploader implements EvidenceUploader {
  HttpEvidenceUploader(this._api, {Dio? raw})
    : _raw =
          raw ??
          Dio(
            BaseOptions(
              connectTimeout: const Duration(seconds: 20),
              sendTimeout: const Duration(seconds: 90),
              receiveTimeout: const Duration(seconds: 30),
            ),
          );

  final ApiClient _api;
  final Dio _raw;

  @override
  Future<PendingMovement> uploadPending(PendingMovement movement) async {
    if (movement.localPhotoPaths.isEmpty) return movement;
    final keys = [...movement.photoKeys];
    final remaining = <String>[];
    var failed = false;
    for (final path in movement.localPhotoPaths) {
      if (failed) {
        remaining.add(path);
        continue;
      }
      final file = File(path);
      if (!file.existsSync()) continue;
      try {
        keys.add(await _upload(file));
      } on Failure {
        remaining.add(path);
        failed = true;
      }
    }
    return movement.copyWith(photoKeys: keys, localPhotoPaths: remaining);
  }

  Future<String> uploadFile(File file) => _upload(file);

  Future<String> _upload(File file) async {
    final size = await file.length();
    final signed = await _api.post('/uploads/presign', {'contentType': 'image/jpeg', 'byteSize': size});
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
      final status = response.statusCode ?? 0;
      if (status >= 400) throw const NetworkFailure();
      return signed['key'] as String;
    } on DioException catch (e) {
      throw mapDioError(e);
    }
  }
}

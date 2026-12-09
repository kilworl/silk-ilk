import 'dart:io';

import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';
import 'package:uuid/uuid.dart';

import '../../../../core/error/failure.dart';
import '../../domain/repositories/photo_capture.dart';

/// Cámara real. Copia cada foto a una carpeta propia de la app para que sobreviva
/// a la limpieza de caché y a que Android mate la actividad.
class ImagePickerPhotoCapture implements PhotoCapture {
  ImagePickerPhotoCapture({ImagePicker? picker}) : _picker = picker ?? ImagePicker();

  final ImagePicker _picker;

  @override
  Future<String?> takePhoto() async {
    try {
      final photo = await _picker.pickImage(source: ImageSource.camera, imageQuality: 82, maxWidth: 1200);
      return photo == null ? null : await _persist(photo.path);
    } on PlatformException catch (e) {
      throw UnexpectedFailure(_message(e));
    } on FileSystemException {
      throw const UnexpectedFailure('No se pudo guardar la foto en el celular.');
    }
  }

  @override
  Future<String?> recoverLostPhoto() async {
    if (!Platform.isAndroid) return null;
    try {
      final lost = await _picker.retrieveLostData();
      if (lost.isEmpty) return null;
      final file = lost.file ?? lost.files?.firstOrNull;
      return file == null ? null : await _persist(file.path);
    } on Exception {
      return null; // La recuperación es "mejor esfuerzo": nunca debe tumbar la pantalla.
    }
  }

  Future<String> _persist(String sourcePath) async {
    final dir = Directory('${(await getApplicationDocumentsDirectory()).path}/inspection360');
    if (!dir.existsSync()) await dir.create(recursive: true);
    final target = '${dir.path}/${const Uuid().v4()}.jpg';
    await File(sourcePath).copy(target);
    return target;
  }

  String _message(PlatformException e) => switch (e.code) {
    'camera_access_denied' => 'Dale permiso de cámara a SILK en los ajustes del celular.',
    'no_available_camera' => 'Este dispositivo no tiene una cámara disponible.',
    _ => 'No se pudo abrir la cámara (${e.code}).',
  };
}

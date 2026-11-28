import 'dart:io';

import 'package:image/image.dart' as img;
import 'package:path_provider/path_provider.dart';
import 'package:uuid/uuid.dart';

/// Comprime a JPEG 1600 px / calidad 70 para no saturar la cola offline.
class PhotoCompressor {
  const PhotoCompressor();

  Future<String> persist(String sourcePath) async {
    final bytes = await File(sourcePath).readAsBytes();
    final decoded = img.decodeImage(bytes);
    if (decoded == null) return sourcePath;
    final resized = decoded.width > 1600 ? img.copyResize(decoded, width: 1600) : decoded;
    final jpeg = img.encodeJpg(resized, quality: 70);
    final dir = Directory('${(await getApplicationDocumentsDirectory()).path}/evidence');
    if (!dir.existsSync()) await dir.create(recursive: true);
    final file = File('${dir.path}/${const Uuid().v4()}.jpg');
    await file.writeAsBytes(jpeg, flush: true);
    return file.path;
  }
}

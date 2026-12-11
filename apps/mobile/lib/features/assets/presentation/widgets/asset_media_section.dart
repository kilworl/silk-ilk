import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../controllers/asset_media_controller.dart';
import '../pages/asset_media_viewer_page.dart';

/// Sección de fotos y videos reales del activo (igual a SILK Web).
class AssetMediaSection extends ConsumerStatefulWidget {
  const AssetMediaSection({
    required this.assetId,
    required this.assetName,
    required this.canEdit,
    super.key,
  });

  final String assetId;
  final String assetName;
  final bool canEdit;

  @override
  ConsumerState<AssetMediaSection> createState() => _AssetMediaSectionState();
}

class _AssetMediaSectionState extends ConsumerState<AssetMediaSection> {
  final _picker = ImagePicker();
  bool _uploading = false;

  String _inferContentType(String path, {required bool isVideo}) {
    final lower = path.toLowerCase();
    if (isVideo) {
      if (lower.endsWith('.mov')) return 'video/quicktime';
      if (lower.endsWith('.webm')) return 'video/webm';
      return 'video/mp4';
    }
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    return 'image/jpeg';
  }

  Future<void> _pickAndUpload({
    required bool isVideo,
    required ImageSource source,
  }) async {
    if (_uploading) return;
    XFile? picked;
    try {
      if (isVideo) {
        picked = await _picker.pickVideo(
          source: source,
          maxDuration: const Duration(seconds: 60),
        );
      } else {
        picked = await _picker.pickImage(
          source: source,
          imageQuality: 85,
          maxWidth: 1920,
        );
      }
    } on Object {
      _showMessage('No se pudo abrir la cámara o galería.');
      return;
    }

    if (picked == null || !mounted) return;
    final file = File(picked.path);
    final contentType = _inferContentType(picked.path, isVideo: isVideo);

    setState(() => _uploading = true);
    try {
      await ref
          .read(assetMediaRepositoryProvider)
          .uploadAndAttach(widget.assetId, file, contentType: contentType);
      ref.invalidate(assetMediaProvider(widget.assetId));
      _showMessage(
        isVideo
            ? 'Video subido y visible en web y app.'
            : 'Foto subida y visible en web y app.',
      );
    } on Failure catch (e) {
      _showMessage(e.message);
    } on Object {
      _showMessage('No se pudo subir el archivo. Revisa tu conexión.');
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  void _openAddSheet({required bool isVideo}) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 36,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 16),
                  decoration: BoxDecoration(
                    color: const Color(0xFFCBD5E1),
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
              ),
              Text(
                isVideo
                    ? 'Agregar video del activo'
                    : 'Agregar foto del activo',
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 14),
              FilledButton.icon(
                onPressed: () {
                  Navigator.of(sheetCtx).pop();
                  _pickAndUpload(isVideo: isVideo, source: ImageSource.camera);
                },
                icon: Icon(
                  isVideo ? LucideIcons.video : LucideIcons.camera,
                  size: 18,
                ),
                label: Text(
                  isVideo ? 'Grabar video con cámara' : 'Tomar foto con cámara',
                ),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () {
                  Navigator.of(sheetCtx).pop();
                  _pickAndUpload(isVideo: isVideo, source: ImageSource.gallery);
                },
                icon: const Icon(LucideIcons.image, size: 18),
                label: Text(
                  isVideo
                      ? 'Elegir video de la galería'
                      : 'Elegir foto de la galería',
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _deleteItem(AssetMediaItem item) async {
    try {
      await ref
          .read(assetMediaRepositoryProvider)
          .delete(widget.assetId, item.id);
      ref.invalidate(assetMediaProvider(widget.assetId));
      _showMessage('Archivo eliminado.');
    } on Object {
      _showMessage('No se pudo eliminar el archivo.');
    }
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.maybeOf(
      context,
    )?.showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final mediaAsync = ref.watch(assetMediaProvider(widget.assetId));

    return SilkCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Fotos y videos',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                ),
              ),
              if (_uploading)
                const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
            ],
          ),
          const SizedBox(height: 4),
          const Text(
            'Las mismas fotos y videos que se ven en la web.',
            style: TextStyle(fontSize: 12, color: SilkColors.muted),
          ),
          if (widget.canEdit) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                    ),
                    onPressed: _uploading
                        ? null
                        : () => _openAddSheet(isVideo: false),
                    icon: const Icon(LucideIcons.camera, size: 16),
                    label: const Text('Foto'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                    ),
                    onPressed: _uploading
                        ? null
                        : () => _openAddSheet(isVideo: true),
                    icon: const Icon(LucideIcons.video, size: 16),
                    label: const Text('Video'),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          mediaAsync.when(
            loading: () => const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: LinearProgressIndicator(),
            ),
            error: (_, _) => const Text(
              'No se pudieron cargar las fotos y videos.',
              style: TextStyle(fontSize: 13, color: SilkColors.muted),
            ),
            data: (items) {
              if (items.isEmpty) {
                return Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(
                    vertical: 18,
                    horizontal: 12,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: const Text(
                    'Aún no hay fotos ni videos de este activo.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: SilkColors.muted),
                  ),
                );
              }
              return GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: items.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 3,
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                ),
                itemBuilder: (context, index) {
                  final item = items[index];
                  return GestureDetector(
                    onTap: () =>
                        Navigator.of(context, rootNavigator: true).push(
                          MaterialPageRoute<void>(
                            builder: (_) => AssetMediaViewerPage(
                              item: item,
                              assetName: widget.assetName,
                            ),
                          ),
                        ),
                    onLongPress: widget.canEdit
                        ? () async {
                            final confirm = await showDialog<bool>(
                              context: context,
                              builder: (dCtx) => AlertDialog(
                                title: const Text('Eliminar archivo'),
                                content: const Text(
                                  '¿Quieres eliminar esta foto o video?',
                                ),
                                actions: [
                                  TextButton(
                                    onPressed: () =>
                                        Navigator.of(dCtx).pop(false),
                                    child: const Text('Cancelar'),
                                  ),
                                  TextButton(
                                    onPressed: () =>
                                        Navigator.of(dCtx).pop(true),
                                    child: const Text('Eliminar'),
                                  ),
                                ],
                              ),
                            );
                            if (confirm == true) await _deleteItem(item);
                          }
                        : null,
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          if (item.isVideo)
                            Container(
                              color: const Color(0xFF0F172A),
                              child: const Center(
                                child: Icon(
                                  LucideIcons.play,
                                  color: Colors.white,
                                  size: 28,
                                ),
                              ),
                            )
                          else
                            Image.network(
                              item.url,
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) => Container(
                                color: const Color(0xFFE2E8F0),
                                child: const Icon(
                                  LucideIcons.imageOff,
                                  color: SilkColors.muted,
                                ),
                              ),
                            ),
                          if (item.isVideo)
                            Positioned(
                              left: 6,
                              bottom: 6,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.black.withValues(alpha: 0.7),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: const Text(
                                  'VIDEO',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
    );
  }
}

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../../../core/utils/formatters.dart';
import '../controllers/asset_media_controller.dart';

/// Visor de pantalla completa para fotos (con zoom) y videos (reproductor nativo).
class AssetMediaViewerPage extends StatefulWidget {
  const AssetMediaViewerPage({
    required this.item,
    required this.assetName,
    super.key,
  });

  final AssetMediaItem item;
  final String assetName;

  @override
  State<AssetMediaViewerPage> createState() => _AssetMediaViewerPageState();
}

class _AssetMediaViewerPageState extends State<AssetMediaViewerPage> {
  VideoPlayerController? _video;
  bool _videoReady = false;
  String? _videoError;

  @override
  void initState() {
    super.initState();
    if (widget.item.isVideo) {
      _initVideo();
    }
  }

  Future<void> _initVideo() async {
    try {
      final controller = VideoPlayerController.networkUrl(
        Uri.parse(widget.item.url),
      );
      _video = controller;
      await controller.initialize();
      await controller.setLooping(true);
      await controller.play();
      if (mounted) {
        setState(() => _videoReady = true);
      }
    } on Object {
      if (mounted) {
        setState(() => _videoError = 'No se pudo reproducir el video.');
      }
    }
  }

  @override
  void dispose() {
    _video?.dispose();
    super.dispose();
  }

  void _togglePlay() {
    final c = _video;
    if (c == null || !_videoReady) return;
    setState(() {
      if (c.value.isPlaying) {
        c.pause();
      } else {
        c.play();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              item.caption ?? widget.assetName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
            ),
            Text(
              '${item.uploadedByName} · ${formatDateTime(item.createdAt)}',
              style: const TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
      ),
      body: Center(child: item.isVideo ? _buildVideo() : _buildPhoto()),
    );
  }

  Widget _buildPhoto() => InteractiveViewer(
    minScale: 1,
    maxScale: 4,
    child: Image.network(
      widget.item.url,
      fit: BoxFit.contain,
      loadingBuilder: (_, child, progress) => progress == null
          ? child
          : const CircularProgressIndicator(color: Colors.white),
      errorBuilder: (_, _, _) => const Padding(
        padding: EdgeInsets.all(24),
        child: Text(
          'No se pudo cargar la foto.',
          style: TextStyle(color: Colors.white70),
        ),
      ),
    ),
  );

  Widget _buildVideo() {
    if (_videoError != null) {
      return Padding(
        padding: const EdgeInsets.all(24),
        child: Text(
          _videoError!,
          style: const TextStyle(color: Colors.white70),
        ),
      );
    }
    final c = _video;
    if (!_videoReady || c == null) {
      return const CircularProgressIndicator(color: Colors.white);
    }
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Expanded(
          child: Center(
            child: GestureDetector(
              onTap: _togglePlay,
              child: AspectRatio(
                aspectRatio: c.value.aspectRatio > 0
                    ? c.value.aspectRatio
                    : 16 / 9,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    VideoPlayer(c),
                    if (!c.value.isPlaying)
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.6),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          LucideIcons.play,
                          color: Colors.white,
                          size: 32,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
            child: Row(
              children: [
                IconButton(
                  onPressed: _togglePlay,
                  icon: Icon(
                    c.value.isPlaying ? LucideIcons.pause : LucideIcons.play,
                    color: Colors.white,
                  ),
                ),
                Expanded(
                  child: VideoProgressIndicator(
                    c,
                    allowScrubbing: true,
                    colors: const VideoProgressColors(
                      playedColor: Color(0xFF3B82F6),
                      bufferedColor: Colors.white30,
                      backgroundColor: Colors.white12,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:model_viewer_plus/model_viewer_plus.dart';

import '../../domain/entities/asset.dart';

/// Visor 3D (.glb) + Realidad Aumentada nativa dentro de SILK.
/// Funciona en iPhone 11 y todos los iOS (AR Quick Look) y Android (Scene Viewer / ARCore).
class Asset3dViewerPage extends StatelessWidget {
  const Asset3dViewerPage({
    required this.assetName,
    required this.assetType,
    this.remoteUrl,
    this.uploadedByName,
    super.key,
  });

  final String assetName;
  final AssetType assetType;
  final String? remoteUrl;
  final String? uploadedByName;

  String get _fallbackAssetPath => 'assets/models/${assetType.name}.glb';

  @override
  Widget build(BuildContext context) {
    final isCustom = remoteUrl != null && remoteUrl!.isNotEmpty;
    final modelSrc = isCustom ? remoteUrl! : _fallbackAssetPath;

    return Scaffold(
      backgroundColor: const Color(0xFF0B1120),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0B1120),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              assetName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            Text(
              isCustom ? 'Modelo 3D propio (.glb)' : 'Modelo 3D industrial · ${assetType.label}',
              style: const TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: Stack(
              children: [
                ModelViewer(
                  backgroundColor: const Color(0xFF0B1120),
                  src: modelSrc,
                  alt: 'Modelo 3D de $assetName',
                  ar: true,
                  arModes: const ['quick-look', 'scene-viewer', 'webxr'],
                  autoRotate: true,
                  cameraControls: true,
                  shadowIntensity: 1,
                  exposure: 1.05,
                  disableZoom: false,
                ),
                Positioned(
                  top: 12,
                  left: 16,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.55),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: isCustom
                            ? const Color(0xFF34D399).withValues(alpha: 0.5)
                            : const Color(0xFF60A5FA).withValues(alpha: 0.5),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          isCustom ? LucideIcons.sparkles : LucideIcons.box,
                          size: 14,
                          color: isCustom ? const Color(0xFF34D399) : const Color(0xFF60A5FA),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          isCustom
                              ? 'Subido por ${uploadedByName ?? 'Admin'}'
                              : '3D + AR listo (sin LiDAR requerido)',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          SafeArea(
            top: false,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 16),
              decoration: BoxDecoration(
                color: const Color(0xFF111827),
                border: Border(top: BorderSide(color: Colors.white.withValues(alpha: 0.1))),
              ),
              child: const Row(
                children: [
                  Icon(LucideIcons.scanEye, color: Color(0xFF60A5FA), size: 22),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Arrastra con un dedo para girar el modelo 3D, pellizca para acercar y toca el ícono AR en la esquina inferior derecha para proyectarlo con la cámara en tu espacio real.',
                      style: TextStyle(color: Colors.white70, fontSize: 12.5, height: 1.35),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

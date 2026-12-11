import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart' hide GeoPoint;

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/location/location_service.dart';
import '../../../../core/theme/app_theme.dart';
import '../controllers/asset_providers.dart';

/// GPS actual para mostrarlo mientras se escanea (no bloquea si no hay permiso).
final scannerLocationProvider = FutureProvider.autoDispose<GeoPoint?>(
  (ref) => ref.watch(locationServiceProvider).current(),
);

/// Paso 1 del flujo de campo: escanear la etiqueta (o escribir el código si está dañada).
class ScannerPage extends ConsumerStatefulWidget {
  const ScannerPage({super.key});

  @override
  ConsumerState<ScannerPage> createState() => _ScannerPageState();
}

class _ScannerPageState extends ConsumerState<ScannerPage> {
  final _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    formats: const [BarcodeFormat.qrCode],
  );
  bool _resolving = false;
  bool _torch = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _resolve(String raw) async {
    if (_resolving) return;
    setState(() => _resolving = true);
    try {
      final asset = await ref.read(getAssetByQrProvider).call(raw);
      if (mounted) context.pushReplacement('/assets/${asset.id}');
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            humanizeError(
              e,
              fallback: 'No encontramos esa herramienta. Revisa el código o intenta de nuevo.',
            ),
          ),
        ),
      );
      setState(() => _resolving = false);
    }
  }

  Future<void> _toggleTorch() async {
    await _controller.toggleTorch();
    if (mounted) setState(() => _torch = !_torch);
  }

  Future<void> _manualEntry() async {
    final code = await showDialog<String>(
      context: context,
      builder: (context) {
        final text = TextEditingController();
        return AlertDialog(
          title: const Text('Buscar por código'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Escribe el código impreso debajo de la etiqueta QR.',
                style: TextStyle(fontSize: 13, color: SilkColors.muted),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: text,
                autofocus: true,
                textCapitalization: TextCapitalization.characters,
                textInputAction: TextInputAction.search,
                onSubmitted: (v) => Navigator.pop(context, v.trim()),
                decoration: const InputDecoration(labelText: 'Código', hintText: 'Ejemplo: AND-000123'),
              ),
            ],
          ),
          actions: [
            TextButton(
              style: TextButton.styleFrom(minimumSize: const Size(88, 44)),
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancelar'),
            ),
            FilledButton(
              style: FilledButton.styleFrom(minimumSize: const Size(110, 44)),
              onPressed: () => Navigator.pop(context, text.text.trim()),
              child: const Text('Buscar'),
            ),
          ],
        );
      },
    );
    if (code != null && code.isNotEmpty) await _resolve(code);
  }

  @override
  Widget build(BuildContext context) {
    final gps = ref.watch(scannerLocationProvider);
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        fit: StackFit.expand,
        children: [
          MobileScanner(
            controller: _controller,
            onDetect: (capture) {
              final value = capture.barcodes.firstOrNull?.rawValue;
              if (value != null) _resolve(value);
            },
            errorBuilder: (_, error) => ColoredBox(
              color: const Color(0xFF0B1220),
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(32),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.no_photography_outlined, color: Colors.white70, size: 44),
                      const SizedBox(height: 12),
                      const Text(
                        'No pudimos abrir la cámara.\nPuedes escribir el código de la herramienta manualmente.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white, fontSize: 15),
                      ),
                      const SizedBox(height: 18),
                      FilledButton.icon(
                        style: FilledButton.styleFrom(minimumSize: const Size(200, 48)),
                        onPressed: _manualEntry,
                        icon: const Icon(Icons.keyboard),
                        label: const Text('Escribir código'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          // Oscurece alrededor del marco azul.
          const IgnorePointer(child: _ScanFrame()),
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        _GlassButton(icon: Icons.close, tooltip: 'Cerrar', onPressed: () => context.pop()),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Wrap(
                            alignment: WrapAlignment.end,
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              _GlassButton(
                                icon: _torch ? Icons.flashlight_off : Icons.flashlight_on,
                                label: 'Linterna',
                                onPressed: _toggleTorch,
                              ),
                              _GlassButton(
                                icon: Icons.keyboard,
                                label: 'Escribir código',
                                onPressed: _manualEntry,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.65),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: const Text(
                        'Apunta la cámara al código QR pegado en la herramienta',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13.5),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (_resolving) const Center(child: CircularProgressIndicator()),
          Positioned(
            left: 20,
            right: 20,
            bottom: 36,
            child: Column(
              children: [
                _GpsCard(point: gps.value, loading: gps.isLoading),
                const SizedBox(height: 20),
                Semantics(
                  button: true,
                  label: 'Escanear de nuevo',
                  child: GestureDetector(
                    onTap: () {
                      setState(() => _resolving = false);
                      _controller.start();
                    },
                    child: Container(
                      width: 76,
                      height: 76,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 4),
                      ),
                      padding: const EdgeInsets.all(5),
                      child: const DecoratedBox(
                        decoration: BoxDecoration(shape: BoxShape.circle, color: SilkColors.primary),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ScanFrame extends StatelessWidget {
  const _ScanFrame();

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final side = constraints.maxWidth * 0.68;
      return Stack(
        children: [
          ColorFiltered(
            colorFilter: ColorFilter.mode(Colors.black.withValues(alpha: 0.55), BlendMode.srcOut),
            child: Stack(
              children: [
                Container(
                  decoration: const BoxDecoration(color: Colors.black, backgroundBlendMode: BlendMode.dstOut),
                ),
                Align(
                  alignment: const Alignment(0, -0.15),
                  child: Container(
                    width: side,
                    height: side,
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(28)),
                  ),
                ),
              ],
            ),
          ),
          Align(
            alignment: const Alignment(0, -0.15),
            child: Container(
              width: side,
              height: side,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                border: Border.all(color: SilkColors.primary, width: 4),
              ),
            ),
          ),
        ],
      );
    },
  );
}

class _GlassButton extends StatelessWidget {
  const _GlassButton({required this.icon, required this.onPressed, this.label, this.tooltip});

  final IconData icon;
  final String? label;
  final String? tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip ?? label ?? '',
    child: Material(
      color: Colors.white.withValues(alpha: 0.18),
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: label == null ? 10 : 14, vertical: 10),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, color: Colors.white, size: 20),
                if (label != null) ...[
                  const SizedBox(width: 6),
                  Text(
                    label!,
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _GpsCard extends StatelessWidget {
  const _GpsCard({required this.point, required this.loading});

  final GeoPoint? point;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final active = point != null;
    final color = active ? SilkColors.success : const Color(0xFF475569);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          Icon(active ? Icons.gps_fixed : Icons.gps_not_fixed, color: Colors.white),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  active
                      ? 'Ubicación lista'
                      : (loading ? 'Buscando tu ubicación…' : 'Sin ubicación GPS · Puedes continuar igual'),
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                ),
                if (active)
                  const Text(
                    'Se guardará automáticamente al registrar el movimiento',
                    style: TextStyle(color: Colors.white, fontSize: 12.5),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

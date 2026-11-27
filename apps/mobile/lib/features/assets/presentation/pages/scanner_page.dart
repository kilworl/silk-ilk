import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../controllers/asset_providers.dart';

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
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
      setState(() => _resolving = false);
    }
  }

  Future<void> _manualEntry() async {
    final code = await showDialog<String>(
      context: context,
      builder: (context) {
        final text = TextEditingController();
        return AlertDialog(
          title: const Text('Escribir código'),
          content: TextField(
            controller: text,
            autofocus: true,
            textCapitalization: TextCapitalization.characters,
            decoration: const InputDecoration(hintText: 'AND-000123'),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancelar')),
            TextButton(onPressed: () => Navigator.pop(context, text.text), child: const Text('Buscar')),
          ],
        );
      },
    );
    if (code != null && code.isNotEmpty) await _resolve(code);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Escanear activo'),
        actions: [IconButton(icon: const Icon(Icons.flashlight_on), onPressed: _controller.toggleTorch)],
      ),
      body: Stack(
        children: [
          MobileScanner(
            controller: _controller,
            onDetect: (capture) {
              final value = capture.barcodes.firstOrNull?.rawValue;
              if (value != null) _resolve(value);
            },
          ),
          if (_resolving) const Center(child: CircularProgressIndicator()),
          Positioned(
            left: 16,
            right: 16,
            bottom: 24,
            child: FilledButton.icon(
              onPressed: _manualEntry,
              icon: const Icon(Icons.keyboard),
              label: const Text('Escribir código'),
            ),
          ),
        ],
      ),
    );
  }
}

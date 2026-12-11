import 'dart:async';
import 'dart:io';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../domain/repositories/inspection_360_repository.dart';

/// Visor interactivo 360° en el celular: arrastra con el dedo para girar el objeto,
/// usa auto-giro, zoom con dos dedos y consulta los pines de defectos.
class Inspection360ViewerPage extends StatefulWidget {
  const Inspection360ViewerPage({
    required this.assetName,
    this.remote,
    this.localPaths,
    super.key,
  });

  final String assetName;
  final Inspection360Data? remote;
  final List<String>? localPaths;

  @override
  State<Inspection360ViewerPage> createState() =>
      _Inspection360ViewerPageState();
}

class _Inspection360ViewerPageState extends State<Inspection360ViewerPage> {
  int _index = 0;
  double _dragAccum = 0;
  bool _autoSpin = true;
  Timer? _timer;
  Inspection360PinData? _selectedPin;

  int get _frameCount {
    if (widget.localPaths != null && widget.localPaths!.isNotEmpty)
      return widget.localPaths!.length;
    return widget.remote?.frames.length ?? 0;
  }

  int get _currentAngle {
    final n = _frameCount;
    if (n == 0) return 0;
    if (widget.remote != null && _index < widget.remote!.frames.length) {
      return widget.remote!.frames[_index].angleDeg;
    }
    return ((_index / n) * 360).round();
  }

  List<Inspection360PinData> get _framePins {
    final pins = widget.remote?.pins ?? const <Inspection360PinData>[];
    return pins.where((p) => p.frameIndex == _index).toList();
  }

  @override
  void initState() {
    super.initState();
    _startSpin();
  }

  void _startSpin() {
    _timer?.cancel();
    if (!_autoSpin || _frameCount < 2) return;
    _timer = Timer.periodic(const Duration(milliseconds: 520), (_) {
      if (!mounted) return;
      setState(() {
        _index = (_index + 1) % _frameCount;
        _selectedPin = null;
      });
    });
  }

  void _toggleSpin() {
    setState(() => _autoSpin = !_autoSpin);
    _startSpin();
  }

  void _onDrag(DragUpdateDetails details) {
    if (_frameCount < 2) return;
    if (_autoSpin) {
      _autoSpin = false;
      _timer?.cancel();
    }
    _dragAccum += details.delta.dx;
    const stepPx = 28.0;
    if (_dragAccum.abs() >= stepPx) {
      final delta = _dragAccum > 0 ? 1 : -1;
      _dragAccum = 0;
      setState(() {
        _index = (_index + delta + _frameCount) % _frameCount;
        _selectedPin = null;
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Color _pinColor(String severity) => switch (severity) {
    'alto' => const Color(0xFFE11D48),
    'bajo' => const Color(0xFF0EA5E9),
    _ => const Color(0xFFF59E0B),
  };

  @override
  Widget build(BuildContext context) {
    final n = _frameCount;
    final isLocal = widget.localPaths != null && widget.localPaths!.isNotEmpty;

    return Scaffold(
      backgroundColor: const Color(0xFF0B1120),
      appBar: AppBar(
        backgroundColor: const Color(0xFF0B1120),
        foregroundColor: Colors.white,
        title: Column(
          children: [
            Text(
              widget.assetName,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 16,
                fontWeight: FontWeight.w700,
              ),
            ),
            Text(
              isLocal
                  ? 'Vista previa 360° (sin subir)'
                  : 'Modelo 360° · $n ángulos',
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11.5),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: _autoSpin ? 'Pausar giro' : 'Auto-girar',
            icon: Icon(
              _autoSpin ? LucideIcons.pause : LucideIcons.play,
              color: Colors.white,
            ),
            onPressed: _toggleSpin,
          ),
        ],
      ),
      body: n == 0
          ? const Center(
              child: Text(
                'No hay vistas 360° disponibles.',
                style: TextStyle(color: Colors.white70),
              ),
            )
          : Column(
              children: [
                // Zona interactiva 360° (arrastrar horizontal para girar)
                Expanded(
                  child: GestureDetector(
                    onHorizontalDragUpdate: _onDrag,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        InteractiveViewer(
                          minScale: 1,
                          maxScale: 3.5,
                          child: LayoutBuilder(
                            builder: (context, constraints) => Stack(
                              fit: StackFit.expand,
                              children: [
                                if (isLocal)
                                  Image.file(
                                    File(widget.localPaths![_index]),
                                    fit: BoxFit.contain,
                                    gaplessPlayback: true,
                                  )
                                else
                                  Image.network(
                                    widget.remote!.frames[_index].url,
                                    fit: BoxFit.contain,
                                    gaplessPlayback: true,
                                    loadingBuilder: (_, child, progress) =>
                                        progress == null
                                        ? child
                                        : const Center(
                                            child: CircularProgressIndicator(
                                              color: Colors.white,
                                            ),
                                          ),
                                  ),
                                // Pines de defectos en este ángulo
                                for (final pin in _framePins)
                                  Positioned(
                                    left: (pin.x * constraints.maxWidth) - 14,
                                    top: (pin.y * constraints.maxHeight) - 14,
                                    child: GestureDetector(
                                      onTap: () =>
                                          setState(() => _selectedPin = pin),
                                      child: Container(
                                        width: 28,
                                        height: 28,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          color: _pinColor(pin.severity),
                                          border: Border.all(
                                            color: Colors.white,
                                            width: 2.5,
                                          ),
                                          boxShadow: const [
                                            BoxShadow(
                                              color: Colors.black54,
                                              blurRadius: 8,
                                            ),
                                          ],
                                        ),
                                        child: const Icon(
                                          LucideIcons.triangleAlert,
                                          size: 14,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                        // Badge superior con ángulo y pista de arrastre
                        Positioned(
                          top: 12,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 6,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.65),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(color: Colors.white12),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    LucideIcons.rotate3d,
                                    color: Color(0xFF60A5FA),
                                    size: 15,
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    '$_currentAngle° · Vista ${_index + 1} de $n · Arrastra para girar',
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
                        ),
                        // Tarjeta del pin de defecto seleccionado
                        if (_selectedPin != null)
                          Positioned(
                            left: 16,
                            right: 16,
                            bottom: 12,
                            child: Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFF1E293B),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: _pinColor(_selectedPin!.severity),
                                ),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    LucideIcons.triangleAlert,
                                    color: _pinColor(_selectedPin!.severity),
                                    size: 20,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      _selectedPin!.note,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 13,
                                      ),
                                    ),
                                  ),
                                  IconButton(
                                    icon: const Icon(
                                      LucideIcons.x,
                                      color: Colors.white70,
                                      size: 18,
                                    ),
                                    onPressed: () =>
                                        setState(() => _selectedPin = null),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),

                // Control deslizante de ángulo inferior
                SafeArea(
                  top: false,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
                    color: const Color(0xFF0F172A),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Slider(
                          value: _index.toDouble(),
                          min: 0,
                          max: (n - 1).toDouble().clamp(1, 36),
                          divisions: n > 1 ? n - 1 : 1,
                          activeColor: SilkColors.primary,
                          onChanged: (v) {
                            if (_autoSpin) {
                              _autoSpin = false;
                              _timer?.cancel();
                            }
                            setState(() {
                              _index = v.round().clamp(0, n - 1);
                              _selectedPin = null;
                            });
                          },
                        ),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Text(
                              '0°',
                              style: TextStyle(
                                color: Colors.white54,
                                fontSize: 11,
                              ),
                            ),
                            Text(
                              _autoSpin
                                  ? 'Girando automáticamente'
                                  : 'Desliza el dedo o la barra',
                              style: const TextStyle(
                                color: Colors.white70,
                                fontSize: 11.5,
                              ),
                            ),
                            const Text(
                              '360°',
                              style: TextStyle(
                                color: Colors.white54,
                                fontSize: 11,
                              ),
                            ),
                          ],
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

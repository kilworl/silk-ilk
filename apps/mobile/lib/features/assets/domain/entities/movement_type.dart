import 'asset.dart';

/// Tipos de movimiento y máquina de estados (espejo de la regla del backend,
/// para validar en el celular aunque no haya señal).
enum MovementType {
  salida('salida', 'Salida a obra', [AssetStatus.disponible], AssetStatus.enUso, assigns: true),
  traslado('traslado', 'Traslado', [AssetStatus.enUso], AssetStatus.enUso, assigns: true),
  devolucion('devolucion', 'Devolución a bodega', [AssetStatus.enUso], AssetStatus.disponible),
  envioMantenimiento('envio_mantenimiento', 'Enviar a mantenimiento', [
    AssetStatus.disponible,
    AssetStatus.enUso,
  ], AssetStatus.mantenimiento),
  retornoMantenimiento('retorno_mantenimiento', 'Retorno de mantenimiento', [
    AssetStatus.mantenimiento,
  ], AssetStatus.disponible);

  const MovementType(this.apiValue, this.label, this.from, this.to, {this.assigns = false});

  final String apiValue;
  final String label;
  final List<AssetStatus> from;
  final AssetStatus to;

  /// Requiere proyecto destino y responsable.
  final bool assigns;

  bool canApplyTo(AssetStatus status) => from.contains(status);

  static List<MovementType> allowedFor(AssetStatus status) =>
      values.where((t) => t.canApplyTo(status)).toList();

  static MovementType parse(String v) => values.firstWhere((t) => t.apiValue == v);
}

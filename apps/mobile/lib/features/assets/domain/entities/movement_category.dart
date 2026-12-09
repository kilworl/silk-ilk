/// Familia visual de un tipo de movimiento (mismo criterio que el panel web).
/// Agrupa códigos del sistema; los tipos creados por el administrador caen en [otro].
enum MovementCategory {
  salida('Salida'),
  devolucion('Devolución'),
  traslado('Traslado'),
  mantenimiento('Mantenimiento'),
  prestamo('Préstamo'),
  baja('Baja'),
  perdida('Pérdida'),
  recuperacion('Recuperación'),
  dano('Daño'),
  inspeccion('Inspección'),
  otro('Otro');

  const MovementCategory(this.label);
  final String label;

  static const _byCode = {
    'salida': salida,
    'devolucion': devolucion,
    'traslado': traslado,
    'envio_mantenimiento': mantenimiento,
    'retorno_mantenimiento': mantenimiento,
    'prestamo': prestamo,
    'baja': baja,
    'reporte_perdida': perdida,
    'recuperacion': recuperacion,
    'reporte_dano': dano,
    'inspeccion': inspeccion,
  };

  static MovementCategory of(String code) => _byCode[code] ?? otro;
}

import 'package:flutter_test/flutter_test.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset.dart';
import 'package:silk_mobile/features/assets/domain/entities/asset_qr.dart';
import 'package:silk_mobile/features/assets/domain/entities/movement_type.dart';

void main() {
  group('AssetQr', () {
    test('acepta código plano y URI silk://', () {
      expect(AssetQr.tryParse('AND-000123')?.code, 'AND-000123');
      expect(AssetQr.tryParse(' silk://asset/her-000001 ')?.code, 'HER-000001');
    });

    test('rechaza QR ajenos', () {
      expect(AssetQr.tryParse('https://ejemplo.com'), isNull);
      expect(AssetQr.tryParse('XYZ-000001'), isNull);
    });
  });

  group('MovementType (máquina de estados)', () {
    test('movimientos permitidos por estado', () {
      expect(MovementType.allowedFor(AssetStatus.disponible), [
        MovementType.salida,
        MovementType.envioMantenimiento,
        MovementType.prestamo,
        MovementType.reporteDano,
        MovementType.reportePerdida,
        MovementType.baja,
        MovementType.inspeccion,
      ]);
      expect(MovementType.allowedFor(AssetStatus.enUso), [
        MovementType.traslado,
        MovementType.devolucion,
        MovementType.envioMantenimiento,
        MovementType.reporteDano,
        MovementType.reportePerdida,
        MovementType.inspeccion,
      ]);
      expect(MovementType.allowedFor(AssetStatus.prestado), [
        MovementType.devolucion,
        MovementType.reporteDano,
        MovementType.reportePerdida,
        MovementType.inspeccion,
      ]);
      expect(MovementType.allowedFor(AssetStatus.perdido), [MovementType.recuperacion]);
      expect(MovementType.allowedFor(AssetStatus.danado), [
        MovementType.envioMantenimiento,
        MovementType.baja,
        MovementType.inspeccion,
      ]);
      expect(MovementType.allowedFor(AssetStatus.mantenimiento), [
        MovementType.retornoMantenimiento,
        MovementType.baja,
        MovementType.inspeccion,
      ]);
      expect(MovementType.allowedFor(AssetStatus.baja), isEmpty);
    });

    test('valores de la API se mapean en ambos sentidos', () {
      for (final t in MovementType.builtIns) {
        expect(MovementType.parse(t.apiValue), t);
      }
      expect(AssetStatus.parse('en_uso'), AssetStatus.enUso);
      expect(AssetStatus.enUso.apiValue, 'en_uso');
      expect(AssetStatus.parse('prestado'), AssetStatus.prestado);
      expect(AssetStatus.parse('danado'), AssetStatus.danado);
    });

    test('un código desconocido no rompe el historial: se humaniza y no se puede registrar', () {
      final t = MovementType.parse('inspeccion_altura');
      expect(t.label, 'Inspeccion altura');
      expect(t.apiValue, 'inspeccion_altura');
      expect(t.canApplyTo(AssetStatus.disponible), isFalse);
    });

    test('los tipos personalizados del catálogo se resuelven y filtran por estado', () {
      const custom = MovementType(
        apiValue: 'inspeccion_altura',
        label: 'Inspección en altura',
        from: [AssetStatus.disponible],
        to: null,
        requiresPhotos: true,
        system: false,
      );
      const inactive = MovementType(
        apiValue: 'viejo',
        label: 'Viejo',
        from: [AssetStatus.disponible],
        to: null,
        system: false,
        active: false,
      );
      const catalog = [...MovementType.builtIns, custom, inactive];
      expect(MovementType.parse('inspeccion_altura', catalog: catalog).label, 'Inspección en altura');
      final allowed = MovementType.allowedFor(AssetStatus.disponible, catalog: catalog);
      expect(allowed, contains(custom));
      expect(allowed, isNot(contains(inactive)));
      expect(MovementType.allowedFor(AssetStatus.enUso, catalog: catalog), isNot(contains(custom)));
    });

    test('reglas de campos: obligatorio, opcional u oculto', () {
      expect(MovementType.salida.projectRule, FieldRule.required);
      expect(MovementType.salida.responsibleRule, FieldRule.required);
      expect(MovementType.prestamo.projectRule, FieldRule.optional);
      expect(MovementType.prestamo.responsibleRule, FieldRule.required);
      expect(MovementType.devolucion.projectRule, FieldRule.hidden);
      expect(MovementType.inspeccion.responsibleRule, FieldRule.hidden);
      expect(MovementType.reporteDano.requiresPhotos, isTrue);
    });
  });
}

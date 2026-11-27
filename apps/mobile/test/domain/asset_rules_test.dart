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
      ]);
      expect(MovementType.allowedFor(AssetStatus.enUso), [
        MovementType.traslado,
        MovementType.devolucion,
        MovementType.envioMantenimiento,
      ]);
      expect(MovementType.allowedFor(AssetStatus.mantenimiento), [MovementType.retornoMantenimiento]);
      expect(MovementType.allowedFor(AssetStatus.baja), isEmpty);
    });

    test('valores de la API se mapean en ambos sentidos', () {
      for (final t in MovementType.values) {
        expect(MovementType.parse(t.apiValue), t);
      }
      expect(AssetStatus.parse('en_uso'), AssetStatus.enUso);
      expect(AssetStatus.enUso.apiValue, 'en_uso');
    });
  });
}

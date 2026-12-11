import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/core/storage/key_value_store.dart';
import 'package:silk_mobile/core/theme/app_theme.dart';
import 'package:silk_mobile/features/assets/domain/repositories/inspection_360_repository.dart';
import 'package:silk_mobile/features/assets/domain/repositories/photo_capture.dart';
import 'package:silk_mobile/features/assets/presentation/controllers/guided_360_controller.dart';
import 'package:silk_mobile/features/assets/presentation/widgets/guided_360_sheet.dart';

class MockCapture extends Mock implements PhotoCapture {}

class MockInspection extends Mock implements Inspection360Repository {}

void main() {
  late MockCapture capture;
  late MockInspection inspection;
  late MemoryKeyValueStore store;
  late Directory tmp;
  var n = 0;

  String newPhoto() {
    final f = File('${tmp.path}/p${n++}.jpg')..writeAsBytesSync([1, 2, 3]);
    return f.path;
  }

  ProviderContainer container() {
    final c = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        photoCaptureProvider.overrideWithValue(capture),
        inspection360RepositoryProvider.overrideWithValue(inspection),
        guided360StoreProvider.overrideWithValue(store),
      ],
    );
    addTearDown(c.dispose);
    return c;
  }

  setUp(() {
    capture = MockCapture();
    inspection = MockInspection();
    store = MemoryKeyValueStore();
    tmp = Directory.systemTemp.createTempSync('g360');
    when(() => capture.recoverLostPhoto()).thenAnswer((_) async => null);
    addTearDown(() => tmp.deleteSync(recursive: true));
  });

  group('Guided360Controller', () {
    test(
      'si la cámara falla queda en estado de error y se puede reintentar',
      () async {
        when(
          () => capture.takePhoto(),
        ).thenThrow(const UnexpectedFailure('Sin cámara'));
        final c = container();
        final ctrl = c.read(guided360Provider('a1').notifier);

        await ctrl.takePhoto();
        var s = c.read(guided360Provider('a1'));
        expect(s.phase, Guided360Phase.idle);
        expect(s.error, 'Sin cámara');

        final photo = newPhoto();
        when(() => capture.takePhoto()).thenAnswer((_) async => photo);
        await ctrl.takePhoto();
        s = c.read(guided360Provider('a1'));
        expect(s.error, isNull);
        expect(s.shots, [photo]);
      },
    );

    test(
      'una excepción inesperada de la cámara nunca deja la pantalla ocupada',
      () async {
        when(() => capture.takePhoto()).thenThrow(StateError('boom'));
        final c = container();
        await c.read(guided360Provider('a1').notifier).takePhoto();
        final s = c.read(guided360Provider('a1'));
        expect(s.busy, isFalse);
        expect(s.error, isNotNull);
      },
    );

    test('cancelar la cámara no agrega foto ni error', () async {
      when(() => capture.takePhoto()).thenAnswer((_) async => null);
      final c = container();
      await c.read(guided360Provider('a1').notifier).takePhoto();
      final s = c.read(guided360Provider('a1'));
      expect(s.shots, isEmpty);
      expect(s.error, isNull);
      expect(s.busy, isFalse);
    });

    test('recupera la foto perdida cuando Android mató la actividad', () async {
      final lost = newPhoto();
      when(() => capture.recoverLostPhoto()).thenAnswer((_) async => lost);
      final c = container();
      c.listen(guided360Provider('a1'), (_, _) {});
      await Future<void>.delayed(Duration.zero);
      await Future<void>.delayed(Duration.zero);
      expect(c.read(guided360Provider('a1')).shots, [lost]);
    });

    test(
      'restaura el borrador guardado al reabrir (ignora fotos que ya no existen)',
      () async {
        final ok = newPhoto();
        await store.put('draft:a1', '["$ok","/no/existe.jpg"]');
        final c = container();
        expect(c.read(guided360Provider('a1')).shots, [ok]);
      },
    );

    test(
      'si guardar falla conserva las fotos y reintenta; al terminar limpia el borrador',
      () async {
        var calls = 0;
        when(
          () => inspection.save(
            any(),
            any(),
            onProgress: any(named: 'onProgress'),
          ),
        ).thenAnswer((_) async {
          if (++calls == 1) throw const NetworkFailure();
        });
        final photos = [for (var i = 0; i < 4; i++) newPhoto()];
        var i = 0;
        when(() => capture.takePhoto()).thenAnswer((_) async => photos[i++]);
        final c = container();
        final ctrl = c.read(guided360Provider('a1').notifier);
        for (var k = 0; k < 4; k++) {
          await ctrl.takePhoto();
        }
        expect(c.read(guided360Provider('a1')).canSave, isTrue);

        await ctrl.save();
        var s = c.read(guided360Provider('a1'));
        expect(s.phase, Guided360Phase.idle);
        expect(s.error, 'Sin conexión con el servidor.');
        expect(s.shots, photos);

        await ctrl.save();
        s = c.read(guided360Provider('a1'));
        expect(s.phase, Guided360Phase.done);
        expect(s.shots, isEmpty);
        expect(store.get('draft:a1'), isNull);
      },
    );
  });

  group('Guided360Body', () {
    Future<void> pump(WidgetTester tester, {required VoidCallback onClose}) =>
        tester.pumpWidget(
          ProviderScope(
            retry: (_, _) => null,
            overrides: [
              photoCaptureProvider.overrideWithValue(capture),
              inspection360RepositoryProvider.overrideWithValue(inspection),
              guided360StoreProvider.overrideWithValue(store),
            ],
            child: MaterialApp(
              theme: AppTheme.light(),
              home: Scaffold(
                body: SingleChildScrollView(
                  child: Guided360Body(
                    assetId: 'a1',
                    assetName: 'Taladro',
                    onSaved: () {},
                    onClose: onClose,
                  ),
                ),
              ),
            ),
          ),
        );

    testWidgets(
      'muestra el error de la cámara, mantiene el botón activo y hay botón de cerrar',
      (tester) async {
        when(
          () => capture.takePhoto(),
        ).thenThrow(const UnexpectedFailure('Dale permiso de cámara.'));
        var closed = false;
        await pump(tester, onClose: () => closed = true);
        expect(find.text('Captura 360° guiada'), findsOneWidget);

        await tester.tap(find.byKey(const Key('guided360-shot')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 400));

        expect(find.text('Dale permiso de cámara.'), findsOneWidget);
        final button = tester.widget<FilledButton>(
          find.byKey(const Key('guided360-shot')),
        );
        expect(button.onPressed, isNotNull);

        await tester.tap(find.byKey(const Key('guided360-close')));
        expect(closed, isTrue);
      },
    );

    testWidgets('con 4 fotos y error de red ofrece Reintentar guardado', (
      tester,
    ) async {
      final photos = [for (var i = 0; i < 4; i++) newPhoto()];
      await store.put('draft:a1', '[${photos.map((p) => '"$p"').join(',')}]');
      when(
        () =>
            inspection.save(any(), any(), onProgress: any(named: 'onProgress')),
      ).thenThrow(const NetworkFailure());
      await pump(tester, onClose: () {});

      await tester.ensureVisible(find.byKey(const Key('guided360-save')));
      await tester.tap(find.byKey(const Key('guided360-save')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.byKey(const Key('guided360-error')), findsOneWidget);
      expect(find.textContaining('Reintentar guardado'), findsOneWidget);
    });

    testWidgets(
      'showGuided360Sheet abre el modal nativo con AppTheme.light sin fallos de layout',
      (tester) async {
        final photo = newPhoto();
        when(() => capture.takePhoto()).thenAnswer((_) async => photo);
        await tester.pumpWidget(
          ProviderScope(
            retry: (_, _) => null,
            overrides: [
              photoCaptureProvider.overrideWithValue(capture),
              inspection360RepositoryProvider.overrideWithValue(inspection),
              guided360StoreProvider.overrideWithValue(store),
            ],
            child: MaterialApp(
              theme: AppTheme.light(),
              home: Scaffold(
                body: Builder(
                  builder: (ctx) => ElevatedButton(
                    onPressed: () => showGuided360Sheet(
                      ctx,
                      assetId: 'a1',
                      assetName: 'Taladro',
                    ),
                    child: const Text('Abrir 360'),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.text('Abrir 360'));
        await tester.pumpAndSettle();
        expect(find.text('Captura 360° guiada'), findsOneWidget);

        await tester.tap(find.byKey(const Key('guided360-shot')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('guided360-undo')), findsOneWidget);
      },
    );
  });
}

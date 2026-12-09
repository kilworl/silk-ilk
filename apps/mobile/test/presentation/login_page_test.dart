import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:silk_mobile/core/error/failure.dart';
import 'package:silk_mobile/features/auth/domain/entities/user.dart';
import 'package:silk_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:silk_mobile/features/auth/presentation/controllers/auth_controller.dart';
import 'package:silk_mobile/features/auth/presentation/pages/login_page.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

void main() {
  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.restore()).thenAnswer((_) async => null);
  });

  Future<void> pump(WidgetTester tester) => tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      child: const MaterialApp(home: LoginPage()),
    ),
  );

  testWidgets('muestra el error de credenciales del backend', (tester) async {
    when(
      () => auth.login(
        email: any(named: 'email'),
        password: any(named: 'password'),
      ),
    ).thenThrow(const UnauthorizedFailure('Correo o contraseña incorrectos.'));

    await pump(tester);
    await tester.enterText(find.byKey(const Key('email')), 'Campo@SILK.local ');
    await tester.enterText(find.byKey(const Key('password')), 'mala');
    await tester.ensureVisible(find.text('Ingresar'));
    await tester.tap(find.text('Ingresar'));
    await tester.pumpAndSettle();

    expect(find.text('Correo o contraseña incorrectos.'), findsOneWidget);
    verify(() => auth.login(email: 'campo@silk.local', password: 'mala')).called(1);
  });

  testWidgets('valida el correo antes de llamar a la API', (tester) async {
    await pump(tester);
    await tester.enterText(find.byKey(const Key('email')), 'sin-arroba');
    await tester.enterText(find.byKey(const Key('password')), 'x');
    await tester.ensureVisible(find.text('Ingresar'));
    await tester.tap(find.text('Ingresar'));
    await tester.pumpAndSettle();

    expect(find.text('Escribe un correo válido.'), findsOneWidget);
    verifyNever(
      () => auth.login(
        email: any(named: 'email'),
        password: any(named: 'password'),
      ),
    );
  });

  test('Role.canRegisterMovements excluye al cliente', () {
    expect(Role.cliente.canRegisterMovements, isFalse);
    expect(Role.campo.canRegisterMovements, isTrue);
  });
}

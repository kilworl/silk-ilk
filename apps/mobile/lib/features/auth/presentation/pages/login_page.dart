import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../domain/entities/user.dart';
import '../controllers/auth_controller.dart';

class LoginPage extends ConsumerStatefulWidget {
  const LoginPage({super.key});

  @override
  ConsumerState<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends ConsumerState<LoginPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();

  /// Solo resalta el rol como guía visual; el rol real lo define la cuenta en el servidor.
  Role? _hint;

  static const _roles = <(Role, IconData, String, Color)>[
    (Role.admin, Icons.shield_outlined, 'Control total y auditoría', Color(0xFF2563EB)),
    (Role.bodega, Icons.warehouse_outlined, 'Inventario, etiquetas y movimientos', Color(0xFF16A34A)),
    (Role.campo, Icons.engineering_outlined, 'Registra movimientos en obra', Color(0xFFF59E0B)),
    (Role.cliente, Icons.apartment_outlined, 'Consulta de solo lectura', Color(0xFF64748B)),
  ];

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final error = auth.hasError ? auth.error.toString() : null;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Center(child: SilkLogo(size: 84)),
                const SizedBox(height: 16),
                const Text(
                  'SILK: Gestión de Activos',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                ),
                const Text(
                  'Control de herramientas y andamios · ILK Ingeniería',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: SilkColors.muted),
                ),
                const SizedBox(height: 20),
                SilkCard(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Column(
                    children: [
                      for (final (role, icon, description, color) in _roles)
                        ListTile(
                          key: Key('role-${role.name}'),
                          onTap: () => setState(() => _hint = role),
                          leading: Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: color.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Icon(icon, color: color),
                          ),
                          title: Text(role.label, style: const TextStyle(fontWeight: FontWeight.w600)),
                          subtitle: Text(description),
                          trailing: _hint == role
                              ? Icon(Icons.check_circle, color: color)
                              : const Icon(Icons.chevron_right, color: SilkColors.muted),
                        ),
                    ],
                  ),
                ),
                if (_hint != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      'Ingresa con tu cuenta de ${_hint!.label}. El rol lo asigna el administrador.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: SilkColors.muted, fontSize: 12),
                    ),
                  ),
                const SizedBox(height: 20),
                if (error != null) ...[
                  Text(
                    error,
                    key: const Key('login-error'),
                    style: const TextStyle(color: SilkColors.danger),
                  ),
                  const SizedBox(height: 12),
                ],
                TextField(
                  key: const Key('email'),
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  decoration: const InputDecoration(
                    labelText: 'Correo',
                    prefixIcon: Icon(Icons.mail_outline),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  key: const Key('password'),
                  controller: _password,
                  obscureText: true,
                  decoration: const InputDecoration(
                    labelText: 'Contraseña',
                    prefixIcon: Icon(Icons.lock_outline),
                  ),
                ),
                const SizedBox(height: 24),
                FilledButton(
                  onPressed: auth.isLoading
                      ? null
                      : () => ref.read(authControllerProvider.notifier).login(_email.text, _password.text),
                  child: Text(auth.isLoading ? 'Ingresando…' : 'Ingresar'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

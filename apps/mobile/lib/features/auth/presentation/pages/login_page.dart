import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/error/failure.dart';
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
  bool _obscurePassword = true;

  /// Solo resalta el rol como guía visual; el rol real lo define la cuenta en el servidor.
  Role? _hint;

  static const _roles = <(Role, IconData, String, Color)>[
    (Role.admin, Icons.shield_outlined, 'Control total y revisión general', Color(0xFF2563EB)),
    (Role.bodega, Icons.warehouse_outlined, 'Inventario, etiquetas y entregas', Color(0xFF16A34A)),
    (Role.campo, Icons.engineering_outlined, 'Registra salidas y devoluciones en obra', Color(0xFFF59E0B)),
    (Role.cliente, Icons.apartment_outlined, 'Consulta el estado de tu obra', Color(0xFF64748B)),
  ];

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _submit() {
    ref.read(authControllerProvider.notifier).login(_email.text, _password.text);
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final error = auth.hasError
        ? humanizeError(auth.error!, fallback: 'Revisa tu correo y contraseña e intenta de nuevo.')
        : null;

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
                const SizedBox(height: 4),
                const Text(
                  'Control de herramientas y andamios · ILK Ingeniería',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: SilkColors.muted),
                ),
                const SizedBox(height: 20),
                const Text(
                  'Escribe el correo y la contraseña que te dio tu supervisor para entrar.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 13.5, color: SilkColors.ink, fontWeight: FontWeight.w500),
                ),
                const SizedBox(height: 14),
                if (error != null) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: SilkColors.danger.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: SilkColors.danger.withValues(alpha: 0.35)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.error_outline, color: SilkColors.danger, size: 20),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            error,
                            key: const Key('login-error'),
                            style: const TextStyle(
                              color: SilkColors.danger,
                              fontWeight: FontWeight.w600,
                              fontSize: 13.5,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                ],
                TextField(
                  key: const Key('email'),
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  decoration: const InputDecoration(
                    labelText: 'Correo electrónico',
                    hintText: 'ejemplo@ilkingenieria.com',
                    prefixIcon: Icon(Icons.mail_outline),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  key: const Key('password'),
                  controller: _password,
                  obscureText: _obscurePassword,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => auth.isLoading ? null : _submit(),
                  decoration: InputDecoration(
                    labelText: 'Contraseña',
                    hintText: 'Tu contraseña personal',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      tooltip: _obscurePassword ? 'Mostrar contraseña' : 'Ocultar contraseña',
                      constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
                      icon: Icon(
                        _obscurePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                      ),
                      onPressed: () => setState(() => _obscurePassword = !_obscurePassword),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                  onPressed: auth.isLoading ? null : _submit,
                  child: Text(auth.isLoading ? 'Ingresando…' : 'Ingresar'),
                ),
                const SizedBox(height: 24),
                const Text(
                  'Perfiles disponibles en la app',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: SilkColors.muted),
                ),
                const SizedBox(height: 8),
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
                      'Tu cuenta de ${_hint!.label} se activa automáticamente al ingresar con tu correo.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: SilkColors.muted, fontSize: 12.5),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

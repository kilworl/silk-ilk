import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../controllers/auth_controller.dart';

/// "Más": cuenta, rol y cierre de sesión.
class MorePage extends ConsumerWidget {
  const MorePage({super.key});

  Future<void> _confirmLogout(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('¿Cerrar sesión?'),
        content: const Text('Tendrás que volver a escribir tu correo y contraseña para entrar.'),
        actions: [
          TextButton(
            style: TextButton.styleFrom(minimumSize: const Size(88, 44)),
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: SilkColors.danger,
              minimumSize: const Size(120, 44),
            ),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Cerrar sesión'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await ref.read(authControllerProvider.notifier).logout();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).value?.user;
    return Scaffold(
      appBar: AppBar(title: const Text('Mi cuenta')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            child: Row(
              children: [
                CircleAvatar(
                  radius: 26,
                  backgroundColor: SilkColors.primary,
                  child: Text(
                    (user?.name.isNotEmpty ?? false) ? user!.name[0].toUpperCase() : '?',
                    style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.name ?? 'Usuario',
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                      ),
                      Text(user?.email ?? '', style: const TextStyle(color: SilkColors.muted)),
                      const SizedBox(height: 4),
                      Text(
                        'Perfil: ${user?.role.label ?? 'Sin asignar'}',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SilkCard(
            padding: EdgeInsets.zero,
            child: Column(
              children: [
                const ListTile(
                  leading: Icon(Icons.verified_user_outlined, color: SilkColors.primary),
                  title: Text('Aplicación SILK'),
                  subtitle: Text('Control de herramientas y andamios · ILK Ingeniería'),
                ),
                const Divider(height: 1),
                ListTile(
                  key: const Key('logout'),
                  minVerticalPadding: 14,
                  leading: const Icon(Icons.logout, color: SilkColors.danger),
                  title: const Text(
                    'Cerrar sesión',
                    style: TextStyle(color: SilkColors.danger, fontWeight: FontWeight.w600),
                  ),
                  subtitle: const Text('Salir de esta cuenta en este celular'),
                  onTap: () => _confirmLogout(context, ref),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

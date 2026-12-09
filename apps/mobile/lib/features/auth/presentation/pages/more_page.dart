import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../controllers/auth_controller.dart';

/// "Más": cuenta, rol y cierre de sesión.
class MorePage extends ConsumerWidget {
  const MorePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authControllerProvider).value?.user;
    return Scaffold(
      appBar: AppBar(title: const Text('Más')),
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
                        user?.name ?? '—',
                        style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                      ),
                      Text(user?.email ?? '', style: const TextStyle(color: SilkColors.muted)),
                      const SizedBox(height: 4),
                      Text(
                        'Rol: ${user?.role.label ?? '—'}',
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
                  leading: Icon(Icons.cloud_outlined),
                  title: Text('Servidor'),
                  subtitle: Text(AppConfig.apiBaseUrl),
                ),
                const Divider(height: 1),
                ListTile(
                  key: const Key('logout'),
                  leading: const Icon(Icons.logout, color: SilkColors.danger),
                  title: const Text('Cerrar sesión', style: TextStyle(color: SilkColors.danger)),
                  onTap: () => ref.read(authControllerProvider.notifier).logout(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

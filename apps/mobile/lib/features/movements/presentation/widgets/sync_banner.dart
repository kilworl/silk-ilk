import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../controllers/movement_providers.dart';

/// Aviso persistente de movimientos guardados sin señal.
class SyncBanner extends ConsumerWidget {
  const SyncBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sync = ref.watch(syncControllerProvider);
    if (sync.queue.isEmpty) return const SizedBox.shrink();
    final rejected = sync.rejectedCount > 0;
    return Material(
      color: rejected ? const Color(0xFFFFE4E6) : const Color(0xFFFEF3C7),
      child: ListTile(
        leading: sync.syncing
            ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2))
            : Icon(rejected ? Icons.error_outline : Icons.cloud_off),
        title: Text(
          rejected
              ? '${sync.rejectedCount} movimiento(s) por revisar'
              : '${sync.pendingCount} movimiento(s) guardado(s) sin señal',
        ),
        subtitle: Text(
          rejected
              ? 'Toca aquí para ver el detalle.'
              : 'Se enviarán solos al volver el internet. Toca para verlos.',
        ),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => context.push('/sync'),
      ),
    );
  }
}

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/presentation/widgets/movement_chip.dart';
import '../../domain/entities/pending_movement.dart';
import '../controllers/movement_providers.dart';

/// Sincronización offline: cola de movimientos guardados en el celular.
class SyncQueuePage extends ConsumerWidget {
  const SyncQueuePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sync = ref.watch(syncControllerProvider);
    final controller = ref.read(syncControllerProvider.notifier);
    final online = ref.watch(onlineStatusProvider).value ?? true;
    final report = sync.lastReport;

    Future<void> runSync() async {
      final messenger = ScaffoldMessenger.of(context);
      final result = await controller.sync();
      if (result != null) {
        messenger.showSnackBar(
          SnackBar(
            content: Text(
              'Enviados: ${result.applied} · Rechazados: ${result.rejected} · En cola: ${result.remaining}',
            ),
          ),
        );
      }
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Sincronización offline'),
        actions: [
          IconButton(
            key: const Key('sync-refresh'),
            tooltip: 'Sincronizar ahora',
            onPressed: sync.syncing ? null : runSync,
            icon: sync.syncing
                ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2))
                : const Icon(Icons.sync),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          SilkCard(
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: SilkColors.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(online ? Icons.cloud_queue : Icons.cloud_off, color: SilkColors.primary),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Cola de movimientos pendientes (${sync.queue.length})',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                      ),
                      Text(
                        online
                            ? 'Con señal: se envían automáticamente.'
                            : 'Sin señal: se enviarán al reconectar.',
                        style: const TextStyle(color: SilkColors.muted),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: sync.syncing ? null : runSync,
            icon: const Icon(Icons.sync),
            label: Text(sync.syncing ? 'Sincronizando…' : 'Sincronizar ahora'),
          ),
          if (report != null && report.applied > 0) ...[
            const SizedBox(height: 16),
            SilkCard(
              child: Row(
                children: [
                  const Icon(Icons.check_circle, color: SilkColors.success),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text('${report.applied} movimiento(s) enviados en la última sincronización'),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          if (sync.queue.isEmpty)
            const SilkCard(
              child: Row(
                children: [
                  Icon(Icons.check_circle_outline, color: SilkColors.success),
                  SizedBox(width: 12),
                  Text('Todo está sincronizado.'),
                ],
              ),
            ),
          for (final m in sync.queue) ...[
            SilkCard(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                leading: MovementIcon(code: m.type.apiValue),
                title: Text(
                  '${m.type.label} · ${m.assetCode}',
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                subtitle: Text(m.error ?? formatDateTime(m.occurredAt)),
                trailing: m.status == PendingStatus.rejected
                    ? IconButton(
                        tooltip: 'Descartar',
                        icon: const Icon(Icons.delete_outline, color: SilkColors.danger),
                        onPressed: () => controller.discard(m.clientId),
                      )
                    : const Tooltip(
                        message: 'Pendiente',
                        child: Icon(Icons.schedule, color: SilkColors.warning),
                      ),
              ),
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}

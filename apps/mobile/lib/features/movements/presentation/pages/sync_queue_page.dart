import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/presentation/widgets/movement_chip.dart';
import '../../domain/entities/pending_movement.dart';
import '../controllers/movement_providers.dart';

/// Cola de movimientos guardados en el celular cuando no hay señal.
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
        final String message;
        if (result.applied > 0 && result.rejected == 0 && result.remaining == 0) {
          message = '¡Listo! Se enviaron ${result.applied} movimiento(s).';
        } else if (result.rejected > 0) {
          message = 'Se enviaron ${result.applied}. Hay ${result.rejected} por revisar.';
        } else if (result.remaining > 0) {
          message = 'Todavía sin señal. Quedan ${result.remaining} guardado(s) en tu celular.';
        } else {
          message = 'Todo está al día, no hay nada pendiente por enviar.';
        }
        messenger.showSnackBar(SnackBar(content: Text(message)));
      }
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Envíos pendientes'),
        actions: [
          IconButton(
            key: const Key('sync-refresh'),
            tooltip: 'Enviar pendientes ahora',
            constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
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
                        'Guardados en tu celular (${sync.queue.length})',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        online
                            ? 'Tienes señal: puedes enviarlos ahora o se enviarán solos.'
                            : 'Sin señal: se guardaron en tu celular y se enviarán solos al volver el internet.',
                        style: const TextStyle(color: SilkColors.muted, fontSize: 13),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(54)),
            onPressed: sync.syncing ? null : runSync,
            icon: const Icon(Icons.sync),
            label: Text(sync.syncing ? 'Enviando…' : 'Enviar pendientes ahora'),
          ),
          if (report != null && report.applied > 0) ...[
            const SizedBox(height: 16),
            SilkCard(
              child: Row(
                children: [
                  const Icon(Icons.check_circle, color: SilkColors.success),
                  const SizedBox(width: 12),
                  Expanded(child: Text('Se enviaron ${report.applied} movimiento(s) correctamente.')),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          if (sync.queue.isEmpty)
            const SilkCard(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.check_circle_outline, color: SilkColors.success),
                  SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('¡Todo al día!', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                        SizedBox(height: 2),
                        Text(
                          'Cuando registres movimientos sin señal, aparecerán aquí hasta que vuelva el internet.',
                          style: TextStyle(color: SilkColors.muted, fontSize: 13),
                        ),
                      ],
                    ),
                  ),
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
                subtitle: Text(
                  m.error != null
                      ? humanizeError(
                          BusinessFailure(m.error!),
                          fallback: 'Este movimiento necesita revisión antes de enviarse.',
                        )
                      : formatDateTime(m.occurredAt),
                ),
                trailing: m.status == PendingStatus.rejected
                    ? IconButton(
                        tooltip: 'Eliminar de la lista',
                        constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
                        icon: const Icon(Icons.delete_outline, color: SilkColors.danger),
                        onPressed: () => controller.discard(m.clientId),
                      )
                    : const Tooltip(
                        message: 'Esperando señal para enviarse',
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

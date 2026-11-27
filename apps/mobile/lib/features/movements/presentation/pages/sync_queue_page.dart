import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/utils/formatters.dart';
import '../../domain/entities/pending_movement.dart';
import '../controllers/movement_providers.dart';

class SyncQueuePage extends ConsumerWidget {
  const SyncQueuePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sync = ref.watch(syncControllerProvider);
    final controller = ref.read(syncControllerProvider.notifier);
    return Scaffold(
      appBar: AppBar(title: const Text('Movimientos sin enviar')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FilledButton.icon(
            onPressed: sync.syncing
                ? null
                : () async {
                    final messenger = ScaffoldMessenger.of(context);
                    final report = await controller.sync();
                    if (report != null) {
                      messenger.showSnackBar(
                        SnackBar(
                          content: Text(
                            'Enviados: ${report.applied} · Rechazados: ${report.rejected} · '
                            'En cola: ${report.remaining}',
                          ),
                        ),
                      );
                    }
                  },
            icon: const Icon(Icons.sync),
            label: Text(sync.syncing ? 'Sincronizando…' : 'Sincronizar ahora'),
          ),
          const SizedBox(height: 16),
          if (sync.queue.isEmpty) const Text('Todo está sincronizado.'),
          for (final m in sync.queue)
            Card(
              child: ListTile(
                leading: Icon(m.status == PendingStatus.rejected ? Icons.error_outline : Icons.schedule),
                title: Text('${m.type.label} · ${m.assetCode}'),
                subtitle: Text(m.error ?? formatDateTime(m.occurredAt)),
                trailing: m.status == PendingStatus.rejected
                    ? IconButton(
                        tooltip: 'Descartar',
                        icon: const Icon(Icons.delete_outline),
                        onPressed: () => controller.discard(m.clientId),
                      )
                    : null,
              ),
            ),
        ],
      ),
    );
  }
}

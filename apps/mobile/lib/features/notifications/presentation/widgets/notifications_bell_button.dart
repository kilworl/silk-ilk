import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../data/notifications_repository.dart';

/// Campana de notificaciones operativas en vivo con badge rojo y sondeo cada 12 s.
class NotificationsBellButton extends ConsumerStatefulWidget {
  const NotificationsBellButton({super.key});

  @override
  ConsumerState<NotificationsBellButton> createState() => _NotificationsBellButtonState();
}

class _NotificationsBellButtonState extends ConsumerState<NotificationsBellButton> {
  static const _pollInterval = Duration(seconds: 12);

  Timer? _pollTimer;
  List<AppNotification> _items = const [];
  int _unreadCount = 0;
  bool _fetching = false;

  @override
  void initState() {
    super.initState();
    unawaited(_poll());
    _pollTimer = Timer.periodic(_pollInterval, (_) {
      unawaited(_poll());
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _poll() async {
    if (_fetching) return;
    _fetching = true;
    try {
      final feed = await ref.read(notificationsRepositoryProvider).listNotifications();
      if (!mounted) return;
      setState(() {
        _items = feed.items;
        _unreadCount = feed.unreadCount;
      });
    } catch (_) {
      // Silencioso en polling en segundo plano para no molestar en campo/offline.
    } finally {
      _fetching = false;
    }
  }

  Future<void> _openSheet() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (_) => _NotificationsSheet(
        initialItems: _items,
        onFeedChanged: (items, unread) {
          if (!mounted) return;
          setState(() {
            _items = items;
            _unreadCount = unread;
          });
        },
      ),
    );
    if (mounted) {
      unawaited(_poll());
    }
  }

  @override
  Widget build(BuildContext context) {
    final badgeLabel = _unreadCount > 99 ? '99+' : '$_unreadCount';

    return Tooltip(
      message: 'Notificaciones',
      child: InkWell(
        key: const Key('notifications-bell-btn'),
        onTap: _openSheet,
        borderRadius: BorderRadius.circular(999),
        child: Container(
          constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: SilkColors.surface,
            shape: BoxShape.circle,
            border: Border.all(color: SilkColors.border),
          ),
          child: Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              const Icon(LucideIcons.bell, size: 20, color: SilkColors.ink),
              if (_unreadCount > 0)
                Positioned(
                  right: -6,
                  top: -6,
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                    decoration: BoxDecoration(
                      color: SilkColors.danger,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: SilkColors.surface, width: 1.5),
                    ),
                    child: Text(
                      badgeLabel,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        height: 1.2,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NotificationsSheet extends ConsumerStatefulWidget {
  const _NotificationsSheet({required this.initialItems, required this.onFeedChanged});

  final List<AppNotification> initialItems;
  final void Function(List<AppNotification> items, int unreadCount) onFeedChanged;

  @override
  ConsumerState<_NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends ConsumerState<_NotificationsSheet> {
  late List<AppNotification> _items;
  bool _loading = true;
  bool _markingAll = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _items = List<AppNotification>.from(widget.initialItems);
    unawaited(_refresh());
  }

  int get _unreadCount => _items.where((item) => !item.read).length;

  Future<void> _refresh() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final feed = await ref.read(notificationsRepositoryProvider).listNotifications();
      if (!mounted) return;
      setState(() {
        _items = feed.items;
        _loading = false;
      });
      widget.onFeedChanged(feed.items, feed.unreadCount);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'No se pudieron cargar las notificaciones.';
      });
    }
  }

  Future<void> _markAllRead() async {
    if (_markingAll || _unreadCount == 0) return;
    setState(() => _markingAll = true);
    try {
      await ref.read(notificationsRepositoryProvider).markAllRead();
      if (!mounted) return;
      final updated = _items.map((item) => item.copyWith(read: true)).toList();
      setState(() {
        _items = updated;
        _markingAll = false;
      });
      widget.onFeedChanged(updated, 0);
    } catch (_) {
      if (!mounted) return;
      setState(() => _markingAll = false);
    }
  }

  Future<void> _markOneRead(AppNotification item) async {
    if (item.read || item.id.isEmpty) return;
    final updated = [for (final n in _items) n.id == item.id ? n.copyWith(read: true) : n];
    setState(() => _items = updated);
    widget.onFeedChanged(updated, updated.where((n) => !n.read).length);
    try {
      await ref.read(notificationsRepositoryProvider).markRead(item.id);
    } catch (_) {
      // Se re-sincronizará en el próximo polling.
    }
  }

  @override
  Widget build(BuildContext context) {
    final maxHeight = MediaQuery.sizeOf(context).height * 0.78;
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: maxHeight),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(LucideIcons.bellRing, size: 20, color: SilkColors.primary),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text('Notificaciones', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                ),
                if (_unreadCount > 0)
                  TextButton(
                    onPressed: _markingAll ? null : _markAllRead,
                    style: TextButton.styleFrom(
                      minimumSize: const Size(0, 44),
                      foregroundColor: SilkColors.primary,
                    ),
                    child: Text(
                      _markingAll ? 'Marcando...' : 'Marcar todo como leído',
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            if (_loading && _items.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 36),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null && _items.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 28),
                child: Column(
                  children: [
                    const Icon(LucideIcons.wifiOff, size: 30, color: SilkColors.muted),
                    const SizedBox(height: 8),
                    Text(
                      _error!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: SilkColors.muted),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: _refresh,
                      icon: const Icon(LucideIcons.refreshCw, size: 16),
                      label: const Text('Reintentar'),
                      style: OutlinedButton.styleFrom(minimumSize: const Size(140, 44)),
                    ),
                  ],
                ),
              )
            else if (_items.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 32),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: SilkColors.success.withValues(alpha: 0.12),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(LucideIcons.circleCheck, size: 28, color: SilkColors.success),
                    ),
                    const SizedBox(height: 10),
                    const Text('Todo al día', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 4),
                    const Text(
                      'Aquí verás avisos de despachos, compras y alertas en vivo.',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 13, color: SilkColors.muted),
                    ),
                  ],
                ),
              )
            else
              Flexible(
                child: RefreshIndicator(
                  onRefresh: _refresh,
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: _items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, index) {
                      final item = _items[index];
                      return _NotificationTile(item: item, onTap: () => _markOneRead(item));
                    },
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  const _NotificationTile({required this.item, required this.onTap});

  final AppNotification item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final visual = _severityVisual(item.severity);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: item.read ? SilkColors.background : visual.color.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: item.read ? SilkColors.border : visual.color.withValues(alpha: 0.35)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: visual.color.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(visual.icon, size: 17, color: visual.color),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          item.title,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: item.read ? FontWeight.w600 : FontWeight.w800,
                            color: SilkColors.ink,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        _relativeTime(item.createdAt),
                        style: const TextStyle(fontSize: 11, color: SilkColors.muted),
                      ),
                    ],
                  ),
                  if (item.message.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(item.message, style: const TextStyle(fontSize: 13, color: SilkColors.ink)),
                  ],
                  if (item.actorName != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      item.actorName!,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: SilkColors.muted,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (!item.read) ...[
              const SizedBox(width: 8),
              Container(
                width: 8,
                height: 8,
                margin: const EdgeInsets.only(top: 5),
                decoration: BoxDecoration(color: visual.color, shape: BoxShape.circle),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

({Color color, IconData icon}) _severityVisual(String severity) {
  return switch (severity.toLowerCase()) {
    'critical' || 'error' || 'danger' => (color: SilkColors.danger, icon: LucideIcons.triangleAlert),
    'warning' || 'warn' => (color: SilkColors.warning, icon: LucideIcons.clockAlert),
    'success' => (color: SilkColors.success, icon: LucideIcons.circleCheck),
    _ => (color: SilkColors.primary, icon: LucideIcons.bell),
  };
}

String _relativeTime(DateTime dateTime) {
  final diff = DateTime.now().difference(dateTime);
  if (diff.inSeconds < 60) {
    final secs = diff.inSeconds < 0 ? 0 : diff.inSeconds;
    return 'hace ${secs}s';
  }
  if (diff.inMinutes < 60) {
    return 'hace ${diff.inMinutes}m';
  }
  if (diff.inHours < 24) {
    return 'hace ${diff.inHours}h';
  }
  if (diff.inDays < 7) {
    return 'hace ${diff.inDays}d';
  }
  return formatDateTime(dateTime);
}

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Notificación operativa recibida desde `/notifications`.
class AppNotification {
  const AppNotification({
    required this.id,
    required this.category,
    required this.severity,
    required this.title,
    required this.message,
    required this.read,
    required this.createdAt,
    this.actorName,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    final actor = _asNullableString(json['actorName'] ?? json['actor_name']);
    return AppNotification(
      id: _asString(json['id']),
      category: _asString(json['category'], fallback: 'operacion'),
      severity: _asString(json['severity'], fallback: 'info'),
      title: _asString(json['title'], fallback: 'Actualización operativa'),
      message: _asString(json['message']),
      actorName: actor,
      read: _asBool(json['read'] ?? json['isRead'] ?? json['is_read']),
      createdAt: _asDateTime(json['createdAt'] ?? json['created_at']) ?? DateTime.now(),
    );
  }

  final String id;
  final String category;
  final String severity;
  final String title;
  final String message;
  final String? actorName;
  final bool read;
  final DateTime createdAt;

  AppNotification copyWith({bool? read}) => AppNotification(
    id: id,
    category: category,
    severity: severity,
    title: title,
    message: message,
    actorName: actorName,
    read: read ?? this.read,
    createdAt: createdAt,
  );
}

class NotificationsFeed {
  const NotificationsFeed({required this.items, required this.unreadCount});

  final List<AppNotification> items;
  final int unreadCount;
}

class NotificationsRepository {
  const NotificationsRepository(this._api);

  final ApiClient _api;

  Future<NotificationsFeed> listNotifications({int limit = 30}) async {
    final json = await _api.get('/notifications', query: {'limit': limit});
    final raw = json['items'] ?? json['notifications'] ?? json['data'] ?? const <dynamic>[];
    final items = raw is List<dynamic>
        ? raw.whereType<Map<String, dynamic>>().map(AppNotification.fromJson).toList()
        : const <AppNotification>[];
    final unread =
        _asInt(json['unreadCount'] ?? json['unread_count']) ?? items.where((item) => !item.read).length;
    return NotificationsFeed(items: items, unreadCount: unread);
  }

  Future<void> markAllRead() async {
    await _api.post('/notifications/read-all', const <String, dynamic>{});
  }

  Future<void> markRead(String id) async {
    await _api.post('/notifications/${Uri.encodeComponent(id)}/read', const <String, dynamic>{});
  }
}

final notificationsRepositoryProvider = Provider<NotificationsRepository>(
  (ref) => NotificationsRepository(ref.watch(apiClientProvider)),
);

String _asString(Object? value, {String fallback = ''}) {
  if (value == null) return fallback;
  final text = value.toString().trim();
  return text.isEmpty ? fallback : text;
}

String? _asNullableString(Object? value) {
  if (value == null) return null;
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

bool _asBool(Object? value) {
  if (value is bool) return value;
  if (value is num) return value != 0;
  if (value is String) {
    final lower = value.trim().toLowerCase();
    return lower == 'true' || lower == '1';
  }
  return false;
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value);
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

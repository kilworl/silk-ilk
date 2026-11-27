import '../../../../core/network/api_client.dart';
import '../../domain/entities/pending_movement.dart';
import '../models/pending_movement_model.dart';

class SyncItemResult {
  const SyncItemResult({required this.clientId, required this.accepted, this.message});

  final String clientId;

  /// `applied` o `duplicate` en el servidor.
  final bool accepted;
  final String? message;
}

abstract interface class MovementRemoteDataSource {
  Future<void> register(PendingMovement movement);
  Future<List<SyncItemResult>> sync(List<PendingMovement> movements);
}

class HttpMovementRemoteDataSource implements MovementRemoteDataSource {
  const HttpMovementRemoteDataSource(this._api);

  final ApiClient _api;

  @override
  Future<void> register(PendingMovement movement) async {
    await _api.post('/movements', PendingMovementModel.toApi(movement));
  }

  @override
  Future<List<SyncItemResult>> sync(List<PendingMovement> movements) async {
    final json = await _api.post('/movements/sync', {
      'movements': movements.map(PendingMovementModel.toApi).toList(),
    });
    return (json['results'] as List<dynamic>).cast<Map<String, dynamic>>().map((r) {
      return SyncItemResult(
        clientId: r['clientId'] as String,
        accepted: r['status'] != 'rejected',
        message: r['message'] as String?,
      );
    }).toList();
  }
}

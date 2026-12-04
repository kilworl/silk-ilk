import '../../../../core/error/failure.dart';
import '../../../../core/location/location_service.dart';
import '../../../../core/utils/clock.dart';
import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/domain/repositories/asset_repository.dart';
import '../entities/pending_movement.dart';
import '../repositories/movement_repository.dart';

class RegisterMovementParams {
  const RegisterMovementParams({
    required this.asset,
    required this.type,
    this.projectId,
    this.responsibleId,
    this.location,
    this.notes,
    this.photoPaths = const [],
  });

  final Asset asset;
  final MovementType type;
  final String? projectId;
  final String? responsibleId;
  final String? location;
  final String? notes;
  final List<String> photoPaths;
}

/// Caso de uso principal en campo: escanear → confirmar → guardar.
/// Valida la regla de negocio localmente para dar feedback aun sin señal.
class RegisterMovement {
  const RegisterMovement({
    required this._movements,
    required this._assets,
    required this._location,
    required this._clock,
    required this._ids,
  });

  final MovementRepository _movements;
  final AssetRepository _assets;
  final LocationService _location;
  final Clock _clock;
  final IdGenerator _ids;

  Future<SubmitOutcome> call(RegisterMovementParams p) async {
    _validate(p);

    final gps = await _location.current();
    final now = _clock.now();
    final movement = PendingMovement(
      clientId: _ids.next(),
      assetId: p.asset.id,
      assetCode: p.asset.code,
      type: p.type,
      occurredAt: now,
      projectId: p.type.projectRule == FieldRule.hidden ? null : p.projectId,
      responsibleId: p.type.responsibleRule == FieldRule.hidden ? null : p.responsibleId,
      location: _clean(p.location),
      latitude: gps?.latitude,
      longitude: gps?.longitude,
      notes: _clean(p.notes),
      localPhotoPaths: p.photoPaths,
    );

    final outcome = await _movements.submit(movement);
    // Misma proyección que el backend: "sin cambio" conserva la asignación,
    // un estado "en manos de alguien" la fija y cualquier otro la libera.
    final to = p.type.to;
    final unchanged = to == null;
    await _assets.saveLocal(
      p.asset.projectWith(
        status: to ?? p.asset.status,
        projectId: unchanged ? p.asset.currentProjectId : (p.type.holds ? movement.projectId : null),
        responsibleId: unchanged
            ? p.asset.currentResponsibleId
            : (p.type.holds ? movement.responsibleId : null),
        location: movement.location ?? (to == AssetStatus.disponible ? 'Bodega' : null),
        at: now,
      ),
    );
    return outcome;
  }

  void _validate(RegisterMovementParams p) {
    if (!p.type.canApplyTo(p.asset.status)) {
      throw BusinessFailure(
        'No se puede registrar "${p.type.label}" en un activo ${p.asset.status.label.toLowerCase()}.',
        code: 'INVALID_TRANSITION',
      );
    }
    if (p.type.requiresProject && p.projectId == null) {
      throw const BusinessFailure('Selecciona el proyecto.');
    }
    if (p.type.requiresResponsible && p.responsibleId == null) {
      throw const BusinessFailure('Selecciona el responsable.');
    }
    if (p.type.requiresPhotos && p.photoPaths.isEmpty) {
      throw BusinessFailure(
        '"${p.type.label}" exige al menos una foto de evidencia.',
        code: 'PHOTOS_REQUIRED',
      );
    }
    if (p.type.apiValue == 'traslado' &&
        p.projectId == p.asset.currentProjectId &&
        p.responsibleId == p.asset.currentResponsibleId) {
      throw const BusinessFailure('El traslado debe cambiar el proyecto o el responsable.');
    }
  }

  static String? _clean(String? v) => (v == null || v.trim().isEmpty) ? null : v.trim();
}

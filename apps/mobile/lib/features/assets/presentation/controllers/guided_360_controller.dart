import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/di/core_providers.dart';
import '../../../../core/error/failure.dart';
import '../../../../core/storage/key_value_store.dart';
import '../../data/datasources/image_picker_photo_capture.dart';
import '../../data/repositories/inspection_360_repository_impl.dart';
import '../../domain/repositories/inspection_360_repository.dart';
import '../../domain/repositories/photo_capture.dart';
import '../../../movements/data/datasources/evidence_uploader_impl.dart';

const guided360MinShots = 4;
const guided360TargetShots = 8;

/// Borrador de la captura (rutas de fotos por activo). Se inyecta en `main()`.
final guided360StoreProvider = Provider<KeyValueStore>((ref) => throw UnimplementedError('guided360'));

final photoCaptureProvider = Provider<PhotoCapture>((ref) => ImagePickerPhotoCapture());

final inspection360RepositoryProvider = Provider<Inspection360Repository>(
  (ref) => Inspection360RepositoryImpl(
    ref.watch(apiClientProvider),
    HttpEvidenceUploader(ref.watch(apiClientProvider)),
  ),
);

enum Guided360Phase { idle, capturing, uploading, done }

class Guided360State {
  const Guided360State({this.shots = const [], this.phase = Guided360Phase.idle, this.progress, this.error});

  final List<String> shots;
  final Guided360Phase phase;
  final String? progress;
  final String? error;

  bool get busy => phase == Guided360Phase.capturing || phase == Guided360Phase.uploading;
  bool get canSave => shots.length >= guided360MinShots && !busy;

  Guided360State copyWith({
    List<String>? shots,
    Guided360Phase? phase,
    String? progress,
    String? error,
    bool clearError = false,
  }) => Guided360State(
    shots: shots ?? this.shots,
    phase: phase ?? this.phase,
    progress: progress,
    error: clearError ? null : (error ?? this.error),
  );
}

/// Estado del asistente de captura 360° de un activo.
///
/// Nunca deja la pantalla sin salida: cualquier fallo (cámara, red, disco) termina en
/// [Guided360State.error] con las fotos intactas para reintentar. Las fotos se guardan en un
/// borrador local y se recuperan si Android mata la app mientras la cámara estaba abierta.
class Guided360Controller extends Notifier<Guided360State> {
  Guided360Controller(this.assetId);

  final String assetId;

  String get _key => 'draft:$assetId';

  @override
  Guided360State build() {
    Future.microtask(_recoverLostPhoto);
    return Guided360State(shots: _loadDraft());
  }

  List<String> _loadDraft() {
    try {
      final raw = ref.read(guided360StoreProvider).get(_key);
      if (raw == null) return const [];
      final paths = (jsonDecode(raw) as List).cast<String>();
      return paths.where((p) => File(p).existsSync()).toList();
    } on Object {
      return const [];
    }
  }

  Future<void> _persistDraft() async {
    try {
      final store = ref.read(guided360StoreProvider);
      if (state.shots.isEmpty) {
        await store.delete(_key);
      } else {
        await store.put(_key, jsonEncode(state.shots));
      }
    } on Object {
      // El borrador es un extra; si falla no se interrumpe la captura.
    }
  }

  Future<void> _recoverLostPhoto() async {
    final path = await ref.read(photoCaptureProvider).recoverLostPhoto();
    if (!ref.mounted || path == null || state.shots.contains(path)) return;
    state = state.copyWith(shots: [...state.shots, path]);
    await _persistDraft();
  }

  Future<void> takePhoto() async {
    if (state.busy || state.shots.length >= guided360TargetShots + 4) return;
    state = state.copyWith(phase: Guided360Phase.capturing, clearError: true);
    try {
      final path = await ref.read(photoCaptureProvider).takePhoto();
      if (!ref.mounted) return;
      state = state.copyWith(shots: path == null ? null : [...state.shots, path], phase: Guided360Phase.idle);
      await _persistDraft();
    } on Failure catch (e) {
      if (ref.mounted) state = state.copyWith(phase: Guided360Phase.idle, error: e.message);
    } on Object catch (_) {
      if (ref.mounted) {
        state = state.copyWith(
          phase: Guided360Phase.idle,
          error: 'No se pudo tomar la foto. Intenta de nuevo.',
        );
      }
    }
  }

  Future<void> addPhotoPath(String path) async {
    if (state.busy || state.shots.length >= guided360TargetShots + 4) return;
    state = state.copyWith(shots: [...state.shots, path], phase: Guided360Phase.idle, clearError: true);
    await _persistDraft();
  }

  Future<void> undoLast() async {
    if (state.busy || state.shots.isEmpty) return;
    state = state.copyWith(shots: state.shots.sublist(0, state.shots.length - 1), clearError: true);
    await _persistDraft();
  }

  Future<void> discard() async {
    if (state.busy) return;
    state = const Guided360State();
    await _persistDraft();
  }

  Future<void> save() async {
    if (!state.canSave) return;
    state = state.copyWith(
      phase: Guided360Phase.uploading,
      progress: 'Subiendo vistas 360°…',
      clearError: true,
    );
    try {
      await ref
          .read(inspection360RepositoryProvider)
          .save(
            assetId,
            state.shots,
            onProgress: (done, total) {
              if (ref.mounted) {
                state = state.copyWith(
                  phase: Guided360Phase.uploading,
                  progress: done < total ? 'Subiendo vista ${done + 1} de $total…' : 'Guardando inspección…',
                );
              }
            },
          );
      if (!ref.mounted) return;
      state = const Guided360State(phase: Guided360Phase.done);
      await _persistDraft();
    } on Failure catch (e) {
      if (ref.mounted) state = state.copyWith(phase: Guided360Phase.idle, error: e.message);
    } on Object catch (_) {
      if (ref.mounted) {
        state = state.copyWith(
          phase: Guided360Phase.idle,
          error: 'No se pudo guardar la inspección. Intenta de nuevo.',
        );
      }
    }
  }
}

final guided360Provider = NotifierProvider.family<Guided360Controller, Guided360State, String>(
  Guided360Controller.new,
);

/// Consulta la inspección 360° guardada en el servidor para mostrar el visor interactivo.
final assetInspection360Provider = FutureProvider.family<Inspection360Data?, String>(
  (ref, assetId) => ref.watch(inspection360RepositoryProvider).getByAssetId(assetId),
);

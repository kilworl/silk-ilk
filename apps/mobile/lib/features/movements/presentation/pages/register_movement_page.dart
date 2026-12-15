import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/movement_type.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../../assets/presentation/widgets/movement_chip.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../catalog/domain/entities/catalog.dart';
import '../../../catalog/presentation/controllers/catalog_providers.dart';
import '../../../phase1/presentation/widgets/mobile_signature_pad.dart';
import '../../../tracking/data/tracking_repository.dart';
import '../../data/datasources/photo_compressor.dart';
import '../../domain/entities/pending_movement.dart';
import '../../domain/usecases/register_movement.dart';
import '../controllers/movement_providers.dart';

/// Paso 3: confirmar proyecto/responsable y guardar (con o sin señal).
class RegisterMovementPage extends ConsumerWidget {
  const RegisterMovementPage({required this.assetId, required this.typeCode, super.key});

  final String assetId;

  /// Código del tipo (puede ser uno personalizado del catálogo en caché).
  final String typeCode;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asset = ref.watch(assetProvider(assetId));
    final catalog = ref.watch(catalogProvider);
    final type = catalog.value?.movementType(typeCode) ?? MovementType.parse(typeCode);
    return Scaffold(
      appBar: AppBar(title: const Text('Registrar movimiento')),
      body: switch ((asset, catalog)) {
        (AsyncData(value: final a), AsyncData(value: final c)) => _MovementForm(
          asset: a,
          catalog: c,
          type: type,
        ),
        (AsyncError(:final error), _) || (_, AsyncError(:final error)) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: SilkCard(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.error_outline, size: 38, color: SilkColors.muted),
                  const SizedBox(height: 12),
                  const Text(
                    'No pudimos abrir el formulario',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    humanizeError(error, fallback: 'Revisa tu señal e intenta de nuevo en unos segundos.'),
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: SilkColors.muted, fontSize: 13.5),
                  ),
                  const SizedBox(height: 16),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size(180, 48)),
                    onPressed: () {
                      ref.invalidate(assetProvider(assetId));
                      ref.invalidate(catalogProvider);
                    },
                    icon: const Icon(Icons.refresh),
                    label: const Text('Reintentar'),
                  ),
                ],
              ),
            ),
          ),
        ),
        _ => const Center(child: CircularProgressIndicator()),
      },
    );
  }
}

class _MovementForm extends ConsumerStatefulWidget {
  const _MovementForm({required this.asset, required this.catalog, required this.type});

  final Asset asset;
  final Catalog catalog;
  final MovementType type;

  @override
  ConsumerState<_MovementForm> createState() => _MovementFormState();
}

class _MovementFormState extends ConsumerState<_MovementForm> {
  static const _signatureRequiredTypes = <String>{
    'salida',
    'traslado',
    'devolucion',
    'retorno_mantenimiento',
    'envio_mantenimiento',
  };
  static const _dispatchOfferTypes = <String>{'salida', 'traslado', 'devolucion'};

  /// Tipo elegido: arranca con el de la ruta y se puede cambiar entre los permitidos.
  late MovementType _type = widget.type;
  late String? _projectId = widget.asset.currentProjectId;
  late String? _responsibleId = widget.asset.currentResponsibleId;
  final _location = TextEditingController();
  final _notes = TextEditingController();
  final _signatureController = MobileSignatureController();
  late final TextEditingController _signerName;
  final _photos = <String>[];
  String? _signatureError;
  bool _saving = false;

  bool get _requiresSignature => _signatureRequiredTypes.contains(_type.apiValue);

  @override
  void initState() {
    super.initState();
    final userName = ref.read(authControllerProvider).value?.user.name ?? '';
    _signerName = TextEditingController(text: userName);
    _signatureController.addListener(_onSignatureChanged);
  }

  void _onSignatureChanged() {
    if (_signatureError != null && _signatureController.hasSignature && mounted) {
      setState(() => _signatureError = null);
    }
  }

  @override
  void dispose() {
    _signatureController
      ..removeListener(_onSignatureChanged)
      ..dispose();
    _signerName.dispose();
    _location.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final messenger = ScaffoldMessenger.of(context);
    final signerName = _signerName.text.trim();
    if (_requiresSignature) {
      if (signerName.isEmpty) {
        setState(() => _signatureError = 'Escribe el nombre de quien firma antes de guardar.');
        messenger.showSnackBar(
          const SnackBar(content: Text('Falta el nombre de quien firma el movimiento.')),
        );
        return;
      }
      if (!_signatureController.hasSignature) {
        setState(
          () => _signatureError = 'La firma electrónica es obligatoria para ${_type.label.toLowerCase()}.',
        );
        messenger.showSnackBar(
          SnackBar(content: Text('Firma en el recuadro para registrar ${_type.label.toLowerCase()}.')),
        );
        return;
      }
    }

    setState(() {
      _signatureError = null;
      _saving = true;
    });

    final rawNotes = _notes.text.trim();
    final currentUserName = ref.read(authControllerProvider).value?.user.name.trim() ?? '';
    final effectiveSigner = signerName.isNotEmpty
        ? signerName
        : (currentUserName.isNotEmpty ? currentUserName : 'Usuario');
    final notesWithSignature = _signatureController.hasSignature
        ? '${rawNotes.isEmpty ? '' : '$rawNotes\n'}[Firma electrónica: $effectiveSigner · ${formatDateTime(DateTime.now())}]'
        : _notes.text;

    try {
      final photoPaths = List<String>.from(_photos);
      if (_signatureController.hasSignature) {
        final dataUrl = await _signatureController.toPngDataUrl();
        if (dataUrl != null && dataUrl.isNotEmpty) {
          final commaIndex = dataUrl.indexOf(',');
          final base64Part = commaIndex >= 0 ? dataUrl.substring(commaIndex + 1) : dataUrl;
          final bytes = base64Decode(base64Part);
          final tempDir = await getTemporaryDirectory();
          final file = File('${tempDir.path}/silk_firma_${DateTime.now().millisecondsSinceEpoch}.png');
          await file.writeAsBytes(bytes, flush: true);
          photoPaths.add(file.path);
        }
      }

      final outcome = await ref
          .read(registerMovementProvider)
          .call(
            RegisterMovementParams(
              asset: widget.asset,
              type: _type,
              projectId: _projectId,
              responsibleId: _responsibleId,
              location: _location.text,
              notes: notesWithSignature,
              photoPaths: photoPaths,
            ),
          );
      ref
        ..invalidate(assetProvider(widget.asset.id))
        ..invalidate(assetHistoryProvider(widget.asset.id))
        ..invalidate(inventoryProvider);
      ref.read(syncControllerProvider.notifier).refresh();
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            outcome == SubmitOutcome.synced
                ? '¡Listo! ${_type.label} guardada.'
                : 'Sin señal: se guardó en tu celular y se enviará solo al volver el internet.',
          ),
        ),
      );
      if (!mounted) return;
      if (_dispatchOfferTypes.contains(_type.apiValue)) {
        final createdDispatch = await _showCreateDispatchSheet();
        if (!mounted) return;
        final router = GoRouter.of(context);
        if (createdDispatch) {
          if (router.canPop()) {
            router.pop();
            unawaited(router.push('/tracking'));
          } else {
            router.go('/tracking');
          }
        } else {
          context.pop();
        }
        return;
      }
      context.pop();
    } catch (e) {
      messenger.showSnackBar(
        SnackBar(
          content: Text(
            humanizeError(
              e,
              fallback: 'No pudimos guardar el movimiento. Revisa los datos e intenta de nuevo.',
            ),
          ),
        ),
      );
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<bool> _showCreateDispatchSheet() async {
    final selectedProject = widget.catalog.project(_projectId);
    final previousProject = widget.catalog.project(widget.asset.currentProjectId);
    final destinationDefault = _type.apiValue == 'devolucion'
        ? 'Bodega Central / Oficina'
        : (selectedProject?.name.trim().isNotEmpty ?? false)
            ? selectedProject!.name.trim()
            : 'Obra asignada';

    final assetLocation = widget.asset.location?.trim() ?? '';
    final pickupDefault = _type.apiValue == 'salida'
        ? 'Bodega Central'
        : assetLocation.isNotEmpty
            ? assetLocation
            : (previousProject?.name.trim().isNotEmpty ?? false)
                ? previousProject!.name.trim()
                : 'Bodega Central';

    final currentUserName = ref.read(authControllerProvider).value?.user.name.trim() ?? '';
    final driverName = currentUserName.isNotEmpty ? currentUserName : 'Conductor';
    final itemsSummary = '${widget.asset.code} · ${widget.asset.name}';

    final created = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _CreateDispatchSheet(
        itemsSummary: itemsSummary,
        purpose: _type.apiValue,
        purposeLabel: _type.label,
        driverName: driverName,
        initialDestination: destinationDefault,
        initialPickupLocation: pickupDefault,
      ),
    );
    return created ?? false;
  }

  Future<void> _addPhoto(ImageSource source) async {
    try {
      final picked = await ImagePicker().pickImage(source: source, imageQuality: 85);
      if (picked == null) return;
      final stored = await const PhotoCompressor().persist(picked.path);
      if (mounted) setState(() => _photos.add(stored));
    } on Object {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No pudimos abrir la cámara o la galería. Intenta de nuevo.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final type = _type;
    final showProject = type.projectRule != FieldRule.hidden;
    final showResponsible = type.responsibleRule != FieldRule.hidden;
    final allowed = widget.catalog.allowedFor(widget.asset.status);
    final options = allowed.any((t) => t.apiValue == type.apiValue) ? allowed : [type, ...allowed];
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        SilkCard(
          child: Row(
            children: [
              MovementIcon(code: type.apiValue),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(widget.asset.name, style: Theme.of(context).textTheme.titleMedium),
                    Text(
                      widget.asset.code,
                      style: const TextStyle(color: SilkColors.muted, fontFamily: 'monospace'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        const Text(
          'Completa los datos y toca "Guardar movimiento" al final.',
          style: TextStyle(fontSize: 13, color: SilkColors.muted),
        ),
        const SizedBox(height: 16),
        DropdownButtonFormField<String>(
          key: const Key('movement-type'),
          initialValue: type.apiValue,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Tipo de movimiento'),
          items: [for (final t in options) DropdownMenuItem(value: t.apiValue, child: Text(t.label))],
          onChanged: (code) => _select(options, code),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final t in options)
              MovementChip(
                code: t.apiValue,
                label: t.label,
                selected: t.apiValue == type.apiValue,
                onTap: () => _select(options, t.apiValue),
              ),
          ],
        ),
        if (type.description != null) ...[
          const SizedBox(height: 8),
          Text(type.description!, style: const TextStyle(color: SilkColors.muted)),
        ],
        const SizedBox(height: 20),
        if (showProject) ...[
          DropdownButtonFormField<String>(
            initialValue: _projectId,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: type.projectRule == FieldRule.required
                  ? 'Proyecto u obra destino'
                  : 'Proyecto (opcional)',
              hintText: 'Elige una obra',
            ),
            items: [
              for (final p in widget.catalog.projects) DropdownMenuItem(value: p.id, child: Text(p.display)),
            ],
            onChanged: (v) => setState(() => _projectId = v),
          ),
          const SizedBox(height: 12),
        ],
        if (showResponsible) ...[
          DropdownButtonFormField<String>(
            initialValue: _responsibleId,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: type.responsibleRule == FieldRule.required
                  ? 'Persona responsable'
                  : 'Responsable (opcional)',
              hintText: 'Elige una persona',
            ),
            items: [
              for (final p in widget.catalog.people) DropdownMenuItem(value: p.id, child: Text(p.name)),
            ],
            onChanged: (v) => setState(() => _responsibleId = v),
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          controller: _location,
          decoration: const InputDecoration(
            labelText: 'Ubicación exacta (opcional)',
            hintText: 'Ej: Torre 2, piso 5',
          ),
        ),
        const SizedBox(height: 16),
        _EvidenceBox(
          required: type.requiresPhotos,
          photos: _photos,
          onCamera: _photos.length < 5 ? () => _addPhoto(ImageSource.camera) : null,
          onGallery: _photos.length < 5 ? () => _addPhoto(ImageSource.gallery) : null,
          onRemove: (path) => setState(() => _photos.remove(path)),
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _notes,
          maxLines: 3,
          decoration: const InputDecoration(
            labelText: 'Observaciones (opcional)',
            hintText: 'Estado del equipo, golpes, accesorios entregados…',
          ),
        ),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: SilkColors.surface,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: _signatureError != null ? SilkColors.danger : SilkColors.border,
              width: _signatureError != null ? 1.5 : 1.2,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Icon(LucideIcons.shieldCheck, size: 18, color: SilkColors.primary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _requiresSignature
                              ? 'Firma electrónica (obligatoria)'
                              : 'Firma electrónica (opcional)',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: SilkColors.ink,
                          ),
                        ),
                        Text(
                          _requiresSignature
                              ? 'Queda registrada en el historial y reportes del equipo.'
                              : 'Puedes firmar si deseas dejar constancia de quien registra.',
                          style: const TextStyle(fontSize: 12.5, color: SilkColors.muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('signature-signer-name'),
                controller: _signerName,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Nombre de quien firma',
                  hintText: 'Ej: Carlos Pérez',
                  prefixIcon: Icon(LucideIcons.userCheck, size: 18),
                ),
                onChanged: (_) {
                  if (_signatureError != null && _signerName.text.trim().isNotEmpty) {
                    setState(() => _signatureError = null);
                  }
                },
              ),
              const SizedBox(height: 12),
              MobileSignaturePad(
                controller: _signatureController,
                height: 165,
                label: _requiresSignature ? 'Firma digital *' : 'Firma digital',
              ),
              if (_signatureError != null) ...[
                const SizedBox(height: 10),
                Row(
                  children: [
                    const Icon(Icons.error_outline, size: 16, color: SilkColors.danger),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        _signatureError!,
                        style: const TextStyle(
                          color: SilkColors.danger,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'La fecha, la hora, tu nombre y la ubicación se guardan automáticamente.',
          style: TextStyle(color: SilkColors.muted, fontSize: 12.5),
        ),
        const SizedBox(height: 20),
        FilledButton(
          key: const Key('save-movement'),
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Guardando…' : 'Guardar movimiento'),
        ),
      ],
    );
  }

  void _select(List<MovementType> options, String? code) {
    final next = options.where((t) => t.apiValue == code).firstOrNull;
    if (next != null && next.apiValue != _type.apiValue) {
      setState(() {
        _type = next;
        _signatureError = null;
      });
    }
  }
}

/// Recuadro de evidencias: "Tomar fotos de evidencia".
class _EvidenceBox extends StatelessWidget {
  const _EvidenceBox({
    required this.required,
    required this.photos,
    required this.onCamera,
    required this.onGallery,
    required this.onRemove,
  });

  final bool required;
  final List<String> photos;
  final VoidCallback? onCamera;
  final VoidCallback? onGallery;
  final ValueChanged<String> onRemove;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: SilkColors.primary.withValues(alpha: 0.04),
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: SilkColors.primary.withValues(alpha: 0.35), width: 1.4),
    ),
    child: Column(
      children: [
        InkWell(
          key: const Key('evidence-camera'),
          onTap: onCamera,
          borderRadius: BorderRadius.circular(14),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: SilkColors.primary.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.photo_camera_outlined, color: SilkColors.primary, size: 30),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Tomar fotos de evidencia',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontWeight: FontWeight.w600),
                ),
                Text(
                  required ? 'Obligatoria al menos 1 foto (máx. 5)' : 'Opcional · hasta 5 fotos',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: SilkColors.muted, fontSize: 12.5),
                ),
              ],
            ),
          ),
        ),
        TextButton.icon(
          style: TextButton.styleFrom(minimumSize: const Size(160, 44)),
          onPressed: onGallery,
          icon: const Icon(Icons.photo_library_outlined),
          label: const Text('Elegir de la galería'),
        ),
        if (photos.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final path in photos)
                Stack(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Image.file(File(path), width: 76, height: 76, fit: BoxFit.cover),
                    ),
                    Positioned(
                      right: 4,
                      top: 4,
                      child: InkWell(
                        onTap: () => onRemove(path),
                        borderRadius: BorderRadius.circular(999),
                        child: Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.65),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.close, size: 16, color: Colors.white),
                        ),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ],
      ],
    ),
  );
}

class _CreateDispatchSheet extends ConsumerStatefulWidget {
  const _CreateDispatchSheet({
    required this.itemsSummary,
    required this.purpose,
    required this.purposeLabel,
    required this.driverName,
    required this.initialDestination,
    required this.initialPickupLocation,
  });

  final String itemsSummary;
  final String purpose;
  final String purposeLabel;
  final String driverName;
  final String initialDestination;
  final String initialPickupLocation;

  @override
  ConsumerState<_CreateDispatchSheet> createState() => _CreateDispatchSheetState();
}

class _CreateDispatchSheetState extends ConsumerState<_CreateDispatchSheet> {
  late final TextEditingController _destination = TextEditingController(
    text: widget.initialDestination,
  );
  late final TextEditingController _pickup = TextEditingController(
    text: widget.initialPickupLocation,
  );
  final TextEditingController _vehicle = TextEditingController(text: 'Camioneta / Moto de obra');
  bool _creating = false;
  String? _error;

  @override
  void dispose() {
    _destination.dispose();
    _pickup.dispose();
    _vehicle.dispose();
    super.dispose();
  }

  Future<void> _createDispatch() async {
    final destination = _destination.text.trim();
    if (destination.isEmpty) {
      setState(() => _error = 'Indica el destino del despacho.');
      return;
    }

    setState(() {
      _creating = true;
      _error = null;
    });

    final vehicle = _vehicle.text.trim().isNotEmpty
        ? _vehicle.text.trim()
        : 'Camioneta / Moto de obra';
    final pickup = _pickup.text.trim();

    try {
      final normalizedPurpose = switch (widget.purpose) {
        'salida' => 'entrega',
        'devolucion' => 'traslado',
        'envio_mantenimiento' => 'mantenimiento',
        'traslado' || 'mantenimiento' || 'compra' || 'entrega' => widget.purpose,
        _ => 'traslado',
      };
      await ref
          .read(trackingRepositoryProvider)
          .createDispatch(
            projectName: destination,
            driverName: widget.driverName,
            vehicle: vehicle,
            itemsSummary: widget.itemsSummary,
            cargoType: 'herramienta',
            purpose: normalizedPurpose,
            pickupLocation: pickup.isNotEmpty ? pickup : null,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Ruta de despacho creada. Comparte tu GPS en vivo.')),
      );
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _creating = false;
        _error = humanizeError(
          e,
          fallback: 'No pudimos crear la ruta en tiempo real. Revisa tu conexión e intenta de nuevo.',
        );
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20, 4, 20, 24 + bottomInset),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: SilkColors.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(LucideIcons.navigation, color: SilkColors.primary, size: 22),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Text(
                  '¿Crear ruta de despacho en tiempo real?',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: SilkColors.ink),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          const Text(
            'Así administración y bodega pueden ver tu recorrido en el mapa en vivo hasta la llegada.',
            style: TextStyle(fontSize: 13.5, color: SilkColors.muted, height: 1.35),
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: SilkColors.background,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: SilkColors.border),
            ),
            child: Row(
              children: [
                const Icon(LucideIcons.package, size: 16, color: SilkColors.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '${widget.purposeLabel} · ${widget.itemsSummary}',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: SilkColors.ink,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            key: const Key('dispatch-destination'),
            controller: _destination,
            enabled: !_creating,
            decoration: const InputDecoration(
              labelText: 'Destino',
              hintText: 'Ej: Obra Norte o Bodega Central',
              prefixIcon: Icon(LucideIcons.mapPin, size: 18),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('dispatch-pickup'),
            controller: _pickup,
            enabled: !_creating,
            decoration: const InputDecoration(
              labelText: 'Punto de salida / recogida',
              hintText: 'Ej: Bodega Central',
              prefixIcon: Icon(LucideIcons.warehouse, size: 18),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            key: const Key('dispatch-vehicle'),
            controller: _vehicle,
            enabled: !_creating,
            decoration: const InputDecoration(
              labelText: 'Vehículo',
              hintText: 'Camioneta / Moto de obra',
              prefixIcon: Icon(LucideIcons.truck, size: 18),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                const Icon(Icons.error_outline, size: 16, color: SilkColors.danger),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    _error!,
                    style: const TextStyle(
                      color: SilkColors.danger,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 18),
          FilledButton.icon(
            key: const Key('dispatch-create-btn'),
            style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(54)),
            onPressed: _creating ? null : _createDispatch,
            icon: _creating
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                  )
                : const Icon(LucideIcons.navigation, size: 18),
            label: Text(_creating ? 'Creando ruta…' : 'Crear ruta en tiempo real'),
          ),
          const SizedBox(height: 8),
          OutlinedButton(
            key: const Key('dispatch-skip-btn'),
            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
            onPressed: _creating ? null : () => Navigator.of(context).pop(false),
            child: const Text('Solo guardar movimiento'),
          ),
        ],
      ),
    );
  }
}

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../../../core/error/failure.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/silk_card.dart';
import '../../../assets/domain/entities/asset.dart';
import '../../../assets/domain/entities/asset_qr.dart';
import '../../../assets/presentation/controllers/asset_providers.dart';
import '../../data/admin_catalog_repository.dart';

class CreateAssetPage extends ConsumerStatefulWidget {
  const CreateAssetPage({super.key});

  @override
  ConsumerState<CreateAssetPage> createState() => _CreateAssetPageState();
}

class _CreateAssetPageState extends ConsumerState<CreateAssetPage> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _brandCtrl = TextEditingController();
  final _serialCtrl = TextEditingController();
  final _locationCtrl = TextEditingController();

  List<AssetCategoryOption> _categories = const [];
  AssetType? _selectedType;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_loadCategories());
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _brandCtrl.dispose();
    _serialCtrl.dispose();
    _locationCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadCategories() async {
    final categories = await ref.read(adminCatalogRepositoryProvider).listCategories();
    if (!mounted) return;
    setState(() {
      _categories = categories;
      _selectedType ??= categories.isNotEmpty ? categories.first.type : AssetType.herramienta;
    });
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final type = _selectedType;
    if (type == null) return;

    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final created = await ref
          .read(adminCatalogRepositoryProvider)
          .createAsset(
            type: type,
            name: _nameCtrl.text,
            brand: _brandCtrl.text,
            serial: _serialCtrl.text,
            location: _locationCtrl.text,
          );
      if (!mounted) return;
      ref.invalidate(inventoryProvider);
      _formKey.currentState?.reset();
      _nameCtrl.clear();
      _brandCtrl.clear();
      _serialCtrl.clear();
      _locationCtrl.clear();
      setState(() => _submitting = false);
      await _showCreatedQrSheet(created);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = humanizeError(e);
        _submitting = false;
      });
    }
  }

  Future<void> _showCreatedQrSheet(Asset created) async {
    final openDetail = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: SilkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _AssetQrSuccessSheet(asset: created),
    );
    if (openDetail == true && mounted) {
      await context.push('/assets/${created.id}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final categories = _categories.isNotEmpty
        ? _categories
        : [
            for (final t in AssetType.values)
              AssetCategoryOption(
                type: t,
                code: t.name,
                label: t.label,
                prefix: switch (t) {
                  AssetType.herramienta => 'HER',
                  AssetType.equipo => 'EQP',
                  AssetType.andamio => 'AND',
                  AssetType.componente => 'COM',
                },
              ),
          ];

    return Scaffold(
      appBar: AppBar(title: const Text('Nuevo activo')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          SilkCard(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: SilkColors.primary.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(LucideIcons.qrCode, color: SilkColors.primary, size: 22),
                ),
                const SizedBox(width: 12),
                const Expanded(
                  child: Text(
                    'El código único y la etiqueta QR se generan automáticamente al guardar.',
                    style: TextStyle(fontSize: 13, color: SilkColors.muted),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SilkCard(
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_error != null) ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: SilkColors.danger.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: SilkColors.danger.withValues(alpha: 0.3)),
                      ),
                      child: Text(
                        _error!,
                        style: const TextStyle(color: SilkColors.danger, fontSize: 13),
                      ),
                    ),
                    const SizedBox(height: 14),
                  ],
                  DropdownButtonFormField<AssetType>(
                    initialValue: _selectedType,
                    decoration: const InputDecoration(
                      labelText: 'Categoría / Tipo *',
                      prefixIcon: Icon(LucideIcons.wrench, size: 19),
                    ),
                    items: [
                      for (final c in categories)
                        DropdownMenuItem<AssetType>(
                          value: c.type,
                          child: Text('${c.label} (${c.prefix})'),
                        ),
                    ],
                    onChanged: (v) => setState(() => _selectedType = v),
                    validator: (v) => v == null ? 'Selecciona una categoría.' : null,
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _nameCtrl,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: const InputDecoration(
                      labelText: 'Nombre del activo *',
                      hintText: 'Ej. Taladro percutor 1/2"',
                    ),
                    validator: (value) {
                      final v = value?.trim() ?? '';
                      if (v.length < 3) return 'Escribe al menos 3 caracteres.';
                      if (v.length > 120) return 'Máximo 120 caracteres.';
                      return null;
                    },
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _brandCtrl,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(
                      labelText: 'Marca (opcional)',
                      hintText: 'Ej. DeWalt, Bosch, Layher',
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _serialCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Serial (opcional)',
                      hintText: 'Ej. SN-849201',
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _locationCtrl,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: const InputDecoration(
                      labelText: 'Ubicación inicial (opcional)',
                      hintText: 'Bodega',
                      prefixIcon: Icon(LucideIcons.mapPin, size: 19),
                    ),
                  ),
                  const SizedBox(height: 22),
                  FilledButton.icon(
                    onPressed: _submitting ? null : _submit,
                    icon: _submitting
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                          )
                        : const Icon(LucideIcons.check),
                    label: Text(_submitting ? 'Guardando…' : 'Registrar y generar QR'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AssetQrSuccessSheet extends StatelessWidget {
  const _AssetQrSuccessSheet({required this.asset});

  final Asset asset;

  @override
  Widget build(BuildContext context) {
    final payload = assetQrPayload(asset.code);
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 16, 24, 28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: SilkColors.border,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: SilkColors.success.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(999),
            ),
            child: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(LucideIcons.circleCheck, size: 16, color: SilkColors.success),
                SizedBox(width: 6),
                Text(
                  'Activo registrado',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: SilkColors.success,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            asset.name,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              color: SilkColors.ink,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${asset.type.label} · ${asset.location ?? 'Bodega'}',
            style: const TextStyle(fontSize: 13.5, color: SilkColors.muted),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: SilkColors.border, width: 1.5),
            ),
            child: Column(
              children: [
                QrImageView(
                  data: payload,
                  size: 190,
                  padding: EdgeInsets.zero,
                  eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: SilkColors.ink),
                  dataModuleStyle: const QrDataModuleStyle(
                    dataModuleShape: QrDataModuleShape.square,
                    color: SilkColors.ink,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  asset.code,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.2,
                    color: SilkColors.ink,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  payload,
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 11.5,
                    color: SilkColors.muted,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: () => Navigator.of(context).pop(true),
            icon: const Icon(LucideIcons.externalLink, size: 18),
            label: const Text('Abrir ficha del activo'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Registrar otro activo'),
          ),
        ],
      ),
    );
  }
}

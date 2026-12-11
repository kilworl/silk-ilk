import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/di/core_providers.dart';
import '../../../core/network/api_client.dart';

/// Empresas disponibles en el conmutador multi-tenant de Operaciones ILK.
class Phase1Tenant {
  const Phase1Tenant({required this.id, required this.name, required this.shortLabel});

  final String id;
  final String name;
  final String shortLabel;

  static const ilk = Phase1Tenant(id: 'ilk', name: 'ILK Ingeniería', shortLabel: 'ILK');
  static const cc = Phase1Tenant(id: 'cc', name: 'Empresa CC', shortLabel: 'CC');
  static const all = <Phase1Tenant>[ilk, cc];
}

/// Equipo alquilado o propio en control de horas y costo.
class Phase1Rental {
  const Phase1Rental({
    required this.id,
    required this.tenantId,
    required this.assetCode,
    required this.assetName,
    required this.ownershipType,
    required this.providerName,
    required this.projectName,
    required this.status,
    required this.hourlyRate,
    required this.minHours,
    required this.startedAt,
    this.maxHours,
    this.elapsedHours,
    this.billableHours,
    this.estimatedCost,
    this.alertLevel,
    this.returnedAt,
    this.notes,
  });

  factory Phase1Rental.fromJson(Map<String, dynamic> json) {
    final returnedAt = _asDateTime(json['returnedAt'] ?? json['returned_at']);
    final rawStatus = _asString(json['status']);
    final resolvedStatus = rawStatus.isNotEmpty ? rawStatus : (returnedAt != null ? 'devuelto' : 'activo');

    return Phase1Rental(
      id: _asString(json['id']),
      tenantId: _asString(json['tenantId'] ?? json['tenant_id'], fallback: Phase1Tenant.ilk.id),
      assetCode: _asString(
        json['assetCode'] ?? json['asset_code'] ?? json['code'] ?? json['assetId'] ?? json['asset_id'],
        fallback: 'EQ-000',
      ),
      assetName: _asString(
        json['assetName'] ?? json['asset_name'] ?? json['equipmentName'] ?? json['name'],
        fallback: 'Equipo en obra',
      ),
      ownershipType: _asString(json['ownershipType'] ?? json['ownership_type'], fallback: 'alquilado'),
      providerName: _asString(
        json['providerName'] ?? json['provider_name'] ?? json['provider'],
        fallback: 'Proveedor externo',
      ),
      projectName: _asString(
        json['projectName'] ?? json['project_name'] ?? json['project'],
        fallback: 'Frente Mamonal',
      ),
      status: resolvedStatus,
      hourlyRate: _asDouble(json['hourlyRate'] ?? json['hourly_rate']) ?? 0,
      minHours: _asDouble(json['minHours'] ?? json['min_hours']) ?? 0,
      maxHours: _asDouble(json['maxHours'] ?? json['max_hours']),
      elapsedHours: _asDouble(json['elapsedHours'] ?? json['elapsed_hours']),
      billableHours: _asDouble(json['billableHours'] ?? json['billable_hours']),
      estimatedCost: _asDouble(json['estimatedCost'] ?? json['estimated_cost'] ?? json['totalCost']),
      alertLevel: _asNullableString(json['alertLevel'] ?? json['alert_level']),
      startedAt: _asDateTime(json['startedAt'] ?? json['started_at']) ?? DateTime.now(),
      returnedAt: returnedAt,
      notes: _asNullableString(json['notes']),
    );
  }

  final String id;
  final String tenantId;
  final String assetCode;
  final String assetName;
  final String ownershipType;
  final String providerName;
  final String projectName;
  final String status;
  final double hourlyRate;
  final double minHours;
  final double? maxHours;
  final double? elapsedHours;
  final double? billableHours;
  final double? estimatedCost;
  final String? alertLevel;
  final DateTime startedAt;
  final DateTime? returnedAt;
  final String? notes;

  bool get isReturned => status == 'devuelto' || returnedAt != null;
  bool get isStandby => status == 'standby';

  double get effectiveElapsedHours {
    if (elapsedHours != null) return elapsedHours!;
    final end = returnedAt ?? DateTime.now();
    final diff = end.difference(startedAt).inMinutes / 60.0;
    return diff < 0 ? 0 : diff;
  }

  double get effectiveBillableHours {
    if (ownershipType == 'propio') return 0;
    if (billableHours != null) return billableHours!;
    final elapsed = effectiveElapsedHours;
    if (elapsed <= 0) return 0;
    return elapsed > minHours ? elapsed : minHours;
  }

  double get effectiveCost {
    if (estimatedCost != null) return estimatedCost!;
    if (ownershipType == 'propio') return 0;
    return effectiveBillableHours * hourlyRate;
  }

  String get effectiveAlertLevel {
    if (alertLevel != null && alertLevel!.isNotEmpty) return alertLevel!;
    if (ownershipType == 'propio') return 'ok';
    final elapsed = effectiveElapsedHours;
    final max = maxHours;
    if (max != null && max > 0) {
      if (elapsed > max) return 'critical';
      if (!isReturned && elapsed >= max * 0.8) return 'warning';
      return 'ok';
    }
    if (!isReturned && minHours > 0 && elapsed > minHours) return 'warning';
    return 'ok';
  }
}

/// Ítem dentro del checklist de recepción de una orden de compra.
class Phase1PurchaseItem {
  const Phase1PurchaseItem({
    required this.id,
    required this.description,
    required this.unit,
    required this.orderedQty,
    required this.receivedQty,
    required this.status,
    this.sku,
    this.notes,
  });

  factory Phase1PurchaseItem.fromJson(Map<String, dynamic> json) {
    return Phase1PurchaseItem(
      id: _asString(json['id']),
      sku: _asNullableString(json['sku']),
      description: _asString(json['description'] ?? json['name'], fallback: 'Ítem de compra'),
      unit: _asString(json['unit'], fallback: 'und'),
      orderedQty: _asDouble(json['orderedQty'] ?? json['ordered_qty'] ?? json['quantity']) ?? 1,
      receivedQty: _asDouble(json['receivedQty'] ?? json['received_qty']) ?? 0,
      status: _asString(json['status'], fallback: 'pendiente'),
      notes: _asNullableString(json['notes']),
    );
  }

  final String id;
  final String? sku;
  final String description;
  final String unit;
  final double orderedQty;
  final double receivedQty;
  final String status;
  final String? notes;

  Phase1PurchaseItem copyWith({double? receivedQty, String? status, String? notes}) {
    return Phase1PurchaseItem(
      id: id,
      sku: sku,
      description: description,
      unit: unit,
      orderedQty: orderedQty,
      receivedQty: receivedQty ?? this.receivedQty,
      status: status ?? this.status,
      notes: notes ?? this.notes,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    if (sku != null) 'sku': sku,
    'description': description,
    'unit': unit,
    'orderedQty': orderedQty,
    'receivedQty': receivedQty,
    'status': status,
    if (notes != null && notes!.isNotEmpty) 'notes': notes,
  };
}

/// Orden de compra con checklist de recepción y firma digital.
class Phase1PurchaseOrder {
  const Phase1PurchaseOrder({
    required this.id,
    required this.tenantId,
    required this.orderNumber,
    required this.projectName,
    required this.supplierName,
    required this.deliveryMode,
    required this.status,
    required this.items,
    required this.createdAt,
    this.receiverName,
    this.signatureDataUrl,
    this.receivedAt,
    this.notes,
  });

  factory Phase1PurchaseOrder.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'];
    final items = rawItems is List<dynamic>
        ? rawItems.whereType<Map<String, dynamic>>().map(Phase1PurchaseItem.fromJson).toList()
        : const <Phase1PurchaseItem>[];

    return Phase1PurchaseOrder(
      id: _asString(json['id']),
      tenantId: _asString(json['tenantId'] ?? json['tenant_id'], fallback: Phase1Tenant.ilk.id),
      orderNumber: _asString(json['orderNumber'] ?? json['order_number'] ?? json['code'], fallback: 'OC-000'),
      projectName: _asString(
        json['projectName'] ?? json['project_name'] ?? json['project'],
        fallback: 'Proyecto ILK',
      ),
      supplierName: _asString(
        json['supplierName'] ?? json['supplier_name'] ?? json['supplier'],
        fallback: 'Proveedor',
      ),
      deliveryMode: _asString(json['deliveryMode'] ?? json['delivery_mode'], fallback: 'directo_frente'),
      status: _asString(json['status'], fallback: 'abierta'),
      receiverName: _asNullableString(json['receiverName'] ?? json['receiver_name']),
      signatureDataUrl: _asNullableString(json['signatureDataUrl'] ?? json['signature_data_url']),
      items: items,
      receivedAt: _asDateTime(json['receivedAt'] ?? json['received_at']),
      createdAt: _asDateTime(json['createdAt'] ?? json['created_at']) ?? DateTime.now(),
      notes: _asNullableString(json['notes']),
    );
  }

  final String id;
  final String tenantId;
  final String orderNumber;
  final String projectName;
  final String supplierName;
  final String deliveryMode;
  final String status;
  final String? receiverName;
  final String? signatureDataUrl;
  final List<Phase1PurchaseItem> items;
  final DateTime? receivedAt;
  final DateTime createdAt;
  final String? notes;

  bool get isClosed => status == 'cerrada' || status == 'recibida_completa';
  bool get hasSignature => signatureDataUrl != null && signatureDataUrl!.trim().isNotEmpty;
  int get completedItemsCount => items.where((item) => item.status == 'completo').length;
}

/// Lote de material de obra con control de sobrantes y vencimiento FEFO.
class Phase1MaterialBatch {
  const Phase1MaterialBatch({
    required this.id,
    required this.tenantId,
    required this.materialCode,
    required this.materialName,
    required this.quantity,
    required this.remainingQuantity,
    required this.unit,
    required this.projectName,
    this.lotNumber,
    this.containerCode,
    this.expiresAt,
    this.expirationStatus,
    this.observations,
  });

  factory Phase1MaterialBatch.fromJson(Map<String, dynamic> json) {
    final quantity = _asDouble(json['quantity']) ?? 0;
    final remaining = _asDouble(json['remainingQuantity'] ?? json['remaining_quantity']) ?? quantity;

    return Phase1MaterialBatch(
      id: _asString(json['id']),
      tenantId: _asString(json['tenantId'] ?? json['tenant_id'], fallback: Phase1Tenant.ilk.id),
      materialCode: _asString(json['materialCode'] ?? json['material_code'] ?? json['code'], fallback: 'MAT'),
      materialName: _asString(
        json['materialName'] ?? json['material_name'] ?? json['name'],
        fallback: 'Material de obra',
      ),
      lotNumber: _asNullableString(json['lotNumber'] ?? json['lot_number']),
      quantity: quantity,
      remainingQuantity: remaining,
      unit: _asString(json['unit'], fallback: 'und'),
      containerCode: _asNullableString(json['containerCode'] ?? json['container_code']),
      projectName: _asString(
        json['projectName'] ?? json['project_name'] ?? json['project'],
        fallback: 'Bodega Mamonal',
      ),
      expiresAt: _asDateTime(json['expiresAt'] ?? json['expires_at']),
      expirationStatus: _asNullableString(json['expirationStatus'] ?? json['expiration_status']),
      observations: _asNullableString(json['observations'] ?? json['notes']),
    );
  }

  final String id;
  final String tenantId;
  final String materialCode;
  final String materialName;
  final String? lotNumber;
  final double quantity;
  final double remainingQuantity;
  final String unit;
  final String? containerCode;
  final String projectName;
  final DateTime? expiresAt;
  final String? expirationStatus;
  final String? observations;

  String get effectiveExpirationStatus {
    if (expirationStatus != null && expirationStatus!.isNotEmpty) return expirationStatus!;
    final exp = expiresAt;
    if (exp == null) return 'vigente';
    final diff = exp.difference(DateTime.now());
    if (diff.isNegative || diff.inSeconds == 0) return 'vencido';
    if (diff.inDays <= 30) return 'por_vencer';
    return 'vigente';
  }

  double get remainingRatio => quantity <= 0 ? 0 : (remainingQuantity / quantity).clamp(0.0, 1.0);
}

/// Documento, acta o proyección de avance de un proyecto.
class Phase1ProjectDoc {
  const Phase1ProjectDoc({
    required this.id,
    required this.tenantId,
    required this.projectName,
    required this.category,
    required this.title,
    required this.contentType,
    required this.byteSize,
    required this.uploadedAt,
    this.projectId,
    this.fileKey,
    this.fileUrl,
    this.progressPercent,
    this.estimatedDaysRemaining,
    this.status,
    this.uploadedBy,
    this.expiresAt,
    this.notes,
  });

  factory Phase1ProjectDoc.fromJson(Map<String, dynamic> json) {
    return Phase1ProjectDoc(
      id: _asString(json['id']),
      tenantId: _asString(json['tenantId'] ?? json['tenant_id'], fallback: Phase1Tenant.ilk.id),
      projectId: _asNullableString(json['projectId'] ?? json['project_id']),
      projectName: _asString(
        json['projectName'] ?? json['project_name'] ?? json['project'],
        fallback: 'Proyecto ILK',
      ),
      category: _asString(json['category'], fallback: 'acta'),
      title: _asString(json['title'] ?? json['name'], fallback: 'Documento de proyecto'),
      fileKey: _asNullableString(json['fileKey'] ?? json['file_key']),
      fileUrl: _asNullableString(json['fileUrl'] ?? json['file_url'] ?? json['url']),
      contentType: _asString(json['contentType'] ?? json['content_type'], fallback: 'application/pdf'),
      byteSize: _asInt(json['byteSize'] ?? json['byte_size']) ?? 0,
      progressPercent: _asDouble(json['progressPercent'] ?? json['progress_percent'] ?? json['progress']),
      estimatedDaysRemaining: _asInt(
        json['estimatedDaysRemaining'] ?? json['estimated_days_remaining'] ?? json['daysRemaining'],
      ),
      status: _asNullableString(json['status']),
      uploadedBy: _asNullableString(json['uploadedBy'] ?? json['uploaded_by'] ?? json['author']),
      uploadedAt:
          _asDateTime(json['uploadedAt'] ?? json['uploaded_at'] ?? json['createdAt'] ?? json['created_at']) ??
          DateTime.now(),
      expiresAt: _asDateTime(json['expiresAt'] ?? json['expires_at']),
      notes: _asNullableString(json['notes'] ?? json['summary']),
    );
  }

  final String id;
  final String tenantId;
  final String? projectId;
  final String projectName;
  final String category;
  final String title;
  final String? fileKey;
  final String? fileUrl;
  final String contentType;
  final int byteSize;
  final double? progressPercent;
  final int? estimatedDaysRemaining;
  final String? status;
  final String? uploadedBy;
  final DateTime uploadedAt;
  final DateTime? expiresAt;
  final String? notes;
}

class Phase1Repository {
  const Phase1Repository(this._api);

  final ApiClient _api;

  Future<List<Phase1Rental>> listRentals({required String tenantId}) async {
    final json = await _api.get('/phase1/rentals', query: {'tenantId': tenantId});
    final raw = json['items'] ?? json['rentals'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const [];
    return raw.whereType<Map<String, dynamic>>().map(Phase1Rental.fromJson).toList();
  }

  Future<Phase1Rental> updateRental(
    String id, {
    required String tenantId,
    String? status,
    DateTime? returnedAt,
    String? notes,
  }) async {
    final body = <String, dynamic>{
      'tenantId': tenantId,
      if (status != null) 'status': status,
      if (returnedAt != null) 'returnedAt': returnedAt.toIso8601String(),
      if (notes != null) 'notes': notes,
    };
    final json = await _api.patch('/phase1/rentals/${Uri.encodeComponent(id)}', body);
    final payload = json['rental'] ?? json['item'] ?? json['data'] ?? json;
    return Phase1Rental.fromJson(payload as Map<String, dynamic>);
  }

  Future<List<Phase1PurchaseOrder>> listPurchases({required String tenantId}) async {
    final json = await _api.get('/phase1/purchases', query: {'tenantId': tenantId});
    final raw = json['items'] ?? json['purchases'] ?? json['orders'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const [];
    return raw.whereType<Map<String, dynamic>>().map(Phase1PurchaseOrder.fromJson).toList();
  }

  Future<Phase1PurchaseOrder> updatePurchase(
    String id, {
    required String tenantId,
    String? status,
    String? receiverName,
    String? signatureDataUrl,
    List<Phase1PurchaseItem>? items,
    DateTime? receivedAt,
  }) async {
    final body = <String, dynamic>{
      'tenantId': tenantId,
      if (status != null) 'status': status,
      if (receiverName != null) 'receiverName': receiverName.trim(),
      if (signatureDataUrl != null) 'signatureDataUrl': signatureDataUrl,
      if (items != null) 'items': items.map((e) => e.toJson()).toList(),
      if (receivedAt != null) 'receivedAt': receivedAt.toIso8601String(),
    };
    final json = await _api.patch('/phase1/purchases/${Uri.encodeComponent(id)}', body);
    final payload = json['purchase'] ?? json['order'] ?? json['item'] ?? json['data'] ?? json;
    return Phase1PurchaseOrder.fromJson(payload as Map<String, dynamic>);
  }

  Future<List<Phase1MaterialBatch>> listMaterials({required String tenantId}) async {
    final json = await _api.get('/phase1/materials', query: {'tenantId': tenantId});
    final raw = json['items'] ?? json['materials'] ?? json['batches'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const [];
    return raw.whereType<Map<String, dynamic>>().map(Phase1MaterialBatch.fromJson).toList();
  }

  Future<Phase1MaterialBatch> updateMaterial(
    String id, {
    required String tenantId,
    required double remainingQuantity,
    String? containerCode,
    String? observations,
  }) async {
    final body = <String, dynamic>{
      'tenantId': tenantId,
      'remainingQuantity': remainingQuantity,
      if (containerCode != null && containerCode.trim().isNotEmpty) 'containerCode': containerCode.trim(),
      if (observations != null) 'observations': observations.trim(),
    };
    final json = await _api.patch('/phase1/materials/${Uri.encodeComponent(id)}', body);
    final payload = json['material'] ?? json['batch'] ?? json['item'] ?? json['data'] ?? json;
    return Phase1MaterialBatch.fromJson(payload as Map<String, dynamic>);
  }

  Future<List<Phase1ProjectDoc>> listDocuments({required String tenantId}) async {
    final json = await _api.get('/phase1/documents', query: {'tenantId': tenantId});
    final raw = json['items'] ?? json['documents'] ?? json['docs'] ?? json['data'] ?? const <dynamic>[];
    if (raw is! List<dynamic>) return const [];
    return raw.whereType<Map<String, dynamic>>().map(Phase1ProjectDoc.fromJson).toList();
  }
}

final phase1RepositoryProvider = Provider<Phase1Repository>(
  (ref) => Phase1Repository(ref.watch(apiClientProvider)),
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

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.round();
  if (value is String) return int.tryParse(value);
  return null;
}

double? _asDouble(Object? value) {
  if (value is double) return value;
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is DateTime) return value;
  if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
  return null;
}

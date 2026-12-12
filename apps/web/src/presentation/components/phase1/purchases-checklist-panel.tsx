'use client';

import {
  Camera,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PackageCheck,
  PlusCircle,
  Save,
  Trash2,
  TriangleAlert,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { Role } from '@/domain/catalog';
import { Card } from '../ui/card';
import { SignaturePad } from './signature-pad';
import type { ChecklistItemStatus, DirectPurchaseOrder, TenantId, WorkFront } from './types';

export interface CreatePurchaseOrderInput {
  tenantId: TenantId;
  poNumber: string;
  remisionNumber: string;
  supplier: string;
  frontId: string;
  frontName: string;
  receiverName: string;
  itemSku: string;
  itemDescription: string;
  itemUnit: string;
  itemQty: number;
}

export interface SavePurchaseOrderInput {
  orderId: string;
  items: DirectPurchaseOrder['items'];
  status?: 'abierta' | 'recibida' | 'cerrada';
  signature?: { dataUrl: string; signedAt: string; hash: string } | null;
}

interface PurchasesChecklistPanelProps {
  tenantId: TenantId;
  userRole: Role;
  /** Permiso de escritura del módulo; si falta se decide por rol. */
  canWrite?: boolean;
  fronts: WorkFront[];
  orders: DirectPurchaseOrder[];
  apiState?: 'loading' | 'live' | 'offline';
  onUpdateItem: (
    orderId: string,
    itemId: string,
    patch: { status?: ChecklistItemStatus; receivedQty?: number; notes?: string },
  ) => void;
  onCreateOrder?: (input: CreatePurchaseOrderInput) => Promise<void> | void;
  onSaveOrder?: (input: SavePurchaseOrderInput) => Promise<void> | void;
}

interface PhotoAttachment {
  id: string;
  name: string;
  dataUrl: string;
}

const STATUS_OPTIONS: { value: ChecklistItemStatus; label: string; style: string }[] = [
  {
    value: 'completo',
    label: 'Completo',
    style: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  },
  {
    value: 'parcial',
    label: 'Parcial',
    style: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  {
    value: 'faltante',
    label: 'Faltante',
    style: 'bg-rose-50 text-rose-700 border-rose-300',
  },
  {
    value: 'danado',
    label: 'Dañado',
    style: 'bg-orange-50 text-orange-700 border-orange-300',
  },
];

export function PurchasesChecklistPanel({
  tenantId,
  userRole,
  canWrite: canWriteProp,
  fronts,
  orders,
  apiState = 'live',
  onUpdateItem,
  onCreateOrder,
  onSaveOrder,
}: PurchasesChecklistPanelProps) {
  const canWrite = canWriteProp ?? userRole !== 'cliente';

  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [photosByOrder, setPhotosByOrder] = useState<Record<string, PhotoAttachment[]>>({});
  const [signaturesByOrder, setSignaturesByOrder] = useState<
    Record<string, { dataUrl: string; signedAt: string; hash: string }>
  >({});
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  // Create order form state
  const [poNumber, setPoNumber] = useState('');
  const [remisionNumber, setRemisionNumber] = useState('');
  const [supplier, setSupplier] = useState('');
  const [frontId, setFrontId] = useState(fronts[0]?.id ?? 'f-yara');
  const [itemSku, setItemSku] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemUnit, setItemUnit] = useState('und');
  const [itemQty, setItemQty] = useState('10');

  const effectiveFrontId = fronts.some((f) => f.id === frontId)
    ? frontId
    : (fronts[0]?.id ?? frontId);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0];

  const handleCreateOrderSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite || !onCreateOrder) return;
    if (!supplier.trim() || !itemDescription.trim()) {
      toast.error('Completa proveedor y descripción del ítem.');
      return;
    }

    const front = fronts.find((f) => f.id === effectiveFrontId) ?? fronts[0];
    setCreatingOrder(true);
    try {
      await onCreateOrder({
        tenantId,
        poNumber:
          poNumber.trim() ||
          `OC-${tenantId.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
        remisionNumber: remisionNumber.trim() || `REM-${Math.floor(10000 + Math.random() * 90000)}`,
        supplier: supplier.trim(),
        frontId: front?.id ?? effectiveFrontId,
        frontName: front?.name ?? 'Frente Mamonal',
        receiverName: front?.supervisor ?? 'Supervisor de frente',
        itemSku: itemSku.trim() || `SKU-${Math.floor(100 + Math.random() * 900)}`,
        itemDescription: itemDescription.trim(),
        itemUnit: itemUnit.trim() || 'und',
        itemQty: Math.max(1, Number(itemQty) || 1),
      });
      setPoNumber('');
      setRemisionNumber('');
      setSupplier('');
      setItemSku('');
      setItemDescription('');
      setShowCreateForm(false);
    } finally {
      setCreatingOrder(false);
    }
  };

  if (!activeOrder) {
    return (
      <Card
        title="Compras Directas a Frente"
        action={
          canWrite && onCreateOrder ? (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden />
              Nueva OC directa
            </button>
          ) : null
        }
      >
        {showCreateForm && canWrite && onCreateOrder && (
          <form
            onSubmit={handleCreateOrderSubmit}
            className="mb-4 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="No. OC (opcional)"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Proveedor *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="Descripción primer ítem *"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={creatingOrder}
                className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                {creatingOrder ? 'Guardando...' : 'Crear orden'}
              </button>
            </div>
          </form>
        )}
        <p className="py-8 text-center text-sm text-slate-500">
          Aún no hay compras. Crea la primera.
        </p>
      </Card>
    );
  }

  const orderPhotos = photosByOrder[activeOrder.id] ?? [];
  const persistedSignature =
    activeOrder.signatureDataUrl && activeOrder.signatureHash
      ? {
          dataUrl: activeOrder.signatureDataUrl,
          hash: activeOrder.signatureHash,
          signedAt: activeOrder.signedAt ?? 'Registrada en servidor',
        }
      : null;
  const orderSignature = signaturesByOrder[activeOrder.id] ?? persistedSignature;
  const isClosed = activeOrder.status === 'cerrada' || Boolean(orderSignature);

  const completedCount = activeOrder.items.filter((i) => i.status !== 'pendiente').length;
  const incidentCount = activeOrder.items.filter(
    (i) => i.status === 'parcial' || i.status === 'faltante' || i.status === 'danado',
  ).length;

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!canWrite) return;
    const files = event.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const dataUrl = reader.result;
        setPhotosByOrder((prev) => ({
          ...prev,
          [activeOrder.id]: [
            ...(prev[activeOrder.id] ?? []),
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              name: file.name,
              dataUrl,
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });

    toast.success(`${files.length} foto(s) adjuntada(s) a ${activeOrder.poNumber}`);
    event.target.value = '';
  };

  const removePhoto = (photoId: string) => {
    if (!canWrite) return;
    setPhotosByOrder((prev) => ({
      ...prev,
      [activeOrder.id]: (prev[activeOrder.id] ?? []).filter((p) => p.id !== photoId),
    }));
  };

  const handleSaveChecklistOnly = async () => {
    if (!canWrite || !onSaveOrder) return;
    setSavingChecklist(true);
    try {
      await onSaveOrder({
        orderId: activeOrder.id,
        items: activeOrder.items,
        status: activeOrder.status ?? 'abierta',
        signature: orderSignature,
      });
    } finally {
      setSavingChecklist(false);
    }
  };

  return (
    <div className="space-y-4">
      {showCreateForm && canWrite && onCreateOrder && (
        <form
          onSubmit={handleCreateOrderSubmit}
          className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Nueva Orden de Compra directa a frente
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Número OC (opcional)
              </label>
              <input
                type="text"
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="OC-2026-0910"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                No. Remisión
              </label>
              <input
                type="text"
                value={remisionNumber}
                onChange={(e) => setRemisionNumber(e.target.value)}
                placeholder="REM-50412"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Proveedor *
              </label>
              <input
                type="text"
                required
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Ferretería Industrial del Caribe"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Frente destino
              </label>
              <select
                value={effectiveFrontId}
                onChange={(e) => setFrontId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                {fronts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                SKU ítem
              </label>
              <input
                type="text"
                value={itemSku}
                onChange={(e) => setItemSku(e.target.value)}
                placeholder="ELE-7018-18"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Descripción del ítem *
              </label>
              <input
                type="text"
                required
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="Electrodo E7018 1/8 West Arco (Lata 20 kg)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Cantidad
                </label>
                <input
                  type="number"
                  min={1}
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Unidad
                </label>
                <input
                  type="text"
                  value={itemUnit}
                  onChange={(e) => setItemUnit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creatingOrder}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {creatingOrder && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
              Crear orden
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left column: PO selector */}
        <div className="space-y-3 xl:col-span-4">
          <Card
            title="Órdenes Compras → Frente"
            bodyClassName="p-3"
            action={
              canWrite && onCreateOrder ? (
                <button
                  type="button"
                  onClick={() => setShowCreateForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500"
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden />
                  Nueva OC
                </button>
              ) : null
            }
          >
            <div className="space-y-2">
              {orders.map((order) => {
                const selected = order.id === activeOrder.id;
                const signed =
                  order.status === 'cerrada' ||
                  Boolean(signaturesByOrder[order.id]) ||
                  Boolean(order.signatureHash);
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => setSelectedOrderId(order.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-blue-300 bg-blue-50/70 ring-1 ring-blue-500/20'
                        : 'border-slate-100 bg-slate-50/60 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">
                        {order.poNumber}
                      </span>
                      {signed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" aria-hidden />
                          Firmada / Cerrada
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                          En recepción
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{order.frontName}</p>
                    <p className="truncate text-xs text-slate-500">{order.supplier}</p>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Remisión {order.remisionNumber} · {order.items.length} ítems
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Photo evidence card */}
          <Card
            title="Evidencia fotográfica en sitio"
            action={
              canWrite ? (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100">
                  <Camera className="h-3.5 w-3.5" aria-hidden />
                  Subir foto
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
              ) : null
            }
          >
            {orderPhotos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
                <Camera className="mx-auto h-6 w-6 text-slate-400" aria-hidden />
                <p className="mt-2 text-xs text-slate-500">
                  Adjunte fotos de la remisión física, sellos o novedades de daño.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {orderPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    <div
                      role="img"
                      aria-label={photo.name}
                      className="h-24 w-full bg-cover bg-center"
                      style={{ backgroundImage: `url(${photo.dataUrl})` }}
                    />
                    <div className="flex items-center justify-between gap-1 bg-white px-2 py-1">
                      <span className="truncate text-[10.5px] font-medium text-slate-600">
                        {photo.name}
                      </span>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => removePhoto(photo.id)}
                          className="text-slate-400 hover:text-rose-600"
                          aria-label={`Eliminar ${photo.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right column: Checklist + Electronic Signature */}
        <div className="space-y-5 xl:col-span-8">
          <Card
            title={
              <span className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-blue-600" aria-hidden />
                Checklist ítem por ítem · {activeOrder.poNumber}
              </span>
            }
            action={
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {apiState === 'offline' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <WifiOff className="h-3 w-3" aria-hidden />
                    Local
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                  <PackageCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                  {completedCount}/{activeOrder.items.length} verificados
                </span>
                {incidentCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                    <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                    {incidentCount} novedad{incidentCount > 1 ? 'es' : ''}
                  </span>
                )}
                {canWrite && onSaveOrder && (
                  <button
                    type="button"
                    disabled={savingChecklist}
                    onClick={() => void handleSaveChecklistOnly()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-60"
                  >
                    {savingChecklist ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    ) : (
                      <Save className="h-3.5 w-3.5" aria-hidden />
                    )}
                    Guardar checklist
                  </button>
                )}
              </div>
            }
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <span>
                <strong>Proveedor:</strong> {activeOrder.supplier}
              </span>
              <span>
                <strong>Remisión:</strong> {activeOrder.remisionNumber}
              </span>
              <span>
                <strong>Estado:</strong> {isClosed ? 'Cerrada y firmada' : activeOrder.etaLabel}
              </span>
            </div>

            <div className="space-y-3">
              {activeOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {item.sku}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          Pedido: {item.orderedQty} {item.unit}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">{item.description}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs text-slate-500" htmlFor={`qty-${item.id}`}>
                        Recibido:
                      </label>
                      <input
                        id={`qty-${item.id}`}
                        type="number"
                        min={0}
                        max={item.orderedQty * 2}
                        disabled={!canWrite}
                        value={item.receivedQty}
                        onChange={(e) => {
                          const qty = Math.max(0, Number(e.target.value) || 0);
                          onUpdateItem(activeOrder.id, item.id, { receivedQty: qty });
                        }}
                        className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
                      />
                      <span className="text-xs text-slate-400">{item.unit}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = item.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={!canWrite}
                            onClick={() =>
                              onUpdateItem(activeOrder.id, item.id, { status: opt.value })
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-70 ${
                              active
                                ? `${opt.style} ring-2 ring-offset-1 ring-slate-900/10`
                                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      disabled={!canWrite}
                      value={item.notes}
                      onChange={(e) =>
                        onUpdateItem(activeOrder.id, item.id, { notes: e.target.value })
                      }
                      placeholder="Observación (ej. faltante o daño)..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none disabled:bg-slate-100 sm:w-64"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5">
              {canWrite ? (
                <SignaturePad
                  key={activeOrder.id}
                  signerName={activeOrder.receiverName}
                  confirmedSignature={orderSignature}
                  onConfirm={(payload) => {
                    setSignaturesByOrder((prev) => ({
                      ...prev,
                      [activeOrder.id]: payload,
                    }));
                    if (onSaveOrder) {
                      void onSaveOrder({
                        orderId: activeOrder.id,
                        items: activeOrder.items,
                        status: 'cerrada',
                        signature: payload,
                      });
                    } else {
                      toast.success(
                        `Recepción ${activeOrder.poNumber} sellada con firma electrónica (${payload.hash})`,
                      );
                    }
                  }}
                />
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  Modo solo lectura ({userRole}): la firma electrónica y el cierre de órdenes están
                  habilitados para roles operativos.
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

'use client';

import {
  Camera,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import { SignaturePad } from './signature-pad';
import type { ChecklistItemStatus, DirectPurchaseOrder } from './types';

interface PurchasesChecklistPanelProps {
  orders: DirectPurchaseOrder[];
  onUpdateItem: (
    orderId: string,
    itemId: string,
    patch: { status?: ChecklistItemStatus; receivedQty?: number; notes?: string },
  ) => void;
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

export function PurchasesChecklistPanel({ orders, onUpdateItem }: PurchasesChecklistPanelProps) {
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [photosByOrder, setPhotosByOrder] = useState<Record<string, PhotoAttachment[]>>({});
  const [signaturesByOrder, setSignaturesByOrder] = useState<
    Record<string, { dataUrl: string; signedAt: string; hash: string }>
  >({});

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0];

  if (!activeOrder) {
    return (
      <Card title="Compras Directas a Frente">
        <p className="py-8 text-center text-sm text-slate-500">
          No hay órdenes de compra directas asignadas a este frente.
        </p>
      </Card>
    );
  }

  const orderPhotos = photosByOrder[activeOrder.id] ?? [];
  const orderSignature = signaturesByOrder[activeOrder.id] ?? null;

  const completedCount = activeOrder.items.filter((i) => i.status !== 'pendiente').length;
  const incidentCount = activeOrder.items.filter(
    (i) => i.status === 'parcial' || i.status === 'faltante' || i.status === 'danado',
  ).length;

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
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
    setPhotosByOrder((prev) => ({
      ...prev,
      [activeOrder.id]: (prev[activeOrder.id] ?? []).filter((p) => p.id !== photoId),
    }));
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left column: PO selector */}
      <div className="space-y-3 xl:col-span-4">
        <Card title="Órdenes Compras → Frente" bodyClassName="p-3">
          <div className="space-y-2">
            {orders.map((order) => {
              const selected = order.id === activeOrder.id;
              const signed = Boolean(signaturesByOrder[order.id]);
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
                        Firmada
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
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label={`Eliminar ${photo.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
            <div className="flex items-center gap-2 text-xs">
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
              <strong>Estado:</strong> {activeOrder.etaLabel}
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
                      value={item.receivedQty}
                      onChange={(e) => {
                        const qty = Math.max(0, Number(e.target.value) || 0);
                        onUpdateItem(activeOrder.id, item.id, { receivedQty: qty });
                      }}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-center text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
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
                          onClick={() =>
                            onUpdateItem(activeOrder.id, item.id, { status: opt.value })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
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
                    value={item.notes}
                    onChange={(e) =>
                      onUpdateItem(activeOrder.id, item.id, { notes: e.target.value })
                    }
                    placeholder="Observación (ej. faltante o daño)..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none sm:w-64"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5">
            <SignaturePad
              key={activeOrder.id}
              signerName={activeOrder.receiverName}
              confirmedSignature={orderSignature}
              onConfirm={(payload) => {
                setSignaturesByOrder((prev) => ({
                  ...prev,
                  [activeOrder.id]: payload,
                }));
                toast.success(
                  `Recepción ${activeOrder.poNumber} sellada con firma electrónica (${payload.hash})`,
                );
              }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

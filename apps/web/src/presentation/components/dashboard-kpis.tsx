'use client';

import useEmblaCarousel from 'embla-carousel-react';
import { Activity, Boxes, CircleCheck, HardHat } from 'lucide-react';
import { useEffect, useState } from 'react';
import { KpiCard } from './ui/kpi-card';

export interface DashboardKpiData {
  totalAssets: number;
  movementsToday: number;
  inField: number;
  available: number;
}

export function DashboardKpis({ data }: { data: DashboardKpiData }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'start', dragFree: false });
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const items = [
    {
      label: 'Total activos',
      value: data.totalAssets,
      icon: Boxes,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Movimientos hoy',
      value: data.movementsToday,
      icon: Activity,
      accent: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'En obra',
      value: data.inField,
      hint: 'En uso o prestados',
      icon: HardHat,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Disponibles',
      value: data.available,
      hint: 'Listos en bodega',
      icon: CircleCheck,
      accent: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <>
      {/* Carrusel táctil Embla en celular */}
      <div className="sm:hidden">
        <div className="-mx-4 overflow-hidden px-4" ref={emblaRef}>
          <div className="flex gap-3">
            {items.map((item, i) => (
              <div key={item.label} className="min-w-0 flex-[0_0_84%]">
                <KpiCard {...item} index={i} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {items.map((item, i) => (
            <button
              key={item.label}
              type="button"
              onClick={() => emblaApi?.scrollTo(i)}
              className={`h-1.5 rounded-full transition-all ${
                selected === i ? 'w-5 bg-blue-600' : 'w-1.5 bg-slate-300'
              }`}
              aria-label={`Ir a ${item.label}`}
            />
          ))}
        </div>
      </div>

      {/* Grid en tablet y escritorio */}
      <div className="hidden grid-cols-2 gap-4 sm:grid xl:grid-cols-4">
        {items.map((item, i) => (
          <KpiCard key={item.label} {...item} index={i} />
        ))}
      </div>
    </>
  );
}

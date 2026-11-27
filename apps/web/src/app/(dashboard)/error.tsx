'use client';

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
      <p className="font-semibold">No se pudo cargar la información.</p>
      <p className="mt-1">{error.message}</p>
      <button onClick={reset} className="mt-4 rounded-md bg-rose-700 px-3 py-1.5 text-white">
        Reintentar
      </button>
    </div>
  );
}

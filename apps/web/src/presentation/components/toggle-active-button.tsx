'use client';

export function ToggleActiveButton({
  action,
  active,
}: {
  action: () => Promise<void>;
  active: boolean;
}) {
  return (
    <form action={action}>
      <button className="text-sm text-blue-700 hover:underline">
        {active ? 'Desactivar' : 'Reactivar'}
      </button>
    </form>
  );
}

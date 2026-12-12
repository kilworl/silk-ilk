'use client';

import { KeyRound, RotateCcw } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import { ROLE_LABEL, type PermissionCatalog, type User } from '@/domain/catalog';
import { setUserPermissionsAction } from '../actions/catalog-actions';

type Props = {
  user: Pick<User, 'id' | 'name' | 'role' | 'permissions' | 'customPermissions'>;
  catalog: PermissionCatalog;
  isSelf: boolean;
};

/** Editor de permisos por usuario: el rol es solo la plantilla inicial. */
export function UserPermissionsButton({ user, catalog, isSelf }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(user.permissions);
  const [pending, startTransition] = useTransition();

  const groups = useMemo(() => {
    const map = new Map<string, PermissionCatalog['permissions']>();
    for (const p of catalog.permissions) map.set(p.module, [...(map.get(p.module) ?? []), p]);
    return [...map.entries()];
  }, [catalog.permissions]);

  const roleDefaults = catalog.roles[user.role] ?? [];
  const differsFromRole =
    selected.length !== roleDefaults.length || selected.some((p) => !roleDefaults.includes(p));

  const toggle = (key: string) => {
    if (isSelf && key === 'user:manage') {
      toast.error('No puedes quitarte a ti mismo el permiso de gestionar usuarios.');
      return;
    }
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const toggleModule = (keys: string[]) => {
    const allOn = keys.every((k) => selected.includes(k));
    setSelected((prev) => {
      const without = prev.filter((k) => !keys.includes(k) || (isSelf && k === 'user:manage'));
      return allOn ? without : [...new Set([...prev, ...keys])];
    });
  };

  const save = (permissions: string[] | null) => {
    startTransition(async () => {
      const res = await setUserPermissionsAction(user.id, permissions);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudieron guardar los permisos.');
        return;
      }
      toast.success(
        permissions === null
          ? `${user.name} vuelve a los permisos de ${ROLE_LABEL[user.role]}`
          : `Permisos de ${user.name} actualizados`,
      );
      if (permissions === null) setSelected(roleDefaults);
      setOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelected(user.permissions);
          setOpen(true);
        }}
        className="mr-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden />
        Permisos
        {user.customPermissions && (
          <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" title="Personalizados" />
        )}
      </button>

      <Drawer.Root open={open} onOpenChange={setOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px]" />
          <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90vh] max-w-2xl flex-col rounded-t-3xl bg-white px-6 pt-3 shadow-2xl outline-none">
            <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
            <Drawer.Title className="text-lg font-semibold text-slate-900">
              Permisos de {user.name}
            </Drawer.Title>
            <Drawer.Description className="mt-1 text-xs text-slate-500">
              Parte de la plantilla de {ROLE_LABEL[user.role]}. Activa o quita lo que esta persona
              puede hacer; el cambio se aplica en segundos, sin cerrar su sesión.
            </Drawer.Description>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pb-4">
              {groups.map(([module, items]) => {
                const keys = items.map((i) => i.key);
                const on = keys.filter((k) => selected.includes(k)).length;
                return (
                  <section
                    key={module}
                    className="rounded-2xl border border-slate-100 bg-slate-50/60"
                  >
                    <header className="flex items-center justify-between px-4 pt-3">
                      <h3 className="text-sm font-semibold text-slate-900">{module}</h3>
                      <button
                        type="button"
                        onClick={() => toggleModule(keys)}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        {on === keys.length ? 'Quitar todo' : 'Dar todo'} · {on}/{keys.length}
                      </button>
                    </header>
                    <ul className="divide-y divide-slate-100 px-2 py-1">
                      {items.map((p) => {
                        const active = selected.includes(p.key);
                        return (
                          <li key={p.key}>
                            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-white">
                              <span className="text-sm text-slate-700">{p.label}</span>
                              <input
                                type="checkbox"
                                className="peer sr-only"
                                checked={active}
                                onChange={() => toggle(p.key)}
                              />
                              <span
                                aria-hidden
                                className={`relative h-5 w-9 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 ${
                                  active ? 'bg-blue-600' : 'bg-slate-300'
                                }`}
                              >
                                <span
                                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                                    active ? 'left-[18px]' : 'left-0.5'
                                  }`}
                                />
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 py-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => save(differsFromRole ? selected : null)}
                className="flex-1 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-60"
              >
                {pending ? 'Guardando…' : 'Guardar permisos'}
              </button>
              <button
                type="button"
                disabled={pending || (!user.customPermissions && !differsFromRole)}
                onClick={() => save(null)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                Usar los de {ROLE_LABEL[user.role]}
              </button>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { CategoryBadge, CategoryIcon } from "@/components/tasks/task-icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { firestoreErrorMessage } from "@/lib/firestore/errors";
import { setMemberRoles } from "@/lib/firestore/projects";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/stores/workspace-store-provider";

/**
 * Categorías de un miembro (lo que sabe hacer: Programación, Arte…). Quien
 * las tiene recibe un email cuando se crea una tarea de esa categoría sin
 * responsable. Cualquier miembro puede ponerlas, como el resto del equipo.
 */
export function MemberRoles({ uid, name }: { uid: string; name: string }) {
  const projectId = useWorkspaceStore((s) => s.project.id);
  const categories = useWorkspaceStore((s) => s.project.categories);
  const saved = useWorkspaceStore((s) => s.project.memberRoles[uid]);
  // Optimista: se pinta al instante; el listener trae el valor guardado.
  const [pending, setPending] = useState<string[] | null>(null);
  const selected = pending ?? saved ?? [];
  const chips = categories.filter((category) => selected.includes(category.id));

  function toggle(id: string, checked: boolean) {
    const next = checked ? [...selected, id] : selected.filter((current) => current !== id);
    setPending(next);
    setMemberRoles(projectId, uid, next)
      .catch((error) => toast.error(firestoreErrorMessage(error, "No se pudieron guardar las categorías")))
      .finally(() => setPending(null));
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {chips.map((category) => (
        <CategoryBadge key={category.id} category={category} className="h-[18px] text-[10px]" />
      ))}
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Categorías de ${name}`}
            className={cn(
              "flex h-[18px] items-center gap-0.5 rounded-md border border-dashed px-1.5 text-[10px] text-muted-foreground outline-none transition-colors duration-150 hover:border-solid hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
            )}
          >
            <Plus className="size-2.5" aria-hidden />
            {chips.length ? "Editar" : "Categorías"}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-60 p-1">
          <p className="px-2 pt-1.5 pb-1 text-[11px] leading-snug text-muted-foreground">
            ¿Qué hace {name}? Le avisaremos por email de las tareas nuevas de estas categorías.
          </p>
          <ul className="max-h-64 overflow-y-auto">
            {categories.map((category) => {
              const checked = selected.includes(category.id);
              return (
                <li key={category.id}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-[13px] hover:bg-accent/50">
                    <Checkbox checked={checked} onCheckedChange={(value) => toggle(category.id, value === true)} />
                    <CategoryIcon category={category} />
                    <span className="truncate">{category.name}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Selector } from "@/components/ui/campo";
import { TablaDatos } from "@/components/ui/tabla-datos";
import { usarCursos } from "@/features/cursos/hooks/usar-cursos";
import { usarDocentes } from "@/features/docentes/hooks/usar-docentes";
import { usarTandaCursos } from "@/features/tandas/hooks/usar-tanda-cursos";
import { usarTandas } from "@/features/tandas/hooks/usar-tandas";
import type { TandaCurso } from "@/lib/supabase/tipos-base-datos";

export function TandaCursosTabla() {
  const tandasHook = usarTandas();
  const cursosHook = usarCursos({ limite: 500 });
  const docentesHook = usarDocentes({ limite: 500 });
  const relacionesHook = usarTandaCursos();
  const [tandaFiltro, setTandaFiltro] = useState("");

  const mapaTandas = useMemo(
    () => new Map(tandasHook.tandas.map((tanda) => [tanda.id, tanda.nombre])),
    [tandasHook.tandas]
  );

  const mapaCursos = useMemo(
    () => new Map(cursosHook.cursos.map((curso) => [curso.id, curso.nombre])),
    [cursosHook.cursos]
  );

  const mapaDocentes = useMemo(
    () =>
      new Map(
        docentesHook.docentes.map((docente) => [
          docente.id,
          docente.usuarios
            ? `${docente.usuarios.nombres} ${docente.usuarios.apellidos}`.trim()
            : docente.id
        ])
      ),
    [docentesHook.docentes]
  );

  const opcionesTandas = useMemo(
    () => [
      { etiqueta: "Todas las tandas", valor: "" },
      ...tandasHook.tandas.map((tanda) => ({
        etiqueta: tanda.nombre,
        valor: tanda.id
      }))
    ],
    [tandasHook.tandas]
  );

  const asignacionesFiltradas = useMemo(
    () =>
      tandaFiltro
        ? relacionesHook.registros.filter((registro) => registro.tanda_id === tandaFiltro)
        : relacionesHook.registros,
    [relacionesHook.registros, tandaFiltro]
  );

  async function manejarQuitar(id: string) {
    const resultado = await relacionesHook.quitar(id);

    if (resultado.error) {
      toast.error(resultado.error);
      return;
    }

    toast.success("Asignación eliminada.");
    relacionesHook.refrescar();
  }

  return (
    <div className="grid gap-4">
      <div className="max-w-sm">
        <Selector
          etiqueta="Filtrar por tanda"
          opciones={opcionesTandas}
          value={tandaFiltro}
          onChange={(evento) => setTandaFiltro(evento.target.value)}
        />
      </div>

      <TablaDatos
        columnas={[
          {
            clave: "tanda",
            titulo: "Tanda",
            renderizar: (fila: TandaCurso) =>
              mapaTandas.get(fila.tanda_id) ?? fila.tanda_id
          },
          {
            clave: "curso",
            titulo: "Curso",
            renderizar: (fila: TandaCurso) =>
              mapaCursos.get(fila.curso_id) ?? fila.curso_id
          },
          {
            clave: "docente",
            titulo: "Docente",
            renderizar: (fila: TandaCurso) =>
              fila.docente_id
                ? mapaDocentes.get(fila.docente_id) ?? fila.docente_id
                : "Sin docente"
          },
          {
            clave: "acciones",
            titulo: "Acciones",
            renderizar: (fila: TandaCurso) => (
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--color-borde)] text-[var(--color-peligro)] hover:bg-[var(--color-panel-suave)]"
                title="Quitar"
                aria-label="Quitar"
                onClick={() => manejarQuitar(fila.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )
          }
        ]}
        datos={asignacionesFiltradas}
        obtenerClave={(fila) => fila.id}
        cargando={relacionesHook.cargando}
        vacio={
          tandaFiltro
            ? "Esta tanda no tiene cursos asignados."
            : "Sin cursos asignados a tandas"
        }
      />
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Campo, estiloControl } from "@/components/ui/campo";
import { Insignia } from "@/components/ui/insignia";
import { usarCursos } from "@/features/cursos/hooks/usar-cursos";
import { usarDocentes } from "@/features/docentes/hooks/usar-docentes";
import type { DocenteRegistro } from "@/features/docentes/types/docente-types";
import type { TandaAsignacionValores } from "@/features/tandas/schemas/tanda-curso-schema";
import { unirClases } from "@/lib/utilidades/clases";

function nombreDocente(docente: DocenteRegistro) {
  const usuario = docente.usuarios;

  if (usuario) {
    return `${usuario.nombres ?? ""} ${usuario.apellidos ?? ""}`.trim();
  }

  return docente.id;
}

type TandaCursosSelectorProps = {
  formulario: UseFormReturn<Record<string, unknown>>;
};

export function TandaCursosSelector({ formulario }: TandaCursosSelectorProps) {
  const cursosHook = usarCursos({ limite: 500 });
  const docentesHook = usarDocentes({ limite: 500 });
  const [busqueda, setBusqueda] = useState("");

  const asignacionesObservadas = useWatch({
    control: formulario.control,
    name: "asignaciones"
  });

  const asignaciones = useMemo(
    () => (asignacionesObservadas ?? []) as TandaAsignacionValores[],
    [asignacionesObservadas]
  );

  const mapaAsignaciones = useMemo(
    () => new Map(asignaciones.map((asignacion) => [asignacion.curso_id, asignacion])),
    [asignaciones]
  );

  const cursosOrdenados = useMemo(
    () => [...cursosHook.cursos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    [cursosHook.cursos]
  );

  const cursosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    if (!termino) return cursosOrdenados;

    return cursosOrdenados.filter((curso) => curso.nombre.toLowerCase().includes(termino));
  }, [busqueda, cursosOrdenados]);

  const opcionesDocentes = useMemo(
    () => [
      { etiqueta: "Sin docente", valor: "" },
      ...docentesHook.docentes.map((docente) => ({
        etiqueta: nombreDocente(docente),
        valor: docente.id
      }))
    ],
    [docentesHook.docentes]
  );

  const todosSeleccionados =
    cursosFiltrados.length > 0 &&
    cursosFiltrados.every((curso) => mapaAsignaciones.has(curso.id));

  function actualizarAsignaciones(siguientes: TandaAsignacionValores[]) {
    formulario.setValue("asignaciones", siguientes, {
      shouldDirty: true,
      shouldValidate: true
    });
  }

  function alternarCurso(cursoId: string, marcado: boolean) {
    const siguientes = new Map(
      asignaciones.map((asignacion) => [asignacion.curso_id, asignacion])
    );

    if (marcado) {
      siguientes.set(cursoId, { curso_id: cursoId, docente_id: "" });
    } else {
      siguientes.delete(cursoId);
    }

    actualizarAsignaciones(Array.from(siguientes.values()));
  }

  function cambiarDocente(cursoId: string, docenteId: string) {
    actualizarAsignaciones(
      asignaciones.map((asignacion) =>
        asignacion.curso_id === cursoId
          ? { ...asignacion, docente_id: docenteId }
          : asignacion
      )
    );
  }

  function alternarTodos(marcado: boolean) {
    const siguientes = new Map(
      asignaciones.map((asignacion) => [asignacion.curso_id, asignacion])
    );

    cursosFiltrados.forEach((curso) => {
      if (marcado) {
        if (!siguientes.has(curso.id)) {
          siguientes.set(curso.id, { curso_id: curso.id, docente_id: "" });
        }
        return;
      }

      siguientes.delete(curso.id);
    });

    actualizarAsignaciones(Array.from(siguientes.values()));
  }

  return (
    <section className="grid gap-3 border-t border-[var(--color-borde)] pt-5 md:col-span-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[var(--color-texto)]">Cursos de la tanda</h3>
          <p className="mt-1 text-xs leading-5 text-[var(--color-texto-secundario)]">
            Marca los cursos y asigna un docente a cada uno. Los cursos desmarcados se quitarán de
            la tanda al guardar.
          </p>
        </div>
        <span className="text-xs font-medium text-[var(--color-texto-secundario)]">
          {asignaciones.length} seleccionado{asignaciones.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <Campo
          etiqueta="Buscar curso"
          placeholder="Filtrar por nombre..."
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key === "Enter") evento.preventDefault();
          }}
        />
        <label className="flex h-10 items-center gap-2 rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)] px-3 text-sm text-[var(--color-texto)]">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-[var(--color-borde)] accent-[var(--color-accion)]"
            checked={todosSeleccionados}
            disabled={cursosHook.cargando || cursosFiltrados.length === 0}
            onChange={(evento) => alternarTodos(evento.target.checked)}
          />
          <span className="font-medium">Seleccionar todos</span>
        </label>
      </div>

      <div className="max-h-80 overflow-y-auto rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)]">
        {cursosHook.cargando ? (
          <p className="px-4 py-6 text-center text-sm text-[var(--color-texto-secundario)]">
            Cargando cursos...
          </p>
        ) : cursosFiltrados.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-[var(--color-texto-secundario)]">
            {cursosOrdenados.length === 0
              ? "No hay cursos registrados."
              : "No hay cursos que coincidan con la búsqueda."}
          </p>
        ) : (
          cursosFiltrados.map((curso) => {
            const asignacion = mapaAsignaciones.get(curso.id);
            const seleccionado = Boolean(asignacion);

            return (
              <div
                key={curso.id}
                className="flex flex-col gap-2 border-b border-[var(--color-borde)] px-3 py-2.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <label className="flex min-w-0 items-center gap-3 text-sm text-[var(--color-texto)]">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded border-[var(--color-borde)] accent-[var(--color-accion)]"
                    checked={seleccionado}
                    onChange={(evento) => alternarCurso(curso.id, evento.target.checked)}
                  />
                  <span className="truncate">{curso.nombre}</span>
                  {curso.activo === false ? <Insignia tono="peligro">inactivo</Insignia> : null}
                </label>
                <select
                  className={unirClases(estiloControl, "h-9 sm:w-64")}
                  aria-label={`Docente de ${curso.nombre}`}
                  value={asignacion?.docente_id ?? ""}
                  disabled={!seleccionado || docentesHook.cargando}
                  onChange={(evento) => cambiarDocente(curso.id, evento.target.value)}
                >
                  {opcionesDocentes.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

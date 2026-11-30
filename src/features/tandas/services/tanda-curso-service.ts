import type { SupabaseClient } from "@supabase/supabase-js";
import {
  eliminarRegistro,
  listarRegistros,
  type OpcionesListado
} from "@/lib/utilidades/crud-service";
import type { BaseDatos, TandaCurso } from "@/lib/supabase/tipos-base-datos";

export type AsignacionTanda = {
  curso_id: string;
  docente_id: string | null;
};

export function listarTandaCursos(
  cliente: SupabaseClient<BaseDatos>,
  opciones: OpcionesListado = {}
) {
  return listarRegistros<TandaCurso>(cliente, "tanda_cursos", {
    columnas: "*",
    ordenarPor: "id",
    ascendente: true,
    ...opciones
  });
}

export function normalizarAsignaciones(valor: unknown): AsignacionTanda[] {
  if (!Array.isArray(valor)) return [];

  return valor.flatMap((item) => {
    if (!item || typeof item !== "object") return [];

    const { curso_id, docente_id } = item as {
      curso_id?: unknown;
      docente_id?: unknown;
    };

    if (typeof curso_id !== "string" || !curso_id) return [];

    return [
      {
        curso_id,
        docente_id: typeof docente_id === "string" && docente_id ? docente_id : null
      }
    ];
  });
}

export async function guardarAsignacionesTanda(
  cliente: SupabaseClient<BaseDatos>,
  tandaId: string,
  asignaciones: AsignacionTanda[]
): Promise<{ error: string | null }> {
  const unicas = Array.from(
    new Map(asignaciones.map((asignacion) => [asignacion.curso_id, asignacion])).values()
  );

  if (unicas.length > 0) {
    const filas = unicas.map((asignacion) => ({
      tanda_id: tandaId,
      curso_id: asignacion.curso_id,
      docente_id: asignacion.docente_id
    }));

    const { error } = await cliente
      .from("tanda_cursos")
      .upsert(filas, { onConflict: "tanda_id,curso_id" });

    if (error) {
      return { error: error.message };
    }
  }

  const { data: existentes, error: errorExistentes } = await cliente
    .from("tanda_cursos")
    .select("id, curso_id")
    .eq("tanda_id", tandaId);

  if (errorExistentes) {
    return { error: errorExistentes.message };
  }

  const cursosSeleccionados = new Set(unicas.map((asignacion) => asignacion.curso_id));
  const idsEliminar = (existentes ?? [])
    .filter((fila) => !cursosSeleccionados.has(fila.curso_id))
    .map((fila) => fila.id);

  if (idsEliminar.length > 0) {
    const { error: errorEliminacion } = await cliente
      .from("tanda_cursos")
      .delete()
      .in("id", idsEliminar);

    if (errorEliminacion) {
      return { error: errorEliminacion.message };
    }
  }

  return { error: null };
}

export function quitarCursoDeTanda(cliente: SupabaseClient<BaseDatos>, id: string) {
  return eliminarRegistro(cliente, "tanda_cursos", id);
}

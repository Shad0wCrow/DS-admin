import type { SupabaseClient } from "@supabase/supabase-js";
import {
  actualizarRegistro,
  crearRegistro,
  listarRegistros
} from "@/lib/utilidades/crud-service";
import type { BaseDatos, Estudiante } from "@/lib/supabase/tipos-base-datos";

export function listarEstudiantes(cliente: SupabaseClient<BaseDatos>) {
  return listarRegistros<Estudiante>(cliente, "estudiantes", {
    columnas: "*",
    ordenarPor: "creado_en",
    ascendente: false
  });
}

export function crearEstudiante(cliente: SupabaseClient<BaseDatos>, valores: Record<string, unknown>) {
  return crearRegistro<Estudiante>(cliente, "estudiantes", valores);
}

export function actualizarEstudiante(
  cliente: SupabaseClient<BaseDatos>,
  id: string,
  valores: Record<string, unknown>
) {
  return actualizarRegistro<Estudiante>(cliente, "estudiantes", id, valores);
}

export type EstudianteBusqueda = Pick<
  Estudiante,
  "id" | "nombres" | "apellidos" | "correo" | "telefono"
>;

export async function buscarEstudiantes(
  cliente: SupabaseClient<BaseDatos>,
  busqueda: string
): Promise<EstudianteBusqueda[]> {
  const termino = busqueda.trim();
  if (termino.length < 2) return [];

  const patron = `%${termino}%`;
  const { data } = await cliente
    .from("estudiantes")
    .select("id, nombres, apellidos, correo, telefono")
    .or(
      `nombres.ilike.${patron},apellidos.ilike.${patron},correo.ilike.${patron},telefono.ilike.${patron}`
    )
    .order("apellidos", { ascending: true })
    .limit(15);

  return (data ?? []) as EstudianteBusqueda[];
}

/** @deprecated Usar buscarEstudiantes para el combobox. */
export async function buscarEstudiantesOpciones(
  cliente: SupabaseClient<BaseDatos>,
  busqueda: string
) {
  const estudiantes = await buscarEstudiantes(cliente, busqueda);
  return estudiantes.map((e) => ({
    valor: e.id,
    etiqueta: `${e.nombres} ${e.apellidos}${e.correo ? ` - ${e.correo}` : ""}`
  }));
}

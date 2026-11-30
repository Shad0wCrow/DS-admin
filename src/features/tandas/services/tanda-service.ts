import type { SupabaseClient } from "@supabase/supabase-js";
import {
  actualizarRegistro,
  crearRegistro,
  listarRegistros,
  type OpcionesListado
} from "@/lib/utilidades/crud-service";
import type { BaseDatos, Tanda } from "@/lib/supabase/tipos-base-datos";

export function listarTandas(
  cliente: SupabaseClient<BaseDatos>,
  opciones: OpcionesListado = {}
) {
  return listarRegistros<Tanda>(cliente, "tandas", {
    columnas: "*",
    ordenarPor: "fecha_inicio",
    ascendente: false,
    ...opciones
  });
}

export function crearTanda(cliente: SupabaseClient<BaseDatos>, valores: Record<string, unknown>) {
  return crearRegistro<Tanda>(cliente, "tandas", valores);
}

export function actualizarTanda(
  cliente: SupabaseClient<BaseDatos>,
  id: string,
  valores: Record<string, unknown>
) {
  return actualizarRegistro<Tanda>(cliente, "tandas", id, valores);
}

export function cancelarTanda(cliente: SupabaseClient<BaseDatos>, id: string) {
  return actualizarRegistro<Tanda>(cliente, "tandas", id, { estado: "cancelada" });
}

export function desactivarTanda(cliente: SupabaseClient<BaseDatos>, id: string) {
  return cancelarTanda(cliente, id);
}

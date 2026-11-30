"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import {
  activarDocente,
  actualizarDocente,
  crearDocente,
  desactivarDocente,
  listarDocentes
} from "@/features/docentes/services/docente-service";
import type { OpcionesListado } from "@/lib/utilidades/crud-service";

export function usarDocentes(opciones: OpcionesListado = {}) {
  const supabase = useMemo(() => crearClienteNavegador(), []);

  const consulta = useQuery({
    queryKey: ["docentes", opciones],
    queryFn: () => listarDocentes(supabase, opciones),
    retry: 1
  });

  return {
    docentes: consulta.data?.datos ?? [],
    total: consulta.data?.total ?? 0,
    cargando: consulta.isLoading,
    refrescar: () => void consulta.refetch(),
    crear: (valores: Record<string, unknown>) => crearDocente(supabase, valores),
    actualizar: (id: string, valores: Record<string, unknown>) =>
      actualizarDocente(supabase, id, valores),
    desactivar: (id: string) => desactivarDocente(supabase, id),
    activar: (id: string) => activarDocente(supabase, id)
  };
}

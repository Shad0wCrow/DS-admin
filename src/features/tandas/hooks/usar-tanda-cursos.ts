"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import {
  listarTandaCursos,
  quitarCursoDeTanda
} from "@/features/tandas/services/tanda-curso-service";

export function usarTandaCursos() {
  const supabase = useMemo(() => crearClienteNavegador(), []);

  const consulta = useQuery({
    queryKey: ["tanda-cursos"],
    queryFn: () => listarTandaCursos(supabase, { limite: 1000 })
  });

  return {
    registros: consulta.data?.datos ?? [],
    cargando: consulta.isLoading,
    quitar: (id: string) => quitarCursoDeTanda(supabase, id),
    refrescar: () => void consulta.refetch()
  };
}

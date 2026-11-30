"use client";

import { useCallback, useMemo } from "react";
import { PanelCrud } from "@/components/common/panel-crud";
import { Insignia } from "@/components/ui/insignia";
import { Tarjeta } from "@/components/ui/tarjeta";
import { TandaCursosSelector } from "@/features/tandas/forms/tanda-cursos-selector";
import { camposTanda, valoresInicialesTanda } from "@/features/tandas/forms/tanda-form";
import { TandaCursosTabla } from "@/features/tandas/components/tanda-cursos-tabla";
import { usarTandaCursos } from "@/features/tandas/hooks/usar-tanda-cursos";
import { usarTandas } from "@/features/tandas/hooks/usar-tandas";
import { tandaSchema } from "@/features/tandas/schemas/tanda-schema";
import {
  guardarAsignacionesTanda,
  normalizarAsignaciones
} from "@/features/tandas/services/tanda-curso-service";
import type { TandaRegistro } from "@/features/tandas/types/tanda-types";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { eliminarRegistro } from "@/lib/utilidades/crud-service";
import { formatearFecha } from "@/lib/utilidades/formato";

export function TandasPanel() {
  const supabase = useMemo(() => crearClienteNavegador(), []);
  const tandasHook = usarTandas();
  const relacionesHook = usarTandaCursos();

  const obtenerValoresEdicion = useCallback(
    (tanda: TandaRegistro) => ({
      ...tanda,
      asignaciones: relacionesHook.registros
        .filter((registro) => registro.tanda_id === tanda.id)
        .map((registro) => ({
          curso_id: registro.curso_id,
          docente_id: registro.docente_id ?? ""
        }))
    }),
    [relacionesHook.registros]
  );

  async function crearTandaConCursos(valores: Record<string, unknown>) {
    const { asignaciones, ...datosTanda } = valores;
    const resultado = await tandasHook.crear(datosTanda);

    if (resultado.error || !resultado.datos) {
      return { datos: null, error: resultado.error };
    }

    const sincronizacion = await guardarAsignacionesTanda(
      supabase,
      resultado.datos.id,
      normalizarAsignaciones(asignaciones)
    );

    if (sincronizacion.error) {
      await eliminarRegistro(supabase, "tandas", resultado.datos.id);
      return {
        datos: null,
        error: `No se pudieron guardar los cursos de la tanda: ${sincronizacion.error}`
      };
    }

    relacionesHook.refrescar();
    return resultado;
  }

  async function actualizarTandaConCursos(id: string, valores: Record<string, unknown>) {
    const { asignaciones, ...datosTanda } = valores;
    const resultado = await tandasHook.actualizar(id, datosTanda);

    if (resultado.error) {
      return resultado;
    }

    const sincronizacion = await guardarAsignacionesTanda(
      supabase,
      id,
      normalizarAsignaciones(asignaciones)
    );

    if (sincronizacion.error) {
      return {
        datos: null,
        error: `La tanda se actualizó, pero no se pudieron guardar sus cursos: ${sincronizacion.error}`
      };
    }

    relacionesHook.refrescar();
    return resultado;
  }

  return (
    <div className="grid gap-6">
      <PanelCrud<TandaRegistro>
        titulo="Tandas"
        descripcion="Aperturas temporales de cursos con fechas, estado y asignación operativa."
        campos={camposTanda}
        columnas={[
          { clave: "nombre", titulo: "Tanda", renderizar: (tanda) => tanda.nombre ?? "Sin nombre" },
          {
            clave: "fechas",
            titulo: "Fechas",
            renderizar: (tanda) => {
              const inicio = tanda.fecha_inicio ? formatearFecha(tanda.fecha_inicio) : "Sin fecha";
              const fin = tanda.fecha_fin ? formatearFecha(tanda.fecha_fin) : "Sin fecha";
              return `${inicio} - ${fin}`;
            }
          },
          {
            clave: "estado",
            titulo: "Estado",
            renderizar: (tanda) => (
              <Insignia tono={tanda.estado === "cancelada" ? "peligro" : "neutro"}>
                {tanda.estado ?? "planificada"}
              </Insignia>
            )
          }
        ]}
        datos={tandasHook.tandas as TandaRegistro[]}
        cargando={Boolean(tandasHook.cargando)}
        esquema={tandaSchema}
        valoresIniciales={valoresInicialesTanda}
        obtenerValoresEdicion={obtenerValoresEdicion}
        renderCamposExtra={(formulario) => <TandaCursosSelector formulario={formulario} />}
        etiquetaCrear="Nueva tanda"
        crear={crearTandaConCursos}
        actualizar={actualizarTandaConCursos}
        desactivar={tandasHook.cancelar}
        refrescar={tandasHook.refrescar}
      />
      <Tarjeta className="p-5">
        <h2 className="mb-1 text-base font-semibold text-[var(--color-texto)]">
          Cursos por tanda
        </h2>
        <p className="mb-4 text-sm text-[var(--color-texto-secundario)]">
          Consulta las asignaciones actuales y quita las que ya no correspondan. Para agregar
          cursos, edita la tanda.
        </p>
        <TandaCursosTabla />
      </Tarjeta>
    </div>
  );
}

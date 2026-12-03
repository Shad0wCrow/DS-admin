"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CreditCard, Upload, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Boton } from "@/components/ui/boton";
import { Campo, Selector, estiloControl } from "@/components/ui/campo";
import { Insignia } from "@/components/ui/insignia";
import { subirArchivo } from "@/features/archivos/services/archivo-service";
import { usarCursos } from "@/features/cursos/hooks/usar-cursos";
import { usarEstudiantes } from "@/features/estudiantes/hooks/usar-estudiantes";
import { EstudianteCombobox } from "@/features/inscripciones/forms/estudiante-combobox";
import { usarInscripciones } from "@/features/inscripciones/hooks/usar-inscripciones";
import {
  inscripcionSchema,
  type InscripcionValores
} from "@/features/inscripciones/schemas/inscripcion-schema";
import { usarTandaCursos } from "@/features/tandas/hooks/usar-tanda-cursos";
import { usarTandas } from "@/features/tandas/hooks/usar-tandas";
import type { EstudianteBusqueda } from "@/features/estudiantes/services/estudiante-service";
import { unirClases } from "@/lib/utilidades/clases";
import { formatearMoneda } from "@/lib/utilidades/formato";
import { validarComprobante } from "@/lib/validadores/archivos";

function dividirMonto(total: number, cantidad: number) {
  const totalCentavos = Math.round(total * 100);
  const base = Math.floor(totalCentavos / cantidad);
  let resto = totalCentavos - base * cantidad;

  return Array.from({ length: cantidad }, () => {
    const extra = resto > 0 ? 1 : 0;
    resto -= extra;
    return (base + extra) / 100;
  });
}

export function InscripcionForm() {
  const queryClient = useQueryClient();
  const estudiantesHook = usarEstudiantes();
  const cursosHook = usarCursos({ limite: 500 });
  const tandasHook = usarTandas();
  const tandaCursosHook = usarTandaCursos();
  const inscripcionesHook = usarInscripciones();

  const [archivo, setArchivo] = useState<File | null>(null);
  const [estudianteSeleccionado, setEstudianteSeleccionado] =
    useState<EstudianteBusqueda | null>(null);
  const [modalEstudianteAbierto, setModalEstudianteAbierto] = useState(false);
  const [nuevoEstudiante, setNuevoEstudiante] = useState({
    nombres: "",
    apellidos: "",
    correo: "",
    telefono: ""
  });
  const [guardandoEstudiante, setGuardandoEstudiante] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<InscripcionValores>({
    resolver: zodResolver(inscripcionSchema),
    defaultValues: {
      estudiante_id: "",
      tanda_id: "",
      cursos_ids: [],
      monto_pagado: 0,
      comprobante_url: null
    }
  });

  const tandaId = useWatch({ control, name: "tanda_id" });
  const cursosIds = useWatch({ control, name: "cursos_ids" });
  const estudianteId = useWatch({ control, name: "estudiante_id" });
  const montoPagado = useWatch({ control, name: "monto_pagado" });

  const opcionesTandas = useMemo(() => {
    const ordenadas = [...tandasHook.tandas].sort((a, b) => {
      const aAbierta = a.estado === "ABIERTA" || a.estado === "abierta" ? 0 : 1;
      const bAbierta = b.estado === "ABIERTA" || b.estado === "abierta" ? 0 : 1;
      if (aAbierta !== bAbierta) return aAbierta - bAbierta;
      return (b.fecha_inicio ?? "").localeCompare(a.fecha_inicio ?? "");
    });

    return [
      { etiqueta: "Seleccionar tanda", valor: "" },
      ...ordenadas.map((tanda) => ({
        etiqueta: `${tanda.nombre ?? "Sin nombre"}${tanda.estado === "ABIERTA" || tanda.estado === "abierta" ? " (Abierta)" : ""}`,
        valor: tanda.id
      }))
    ];
  }, [tandasHook.tandas]);

  const cursosDeTanda = useMemo(() => {
    if (!tandaId) return [];
    const idsCurso = new Set(
      tandaCursosHook.registros
        .filter((registro) => registro.tanda_id === tandaId)
        .map((registro) => registro.curso_id)
    );

    return cursosHook.cursos
      .filter((curso) => idsCurso.has(curso.id))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [cursosHook.cursos, tandaCursosHook.registros, tandaId]);

  const inscripcionesExistentes = useMemo(() => {
    if (!estudianteId || !tandaId) return new Set<string>();
    return new Set(
      inscripcionesHook.inscripciones
        .filter(
          (inscripcion) =>
            inscripcion.estudiante_id === estudianteId && inscripcion.tanda_id === tandaId
        )
        .map((inscripcion) => inscripcion.curso_id)
    );
  }, [estudianteId, inscripcionesHook.inscripciones, tandaId]);

  useEffect(() => {
    const actuales = cursosIds ?? [];
    const filtrados = actuales.filter((cursoId) => !inscripcionesExistentes.has(cursoId));
    if (filtrados.length !== actuales.length) {
      setValue("cursos_ids", filtrados, { shouldDirty: true, shouldValidate: true });
    }
  }, [cursosIds, inscripcionesExistentes, setValue]);

  const cursosSeleccionados = useMemo(
    () => cursosDeTanda.filter((curso) => (cursosIds ?? []).includes(curso.id)),
    [cursosDeTanda, cursosIds]
  );

  const totalSugerido = useMemo(
    () => cursosSeleccionados.reduce((acumulado, curso) => acumulado + Number(curso.precio ?? 0), 0),
    [cursosSeleccionados]
  );

  useEffect(() => {
    setValue("cursos_ids", [], { shouldDirty: true, shouldValidate: false });
  }, [tandaId, setValue]);

  useEffect(() => {
    if ((cursosIds ?? []).length === 0) {
      setValue("monto_pagado", 0, { shouldDirty: true, shouldValidate: false });
      return;
    }
    setValue("monto_pagado", Number(totalSugerido.toFixed(2)), {
      shouldDirty: true,
      shouldValidate: false
    });
  }, [cursosIds, setValue, totalSugerido]);

  function alternarCurso(cursoId: string, marcado: boolean) {
    const actuales = new Set(cursosIds ?? []);
    if (marcado) {
      actuales.add(cursoId);
    } else {
      actuales.delete(cursoId);
    }
    setValue("cursos_ids", Array.from(actuales), { shouldDirty: true, shouldValidate: true });
  }

  async function crearEstudianteRapido() {
    const nombres = nuevoEstudiante.nombres.trim();
    const apellidos = nuevoEstudiante.apellidos.trim();
    if (!nombres || !apellidos) {
      toast.error("Ingresa nombres y apellidos del estudiante.");
      return;
    }

    setGuardandoEstudiante(true);
    const resultado = await estudiantesHook.crear({
      nombres,
      apellidos,
      correo: nuevoEstudiante.correo.trim() || null,
      telefono: nuevoEstudiante.telefono.trim() || null
    });
    setGuardandoEstudiante(false);

    if (resultado.error || !resultado.datos) {
      toast.error(resultado.error ?? "No se pudo registrar el estudiante.");
      return;
    }

    const creado = resultado.datos as EstudianteBusqueda;
    setEstudianteSeleccionado({
      id: creado.id,
      nombres: creado.nombres,
      apellidos: creado.apellidos,
      correo: creado.correo ?? null,
      telefono: creado.telefono ?? null
    });
    setValue("estudiante_id", creado.id, { shouldDirty: true, shouldValidate: true });
    setModalEstudianteAbierto(false);
    setNuevoEstudiante({ nombres: "", apellidos: "", correo: "", telefono: "" });
    estudiantesHook.refrescar();
    await queryClient.invalidateQueries({ queryKey: ["estudiantes-busqueda"] });
    toast.success("Estudiante registrado y seleccionado.");
  }

  async function manejarEnvio(valores: InscripcionValores) {
    let comprobante = valores.comprobante_url ?? null;

    if (archivo) {
      const errorArchivo = validarComprobante(archivo);
      if (errorArchivo) {
        toast.error(errorArchivo);
        return;
      }

      const subida = await subirArchivo("comprobantes_pago", archivo, "inscripciones");
      if (subida.error) {
        toast.error(subida.error);
        return;
      }
      comprobante = subida.ruta;
    }

    const cursosAInscribir = valores.cursos_ids.filter(
      (cursoId) => !inscripcionesExistentes.has(cursoId)
    );

    if (cursosAInscribir.length === 0) {
      toast.error("Todos los cursos seleccionados ya tienen inscripción para este estudiante.");
      return;
    }

    const montos = dividirMonto(valores.monto_pagado, cursosAInscribir.length);

    const resultados = await Promise.all(
      cursosAInscribir.map((cursoId, indice) =>
        inscripcionesHook.registrar({
          estudiante_id: valores.estudiante_id,
          curso_id: cursoId,
          tanda_id: valores.tanda_id,
          monto_pagado: montos[indice],
          comprobante_url: comprobante
        })
      )
    );

    const errores = resultados
      .map((resultado) => resultado.error)
      .filter((error): error is string => Boolean(error));

    if (errores.length > 0) {
      toast.error(
        errores.length === resultados.length
          ? `No se pudieron registrar las inscripciones: ${errores[0]}`
          : `Se registraron ${resultados.length - errores.length} de ${resultados.length}. Error: ${errores[0]}`
      );
      inscripcionesHook.refrescar();
      return;
    }

    toast.success(
      cursosAInscribir.length === 1
        ? "Inscripción registrada."
        : `${cursosAInscribir.length} inscripciones registradas correctamente.`
    );
    reset({
      estudiante_id: "",
      tanda_id: "",
      cursos_ids: [],
      monto_pagado: 0,
      comprobante_url: null
    });
    setEstudianteSeleccionado(null);
    setArchivo(null);
    await queryClient.invalidateQueries({ queryKey: ["inscripciones"] });
  }

  return (
    <>
      <form className="grid gap-4" onSubmit={handleSubmit(manejarEnvio)}>
        <div className="grid gap-4 md:grid-cols-2">
          <EstudianteCombobox
            valor={estudianteId}
            etiqueta={
              estudianteSeleccionado
                ? `${estudianteSeleccionado.nombres} ${estudianteSeleccionado.apellidos}`.trim()
                : undefined
            }
            error={errors.estudiante_id?.message}
            onSeleccionar={(estudiante) => {
              setEstudianteSeleccionado(estudiante);
              setValue("estudiante_id", estudiante?.id ?? "", {
                shouldDirty: true,
                shouldValidate: true
              });
            }}
            onCrearNuevo={() => setModalEstudianteAbierto(true)}
          />

          <Selector
            etiqueta="Tanda"
            error={errors.tanda_id?.message}
            opciones={opcionesTandas}
            value={tandaId}
            onChange={(evento) =>
              setValue("tanda_id", evento.target.value, {
                shouldDirty: true,
                shouldValidate: true
              })
            }
          />
        </div>

        <section className="grid gap-3 rounded-md border border-[var(--color-borde)] bg-[var(--color-panel-suave)] p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-texto)]">
                Cursos de la tanda
              </h3>
              <p className="text-xs text-[var(--color-texto-secundario)]">
                Selecciona uno o varios cursos para inscribir al estudiante.
              </p>
            </div>
            <span className="text-xs font-medium text-[var(--color-texto-secundario)]">
              {(cursosIds ?? []).length} seleccionado{(cursosIds ?? []).length === 1 ? "" : "s"}
            </span>
          </div>

          {!tandaId ? (
            <p className="text-sm text-[var(--color-texto-secundario)]">
              Selecciona una tanda para ver sus cursos disponibles.
            </p>
          ) : cursosDeTanda.length === 0 ? (
            <p className="text-sm text-[var(--color-texto-secundario)]">
              Esta tanda no tiene cursos asignados.
            </p>
          ) : (
            <div className="grid gap-2">
              {cursosDeTanda.map((curso) => {
                const yaInscrito = inscripcionesExistentes.has(curso.id);
                const seleccionado = (cursosIds ?? []).includes(curso.id);
                const deshabilitado = yaInscrito || !estudianteId;

                return (
                  <label
                    key={curso.id}
                    className={unirClases(
                      "flex items-center gap-3 rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)] px-3 py-2.5 text-sm",
                      deshabilitado && "opacity-60"
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 rounded border-[var(--color-borde)] accent-[var(--color-accion)]"
                      checked={seleccionado}
                      disabled={deshabilitado}
                      onChange={(evento) => alternarCurso(curso.id, evento.target.checked)}
                    />
                    <span className="min-w-0 flex-1 truncate text-[var(--color-texto)]">
                      {curso.nombre}
                    </span>
                    <span className="shrink-0 text-xs text-[var(--color-texto-secundario)]">
                      {formatearMoneda(curso.precio ?? 0)}
                    </span>
                    {yaInscrito ? <Insignia>Ya inscrito</Insignia> : null}
                  </label>
                );
              })}
              {!estudianteId ? (
                <p className="text-xs text-[var(--color-texto-secundario)]">
                  Selecciona un estudiante para habilitar la inscripción en cursos.
                </p>
              ) : null}
            </div>
          )}

          {errors.cursos_ids?.message ? (
            <span className="text-xs text-[var(--color-peligro)]">
              {errors.cursos_ids.message}
            </span>
          ) : null}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-1.5">
            <Campo
              etiqueta="Monto pagado total"
              type="number"
              step="0.01"
              error={errors.monto_pagado?.message}
              value={Number.isFinite(montoPagado) ? montoPagado : 0}
              onChange={(evento) =>
                setValue("monto_pagado", Number(evento.target.value), {
                  shouldDirty: true,
                  shouldValidate: true
                })
              }
            />
            {(cursosIds ?? []).length > 1 ? (
              <p className="text-xs text-[var(--color-texto-secundario)]">
                El monto total se dividirá equitativamente entre los {(cursosIds ?? []).length}{" "}
                cursos seleccionados.
              </p>
            ) : null}
          </div>

          <Campo
            etiqueta="Comprobante de pago"
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(evento) => setArchivo(evento.target.files?.[0] ?? null)}
          />
        </div>

        <Boton type="submit" cargando={isSubmitting}>
          <CreditCard className="h-4 w-4" />
          Registrar inscripción
        </Boton>

        {archivo ? (
          <p className="flex items-center gap-2 text-xs text-[var(--color-texto-secundario)]">
            <Upload className="h-3.5 w-3.5" />
            {archivo.name}
          </p>
        ) : null}
      </form>

      {modalEstudianteAbierto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-lg rounded-lg border border-[var(--color-borde)] bg-[var(--color-panel)] p-5 shadow-[var(--sombra-panel)]">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--color-texto)]">
                  Registrar nuevo estudiante
                </h3>
                <p className="mt-1 text-xs text-[var(--color-texto-secundario)]">
                  Crea el estudiante y quedará seleccionado en la inscripción.
                </p>
              </div>
              <button
                type="button"
                className="rounded-md p-1 text-[var(--color-texto-secundario)] hover:bg-[var(--color-panel-suave)]"
                onClick={() => setModalEstudianteAbierto(false)}
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm">
                <span className="font-medium text-[var(--color-texto)]">Nombres</span>
                <input
                  className={unirClases(estiloControl, "h-10")}
                  value={nuevoEstudiante.nombres}
                  onChange={(evento) =>
                    setNuevoEstudiante((prev) => ({ ...prev, nombres: evento.target.value }))
                  }
                />
              </label>
              <label className="grid gap-2 text-sm">
                <span className="font-medium text-[var(--color-texto)]">Apellidos</span>
                <input
                  className={unirClases(estiloControl, "h-10")}
                  value={nuevoEstudiante.apellidos}
                  onChange={(evento) =>
                    setNuevoEstudiante((prev) => ({ ...prev, apellidos: evento.target.value }))
                  }
                />
              </label>
              <label className="grid gap-2 text-sm">
                <span className="font-medium text-[var(--color-texto)]">Correo</span>
                <input
                  type="email"
                  className={unirClases(estiloControl, "h-10")}
                  value={nuevoEstudiante.correo}
                  onChange={(evento) =>
                    setNuevoEstudiante((prev) => ({ ...prev, correo: evento.target.value }))
                  }
                />
              </label>
              <label className="grid gap-2 text-sm">
                <span className="font-medium text-[var(--color-texto)]">Teléfono</span>
                <input
                  className={unirClases(estiloControl, "h-10")}
                  value={nuevoEstudiante.telefono}
                  onChange={(evento) =>
                    setNuevoEstudiante((prev) => ({ ...prev, telefono: evento.target.value }))
                  }
                />
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Boton
                type="button"
                variante="secundario"
                onClick={() => setModalEstudianteAbierto(false)}
              >
                Cancelar
              </Boton>
              <Boton type="button" cargando={guardandoEstudiante} onClick={crearEstudianteRapido}>
                <UserPlus className="h-4 w-4" />
                Guardar estudiante
              </Boton>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

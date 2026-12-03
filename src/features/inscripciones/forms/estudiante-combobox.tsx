"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, UserPlus, X } from "lucide-react";
import { usarBuscarEstudiantes } from "@/features/estudiantes/hooks/usar-estudiantes";
import type { EstudianteBusqueda } from "@/features/estudiantes/services/estudiante-service";
import { unirClases } from "@/lib/utilidades/clases";

type EstudianteComboboxProps = {
  valor: string;
  etiqueta?: string;
  error?: string;
  onSeleccionar: (estudiante: EstudianteBusqueda | null) => void;
  onCrearNuevo?: () => void;
};

export function EstudianteCombobox({
  valor,
  etiqueta,
  error,
  onSeleccionar,
  onCrearNuevo
}: EstudianteComboboxProps) {
  const [consulta, setConsulta] = useState("");
  const [consultaDiferida, setConsultaDiferida] = useState("");
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { estudiantes, cargando } = usarBuscarEstudiantes(consultaDiferida);

  useEffect(() => {
    const temporizador = setTimeout(() => setConsultaDiferida(consulta), 300);
    return () => clearTimeout(temporizador);
  }, [consulta]);

  useEffect(() => {
    function manejarClickFuera(evento: MouseEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node)) {
        setAbierto(false);
      }
    }

    document.addEventListener("mousedown", manejarClickFuera);
    return () => document.removeEventListener("mousedown", manejarClickFuera);
  }, []);

  const etiquetaSeleccionada = useMemo(() => {
    if (!valor) return "";
    if (etiqueta) return etiqueta;
    return "Estudiante seleccionado";
  }, [etiqueta, valor]);

  function limpiarSeleccion() {
    onSeleccionar(null);
    setConsulta("");
    setConsultaDiferida("");
    setAbierto(false);
    inputRef.current?.focus();
  }

  function seleccionar(estudiante: EstudianteBusqueda) {
    onSeleccionar(estudiante);
    setConsulta("");
    setConsultaDiferida("");
    setAbierto(false);
  }

  const mostrarResultados = abierto && !valor;
  const terminoSuficiente = consulta.trim().length >= 2;

  return (
    <div ref={contenedorRef} className="grid gap-2 text-sm">
      <span className="font-medium text-[var(--color-texto)]">Estudiante</span>

      {valor ? (
        <div className="flex h-10 items-center gap-2 rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)] px-3">
          <span className="min-w-0 flex-1 truncate text-sm text-[var(--color-texto)]">
            {etiquetaSeleccionada}
          </span>
          <button
            type="button"
            className="shrink-0 rounded p-0.5 text-[var(--color-texto-secundario)] hover:bg-[var(--color-panel-suave)] hover:text-[var(--color-texto)]"
            onClick={limpiarSeleccion}
            aria-label="Quitar estudiante seleccionado"
            title="Cambiar estudiante"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-texto-secundario)]" />
          <input
            ref={inputRef}
            type="text"
            className={unirClases(
              "h-10 w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)] pl-9 pr-3 text-sm text-[var(--color-texto)] outline-none transition placeholder:text-[var(--color-texto-secundario)] focus:border-[var(--color-borde-fuerte)]"
            )}
            placeholder="Buscar por nombre, apellido, CI, correo o teléfono..."
            value={consulta}
            onChange={(evento) => {
              setConsulta(evento.target.value);
              setAbierto(true);
            }}
            onFocus={() => setAbierto(true)}
            autoComplete="off"
          />

          {mostrarResultados ? (
            <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-[var(--color-borde)] bg-[var(--color-panel)] shadow-[var(--sombra-panel)]">
              {!terminoSuficiente ? (
                <p className="px-3 py-3 text-xs text-[var(--color-texto-secundario)]">
                  Escribe al menos 2 caracteres para buscar.
                </p>
              ) : cargando ? (
                <div className="flex items-center gap-2 px-3 py-3 text-xs text-[var(--color-texto-secundario)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Buscando estudiantes...
                </div>
              ) : estudiantes.length > 0 ? (
                estudiantes.map((estudiante) => {
                  const nombre = `${estudiante.nombres} ${estudiante.apellidos}`.trim();
                  const identificador = estudiante.correo ?? estudiante.telefono;
                  return (
                    <button
                      key={estudiante.id}
                      type="button"
                      className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-[var(--color-panel-suave)]"
                      onMouseDown={(evento) => evento.preventDefault()}
                      onClick={() => seleccionar(estudiante)}
                    >
                      <span className="text-sm text-[var(--color-texto)]">{nombre}</span>
                      {identificador ? (
                        <span className="text-xs text-[var(--color-texto-secundario)]">
                          {identificador}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              ) : (
                <div className="grid gap-2 px-3 py-3">
                  <p className="text-xs text-[var(--color-texto-secundario)]">
                    No se encontraron estudiantes.
                  </p>
                  {onCrearNuevo ? (
                    <button
                      type="button"
                      className="inline-flex w-max items-center gap-1.5 text-xs font-medium text-[var(--color-primario)] hover:underline"
                      onMouseDown={(evento) => evento.preventDefault()}
                      onClick={() => {
                        setAbierto(false);
                        onCrearNuevo();
                      }}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Registrar nuevo estudiante
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {error ? <span className="text-xs text-[var(--color-peligro)]">{error}</span> : null}
    </div>
  );
}

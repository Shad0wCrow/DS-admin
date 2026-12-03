import { z } from "zod";

export const inscripcionSchema = z.object({
  estudiante_id: z.string().uuid("Selecciona un estudiante."),
  tanda_id: z.string().uuid("Selecciona una tanda."),
  cursos_ids: z.array(z.string().uuid()).min(1, "Selecciona al menos un curso."),
  monto_pagado: z.number().positive("El monto pagado debe ser mayor a cero."),
  comprobante_url: z.string().nullable().optional()
});

export type InscripcionValores = z.infer<typeof inscripcionSchema>;

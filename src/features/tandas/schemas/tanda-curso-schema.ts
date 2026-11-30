import { z } from "zod";

export const tandaAsignacionSchema = z.object({
  curso_id: z.string().uuid("Selecciona un curso."),
  docente_id: z
    .string()
    .uuid("Selecciona un docente.")
    .or(z.literal(""))
});

export type TandaAsignacionValores = z.infer<typeof tandaAsignacionSchema>;

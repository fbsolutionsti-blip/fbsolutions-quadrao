import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireChefe } from "@/server/auth";
import { db, schema } from "@/server/db";
import { LABEL_COLORS } from "@/lib/colors";
import { api, body, found } from "@/server/http";

export const PATCH = api(async (req: Request, ctx: RouteContext<"/api/labels/[id]">) => {
  await requireChefe();
  const patch = await body(
    req,
    z.object({
      name: z.string().trim().min(1).max(40).optional(),
      color: z
        .string()
        .refine((c) => LABEL_COLORS.includes(c), "Cor fora da paleta")
        .optional(),
    }),
  );
  if (!Object.keys(patch).length) return { ok: true };
  const [row] = await db()
    .update(schema.labels)
    .set(patch)
    .where(eq(schema.labels.id, (await ctx.params).id))
    .returning();
  found(row, "Etiqueta");
});

/** Excluir tira a etiqueta de todas as tarefas (cascade em card_labels). */
export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/labels/[id]">) => {
  await requireChefe();
  const [row] = await db()
    .delete(schema.labels)
    .where(eq(schema.labels.id, (await ctx.params).id))
    .returning();
  found(row, "Etiqueta");
});

import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireChefe } from "@/server/auth";
import { db, schema } from "@/server/db";
import { COMPANY_COLORS } from "@/lib/colors";
import { api, body, found } from "@/server/http";
import { assertCompanyColorFree, assertCompanyNameFree } from "@/server/service";

export const PATCH = api(async (req: Request, ctx: RouteContext<"/api/companies/[id]">) => {
  await requireChefe();
  const patch = await body(
    req,
    z.object({
      name: z.string().trim().min(1).max(80).optional(),
      color: z
        .string()
        .refine((c) => COMPANY_COLORS.includes(c), "Cor fora da paleta")
        .optional(),
      position: z.number().finite().optional(), // ordem da coluna no quadro
    }),
  );
  if (!Object.keys(patch).length) return { ok: true };
  const id = (await ctx.params).id;
  if (patch.name) await assertCompanyNameFree(patch.name, id);
  if (patch.color) await assertCompanyColorFree(patch.color, id);
  const [row] = await db().update(schema.companies).set(patch).where(eq(schema.companies.id, id)).returning();
  found(row, "Empresa");
});

/** Excluir tira a empresa das tarefas (ficam sem cliente), pelo ON DELETE SET NULL. */
export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/companies/[id]">) => {
  await requireChefe();
  const [row] = await db()
    .delete(schema.companies)
    .where(eq(schema.companies.id, (await ctx.params).id))
    .returning();
  found(row, "Empresa");
});

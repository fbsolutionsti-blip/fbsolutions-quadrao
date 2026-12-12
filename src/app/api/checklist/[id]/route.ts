import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body, found } from "@/server/http";

export const PATCH = api(async (req: Request, ctx: RouteContext<"/api/checklist/[id]">) => {
  await requireUser();
  const patch = await body(
    req,
    z.object({ text: z.string().trim().min(1).max(300).optional(), done: z.boolean().optional() }),
  );
  if (!Object.keys(patch).length) return { ok: true };
  const [row] = await db()
    .update(schema.checklistItems)
    .set(patch)
    .where(eq(schema.checklistItems.id, (await ctx.params).id))
    .returning();
  return { item: found(row, "Item") };
});

export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/checklist/[id]">) => {
  await requireUser();
  found(
    (
      await db()
        .delete(schema.checklistItems)
        .where(eq(schema.checklistItems.id, (await ctx.params).id))
        .returning()
    )[0],
    "Item",
  );
});

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body, found } from "@/server/http";

export const POST = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]/labels">) => {
  await requireUser();
  const { labelId } = await body(req, z.object({ labelId: z.string().uuid() }));
  found((await db().select().from(schema.labels).where(eq(schema.labels.id, labelId)))[0], "Etiqueta");
  await db()
    .insert(schema.cardLabels)
    .values({ cardId: (await ctx.params).id, labelId })
    .onConflictDoNothing();
  return Response.json({ ok: true }, { status: 201 });
});

export const DELETE = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]/labels">) => {
  await requireUser();
  const { labelId } = await body(req, z.object({ labelId: z.string().uuid() }));
  await db()
    .delete(schema.cardLabels)
    .where(and(eq(schema.cardLabels.cardId, (await ctx.params).id), eq(schema.cardLabels.labelId, labelId)));
});

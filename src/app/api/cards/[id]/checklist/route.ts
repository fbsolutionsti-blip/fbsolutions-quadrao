import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body } from "@/server/http";
import { GAP } from "@/server/positions";

export const POST = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]/checklist">) => {
  await requireUser();
  const cardId = (await ctx.params).id;
  const { text } = await body(req, z.object({ text: z.string().trim().min(1).max(300) }));
  const [{ last }] = await db()
    .select({ last: max(schema.checklistItems.position) })
    .from(schema.checklistItems)
    .where(eq(schema.checklistItems.cardId, cardId));
  const [row] = await db()
    .insert(schema.checklistItems)
    .values({ cardId, text, position: (last ?? 0) + GAP })
    .returning();
  return Response.json({ item: row }, { status: 201 });
});

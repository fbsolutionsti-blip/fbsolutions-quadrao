import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body, found } from "@/server/http";
import { getBoard } from "@/server/service";

export const GET = api(async (_req: Request, ctx: RouteContext<"/api/boards/[id]">) => {
  await requireUser();
  return { board: await getBoard((await ctx.params).id) };
});

export const PATCH = api(async (req: Request, ctx: RouteContext<"/api/boards/[id]">) => {
  await requireUser();
  const { title } = await body(req, z.object({ title: z.string().trim().min(1).max(100) }));
  const [row] = await db()
    .update(schema.boards)
    .set({ title })
    .where(eq(schema.boards.id, (await ctx.params).id))
    .returning();
  return { board: found(row, "Quadro") };
});

export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/boards/[id]">) => {
  await requireUser();
  const [row] = await db()
    .delete(schema.boards)
    .where(eq(schema.boards.id, (await ctx.params).id))
    .returning();
  found(row, "Quadro");
});

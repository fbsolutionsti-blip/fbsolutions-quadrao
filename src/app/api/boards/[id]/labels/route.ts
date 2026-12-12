import { z } from "zod";
import { requireChefe } from "@/server/auth";
import { db, schema } from "@/server/db";
import { LABEL_COLORS } from "@/lib/colors";
import { api, body } from "@/server/http";

export const POST = api(async (req: Request, ctx: RouteContext<"/api/boards/[id]/labels">) => {
  await requireChefe();
  const input = await body(
    req,
    z.object({
      name: z.string().trim().min(1).max(40),
      color: z.string().refine((c) => LABEL_COLORS.includes(c), "Cor fora da paleta"),
    }),
  );
  const [row] = await db()
    .insert(schema.labels)
    .values({ ...input, boardId: (await ctx.params).id })
    .returning();
  return Response.json({ label: row }, { status: 201 });
});

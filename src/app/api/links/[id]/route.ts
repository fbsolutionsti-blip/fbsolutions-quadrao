import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, found } from "@/server/http";

export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/links/[id]">) => {
  await requireUser();
  found(
    (
      await db()
        .delete(schema.links)
        .where(eq(schema.links.id, (await ctx.params).id))
        .returning()
    )[0],
    "Link",
  );
});

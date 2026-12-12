import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, found } from "@/server/http";
import { deleteCardFile } from "@/server/storage";

export const DELETE = api(async (_req: Request, ctx: RouteContext<"/api/files/[id]">) => {
  await requireUser();
  const row = found(
    (
      await db()
        .delete(schema.files)
        .where(eq(schema.files.id, (await ctx.params).id))
        .returning()
    )[0],
    "Arquivo",
  );
  await deleteCardFile(row.url).catch(() => undefined); // registro já saiu do banco; sobra de arquivo não quebra o fluxo
});

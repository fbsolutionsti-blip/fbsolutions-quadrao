import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, found, HttpError } from "@/server/http";
import { downloadCardFile } from "@/server/storage";

/** Arquivos são privados no Supabase Storage: só quem está logado baixa, passando por aqui. */
export const GET = api(async (_req: Request, ctx: RouteContext<"/api/files/[id]/download">) => {
  await requireUser();
  const row = found(
    (
      await db()
        .select()
        .from(schema.files)
        .where(eq(schema.files.id, (await ctx.params).id))
    )[0],
    "Arquivo",
  );
  const blob = await downloadCardFile(row.url).catch(() => null);
  if (!blob) throw new HttpError(404, "Arquivo não encontrado no armazenamento");
  return new Response(blob.stream(), {
    headers: {
      "Content-Type": row.type,
      // Sempre baixar (nunca abrir inline) e sem adivinhar o tipo: um .html enviado não roda no nosso domínio.
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});

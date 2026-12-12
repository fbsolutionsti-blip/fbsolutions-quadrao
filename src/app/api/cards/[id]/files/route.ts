import { eq } from "drizzle-orm";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, found, HttpError } from "@/server/http";
import { uploadCardFile } from "@/server/storage";

const MAX_BYTES = 10 * 1024 * 1024;
const BLOCKED = /\.(exe|bat|cmd|com|msi|scr|ps1|sh|js|jar|vbs|dll|apk|app|lnk|reg)$/i;

export const POST = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]/files">) => {
  await requireUser();
  const cardId = (await ctx.params).id;
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !file.size) throw new HttpError(400, "Envie um arquivo no campo 'file'");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Arquivo maior que 10 MB");
  if (BLOCKED.test(file.name)) throw new HttpError(400, "Tipo de arquivo não permitido");

  found(
    (await db().select({ id: schema.cards.id }).from(schema.cards).where(eq(schema.cards.id, cardId)))[0],
    "Cartão",
  );
  const path = await uploadCardFile(cardId, file).catch(() => {
    throw new HttpError(503, "Armazenamento de arquivos indisponível");
  });
  const [row] = await db()
    .insert(schema.files)
    .values({ cardId, name: file.name, type: file.type || "application/octet-stream", size: file.size, url: path })
    .returning();
  return Response.json({ file: row }, { status: 201 });
});

import { z } from "zod";
import { requireUser } from "@/server/auth";
import { db, schema } from "@/server/db";
import { api, body } from "@/server/http";

// Só http(s): evita javascript: e afins renderizados como link no front.
const httpUrl = z
  .string()
  .url()
  .max(2000)
  .refine((u) => /^https?:\/\//i.test(u), "Use um link http ou https");

export const POST = api(async (req: Request, ctx: RouteContext<"/api/cards/[id]/links">) => {
  await requireUser();
  const { url, title } = await body(req, z.object({ url: httpUrl, title: z.string().trim().max(200).default("") }));
  const [row] = await db()
    .insert(schema.links)
    .values({ cardId: (await ctx.params).id, url, title })
    .returning();
  return Response.json({ link: row }, { status: 201 });
});

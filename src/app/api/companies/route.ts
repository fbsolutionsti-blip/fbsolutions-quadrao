import { z } from "zod";
import { requireChefe } from "@/server/auth";
import { db, schema } from "@/server/db";
import { pickCompanyColor } from "@/lib/colors";
import { api, body, HttpError } from "@/server/http";
import { GAP } from "@/server/positions";
import { assertCompanyNameFree } from "@/server/service";

export const POST = api(async (req: Request) => {
  await requireChefe();
  const { name } = await body(req, z.object({ name: z.string().trim().min(1).max(80) }));
  await assertCompanyNameFree(name);
  const used = await db()
    .select({ color: schema.companies.color, position: schema.companies.position })
    .from(schema.companies);
  const color = pickCompanyColor(used.map((u) => u.color));
  const position = Math.max(0, ...used.map((u) => u.position)) + GAP; // coluna nova entra no fim
  const [row] = await db().insert(schema.companies).values({ name, color, position }).onConflictDoNothing().returning();
  if (!row) throw new HttpError(409, "Já existe uma empresa com esse nome");
  return Response.json(
    { company: { id: row.id, name: row.name, color: row.color, position: row.position } },
    { status: 201 },
  );
});

import { z } from "zod";
import { requireUser } from "@/server/auth";
import { api, body } from "@/server/http";
import { createBoard, listBoards } from "@/server/service";

export const GET = api(async () => {
  await requireUser();
  return { boards: await listBoards() };
});

export const POST = api(async (req: Request) => {
  await requireUser();
  const { title } = await body(req, z.object({ title: z.string().trim().min(1).max(100) }));
  return Response.json({ board: await createBoard(title) }, { status: 201 });
});

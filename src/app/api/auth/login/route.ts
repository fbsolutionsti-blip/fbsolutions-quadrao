import { z } from "zod";
import { login } from "@/server/auth";
import { api, body } from "@/server/http";

export const POST = api(async (req: Request) => {
  const { email, password } = await body(req, z.object({ email: z.string().email(), password: z.string().min(1) }));
  return { user: await login(email, password) };
});

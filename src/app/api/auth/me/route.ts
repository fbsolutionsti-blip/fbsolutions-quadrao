import { requireUser } from "@/server/auth";
import { api } from "@/server/http";
import { listUsers } from "@/server/service";

export const GET = api(async () => ({ user: await requireUser(), users: await listUsers() }));

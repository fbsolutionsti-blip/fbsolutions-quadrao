import { logout } from "@/server/auth";
import { api } from "@/server/http";

export const POST = api(async () => {
  await logout();
});

import { requireUser } from "@/server/auth";
import { api } from "@/server/http";
import { getMainBoard, purgeExpiredDone } from "@/server/service";

export const GET = api(async () => {
  await requireUser();
  await purgeExpiredDone();
  return { board: await getMainBoard() };
});

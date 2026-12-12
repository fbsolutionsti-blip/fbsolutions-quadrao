import { z } from "zod";
import { requireUser } from "@/server/auth";
import { api, body, HttpError } from "@/server/http";
import { polishText } from "@/server/voice";

/** Recebe a fala transcrita e devolve o texto redigido. Não salva: o cliente grava na descrição. */
export const POST = api(async (req: Request) => {
  await requireUser();
  const { text, cardTitle } = await body(
    req,
    z.object({ text: z.string().trim().min(2).max(10000), cardTitle: z.string().max(200).default("") }),
  );
  try {
    return { text: await polishText(text, cardTitle) };
  } catch {
    // O cliente mantém o texto falado sem redação.
    throw new HttpError(502, "Não consegui redigir agora. O texto falado foi mantido como está.");
  }
});

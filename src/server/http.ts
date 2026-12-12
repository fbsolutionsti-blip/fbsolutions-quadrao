import { ZodError, type ZodType } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Envolve um handler: converte erros conhecidos em JSON, sem vazar detalhes internos. */
export function api<A extends unknown[]>(fn: (...args: A) => Promise<unknown>) {
  return async (...args: A): Promise<Response> => {
    try {
      const result = await fn(...args);
      return result instanceof Response ? result : Response.json(result ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return Response.json({ error: "Dados inválidos", issues: e.issues }, { status: 400 });
      // No build o Next prerenderiza GETs e aborta de propósito ao ler cookies; deixar passar.
      if (process.env.NEXT_PHASE === "phase-production-build") throw e;
      console.error("erro não tratado:", e instanceof Error ? e.message : "desconhecido");
      return Response.json({ error: "Erro interno" }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => {
    throw new HttpError(400, "JSON inválido");
  });
  return schema.parse(json);
}

export const found = <T>(row: T | undefined, what = "Item"): T => {
  if (!row) throw new HttpError(404, `${what} não encontrado`);
  return row;
};

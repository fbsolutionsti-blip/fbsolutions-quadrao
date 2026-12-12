import { describe, expect, it } from "vitest";
import { positionBetween } from "./positions";
import { cleanOutput, polishText } from "./voice";

describe("positionBetween", () => {
  it("lista vazia, pontas e meio", () => {
    expect(positionBetween(null, null)).toBe(1024);
    expect(positionBetween(2048, null)).toBe(3072);
    expect(positionBetween(null, 1024)).toBe(512);
    expect(positionBetween(1024, 2048)).toBe(1536);
  });
});

describe("cleanOutput", () => {
  it("tira cerca de código e aspas em volta", () => {
    expect(cleanOutput("```text\nEnviar a proposta até sexta.\n```")).toBe("Enviar a proposta até sexta.");
    expect(cleanOutput('"Ligar para o fornecedor."')).toBe("Ligar para o fornecedor.");
  });
  it("recusa resposta vazia", () => {
    expect(() => cleanOutput("   ")).toThrow();
  });
});

describe("polishText", () => {
  it("manda a fala como mensagem do usuário e o título no system", async () => {
    let seen = { system: "", user: "" };
    const out = await polishText(
      "é tipo enviar a proposta né até sexta",
      "Proposta do cliente",
      async (system, user) => {
        seen = { system, user };
        return "Enviar a proposta até sexta.";
      },
    );
    expect(out).toBe("Enviar a proposta até sexta.");
    expect(seen.user).toBe("é tipo enviar a proposta né até sexta");
    expect(seen.system).toContain("Proposta do cliente");
  });
});

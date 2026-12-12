import { describe, expect, it } from "vitest";
import { dropPosition, section } from "./board";
import type { Card } from "./types";

const c = (id: string, position: number, extra: Partial<Card> = {}) =>
  ({ id, position, companyId: "a", status: "todo", ...extra }) as Card;

describe("section", () => {
  it("filtra por cliente e status e ordena pela posição", () => {
    const cards = [c("1", 3), c("2", 1), c("3", 2, { status: "done" }), c("4", 0, { companyId: null })];
    expect(section(cards, "a", "todo").map((x) => x.id)).toEqual(["2", "1"]);
    expect(section(cards, null, "todo").map((x) => x.id)).toEqual(["4"]);
  });
});

describe("dropPosition", () => {
  const list = [c("a", 1024), c("b", 2048), c("c", 3072)];
  it("antes de um cartão fica entre ele e o anterior", () => {
    expect(dropPosition(list, "x", "b", false)).toBe(1536);
  });
  it("depois de um cartão fica entre ele e o próximo", () => {
    expect(dropPosition(list, "x", "b", true)).toBe(2560);
  });
  it("no topo e no fim", () => {
    expect(dropPosition(list, "x", "a", false)).toBe(0);
    expect(dropPosition(list, "x", null, false)).toBe(4096);
  });
  it("descer o próprio cartão ignora a posição antiga", () => {
    expect(dropPosition(list, "a", "b", true)).toBe(2560);
  });
  it("seção vazia", () => {
    expect(dropPosition([], "x", null, false)).toBe(1024);
  });
});

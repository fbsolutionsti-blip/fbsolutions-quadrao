import { describe, expect, it } from "vitest";
import { COMPANY_COLORS, LABEL_COLORS, pickCompanyColor } from "./colors";

describe("cores", () => {
  it("cliente e etiqueta não dividem nenhuma cor (8 de cliente, 10 de etiqueta)", () => {
    expect(COMPANY_COLORS).toHaveLength(8);
    expect(LABEL_COLORS).toHaveLength(10);
    expect(COMPANY_COLORS.filter((c) => LABEL_COLORS.includes(c))).toEqual([]);
  });
  it("cliente novo pega uma das 8 livres, nunca a de outro cliente", () => {
    const used = COMPANY_COLORS.slice(0, 7);
    for (let i = 0; i < 20; i++) expect(pickCompanyColor(used)).toBe(COMPANY_COLORS[7]);
  });
  it("com as 8 em uso, gera uma cor extra que não é de cliente nem de etiqueta", () => {
    for (let i = 0; i < 20; i++) {
      const c = pickCompanyColor(COMPANY_COLORS);
      expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect([...COMPANY_COLORS, ...LABEL_COLORS]).not.toContain(c);
    }
  });
});

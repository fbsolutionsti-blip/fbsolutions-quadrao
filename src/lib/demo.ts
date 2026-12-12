// Modo demonstração (NEXT_PUBLIC_DEMO=1): a API inteira roda na memória do navegador, para iterar no design
// sem Neon nem chaves. Recarregar a página volta aos dados de exemplo. Nunca ligado em produção.
import { pickCompanyColor } from "./colors";
import type { Board, Card, CardStatus, Company, Label, Me, User, Week } from "./types";

const GAP = 1024;
const id = () => crypto.randomUUID();
const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("sv");
};

const users: User[] = [
  { id: "u-dev", name: "Fabrício Silva", role: "dev" },
  { id: "u-chefe", name: "Marcos Lima", role: "chefe" },
];
const me: User = users[1]; // entra como o chefe

const card = (title: string, position: number, extra: Partial<Card> = {}): Card => ({
  id: id(),
  title,
  description: "",
  companyId: null,
  status: "todo",
  assigneeId: null,
  dueDate: null,
  position,
  createdAt: ago(1),
  completedAt: null,
  weekId: null,
  labels: [],
  checklist: [],
  links: [],
  files: [],
  ...extra,
});
const item = (text: string, done: boolean, i: number) => ({ id: id(), text, done, position: (i + 1) * GAP });

function seed(): Board & { weeks: Week[] } {
  const com: Label = { id: id(), name: "Comercial", color: "#4f46e5" };
  const fin: Label = { id: id(), name: "Financeiro", color: "#d97706" };
  const urg: Label = { id: id(), name: "Urgente", color: "#dc2626" };
  const padaria: Company = { id: id(), name: "Padaria Bom Pão", color: "#475569", position: GAP };
  const auto: Company = { id: id(), name: "Auto Peças Sul", color: "#0891b2", position: 2 * GAP };
  const costa: Company = { id: id(), name: "Escritório Costa", color: "#9333ea", position: 3 * GAP };
  const week: Week = { id: id(), closedAt: ago(5), closedBy: "u-chefe" };
  const cards: Card[] = [
    card("Enviar proposta ao cliente", GAP, {
      assigneeId: "u-dev",
      dueDate: day(-2),
      labels: [com, urg],
      companyId: padaria.id,
      description: "Proposta com os três pacotes e prazo de entrega.",
      checklist: [item("Revisar valores", true, 0), item("Gerar PDF", false, 1), item("Enviar por e-mail", false, 2)],
      links: [{ id: id(), url: "https://exemplo.com/modelo", title: "Modelo de proposta" }],
    }),
    card("Atualizar cadastro de clientes", GAP, {
      assigneeId: "u-chefe",
      dueDate: day(6),
      companyId: padaria.id,
      status: "doing",
    }),
    card("Reunião de alinhamento", GAP, {
      dueDate: day(-5),
      assigneeId: "u-chefe",
      companyId: padaria.id,
      status: "done",
      createdAt: ago(9),
    }),
    card("Ligar para o fornecedor", GAP, { assigneeId: "u-chefe", dueDate: day(3), labels: [com], companyId: auto.id }),
    card("Conferir pedido de peças", 2 * GAP, { companyId: auto.id, status: "done", assigneeId: "u-dev" }),
    card("Fechar planilha de custos", GAP, {
      assigneeId: "u-dev",
      dueDate: day(12),
      labels: [fin],
      companyId: costa.id,
      status: "doing",
      checklist: [item("Lançar notas de novembro", true, 0), item("Conferir com o contador", false, 1)],
    }),
    card("Organizar arquivos do contrato", GAP, {
      files: [{ id: id(), name: "contrato-v2.pdf", type: "application/pdf", size: 350000, url: "#" }],
    }),
    // Já concluídas: fora do quadro, no Histórico (uma aguardando fechamento, duas numa semana fechada).
    card("Emitir nota fiscal de novembro", 9 * GAP, {
      companyId: padaria.id,
      status: "done",
      assigneeId: "u-dev",
      createdAt: ago(6),
      completedAt: ago(2),
    }),
    card("Renovar contrato anual", 9 * GAP, {
      companyId: auto.id,
      status: "done",
      assigneeId: "u-chefe",
      labels: [com],
      createdAt: ago(40),
      completedAt: ago(6),
      weekId: week.id,
    }),
    card("Pesquisa de satisfação", 9 * GAP, {
      status: "done",
      createdAt: ago(20),
      completedAt: ago(7),
      weekId: week.id,
    }),
  ];
  return {
    id: "b-demo",
    title: "Tarefas",
    cards,
    labels: [com, fin, urg],
    companies: [padaria, auto, costa],
    weeks: [week],
  };
}

const board = seed();
const archived = new Map<string, Card>();
const findCard = (cid: string) => board.cards.find((c) => c.id === cid);
const last = (xs: { position: number }[]) => Math.max(0, ...xs.map((x) => x.position));
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
const withLabels = (c: Card): Card => {
  const labelById = new Map(board.labels.map((l) => [l.id, l]));
  return { ...c, labels: c.labels.flatMap((l) => labelById.get(l.id) ?? []) };
};

/** O quadro como a API devolve: etiquetas dos cartões sempre iguais às cadastradas (nome e cor atuais). */
const view = (): Board => ({
  id: board.id,
  title: board.title,
  labels: [...board.labels].sort(byName),
  companies: [...board.companies].sort((a, b) => a.position - b.position || byName(a, b)),
  cards: board.cards
    .filter((c) => !c.completedAt)
    .sort((a, b) => a.position - b.position)
    .map(withLabels),
});

/** Mock da redação: só arruma espaços, maiúscula e ponto final. A IA de verdade corrige muito mais. */
const fakePolish = (text: string) => {
  const t = text.trim().replace(/\s+/g, " ");
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`;
};

type Body = Record<string, unknown>;
const ok = { ok: true };

function route(method: string, path: string, b: Body, form?: FormData): unknown {
  let m: RegExpMatchArray | null;
  if (path === "/api/auth/me") return { user: me, users } satisfies Me;
  if (path.startsWith("/api/auth/")) return ok;
  if (path === "/api/board") return { board: view() };
  if (path === "/api/done") {
    return {
      cards: board.cards
        .filter((c) => c.completedAt)
        .map(withLabels)
        .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!)),
      weeks: [...board.weeks].sort((a, b) => b.closedAt.localeCompare(a.closedAt)),
    };
  }
  if (path === "/api/voice/polish") return { text: fakePolish(String(b.text)) };

  // Configurações: empresas (as colunas) e etiquetas.
  if (path === "/api/companies") {
    const name = String(b.name).trim();
    if (board.companies.some((c) => c.name.toLowerCase() === name.toLowerCase()))
      throw new Error("Já existe uma empresa com esse nome");
    const color = pickCompanyColor(board.companies.map((c) => c.color));
    const company = { id: id(), name, color, position: last(board.companies) + GAP };
    board.companies.push(company);
    return { company };
  }
  if ((m = path.match(/^\/api\/companies\/([^/]+)$/))) {
    const cid = m[1];
    if (method === "DELETE") {
      board.companies = board.companies.filter((c) => c.id !== cid);
      board.cards.forEach((c) => c.companyId === cid && (c.companyId = null));
    } else {
      const company = board.companies.find((c) => c.id === cid)!;
      if (typeof b.name === "string") {
        const name = b.name.trim();
        if (board.companies.some((c) => c.id !== cid && c.name.toLowerCase() === name.toLowerCase()))
          throw new Error("Já existe uma empresa com esse nome");
        company.name = name;
      }
      if (typeof b.color === "string") {
        const other = board.companies.find((c) => c.id !== cid && c.color === b.color);
        if (other) throw new Error(`Essa cor já é do cliente "${other.name}"`);
        company.color = b.color;
      }
      if (typeof b.position === "number") company.position = b.position;
    }
    return ok;
  }
  if (/^\/api\/boards\/[^/]+\/labels$/.test(path)) {
    const label = { id: id(), name: String(b.name).trim(), color: String(b.color) };
    board.labels.push(label);
    return { label };
  }
  if ((m = path.match(/^\/api\/labels\/([^/]+)$/))) {
    const lid = m[1];
    if (method === "DELETE") board.labels = board.labels.filter((l) => l.id !== lid);
    else
      Object.assign(
        board.labels.find((l) => l.id === lid)!,
        b,
      );
    return ok;
  }

  // Tarefas e semanas.
  if (path === "/api/cards") {
    const companyId = (b.companyId as string | null) ?? null;
    const status = (b.status as CardStatus) ?? "todo";
    const created = card(
      String(b.title),
      last(board.cards.filter((c) => c.companyId === companyId && c.status === status && !c.completedAt)) + GAP,
      { companyId, status, assigneeId: (b.assigneeId as string | null) ?? null },
    );
    board.cards.push(created);
    return { card: created };
  }
  if (path === "/api/weeks") {
    const ids = (b.cardIds as string[]) ?? [];
    const picked = board.cards.filter((c) => ids.includes(c.id) && c.status === "done" && !c.completedAt);
    const waiting = board.cards.filter((c) => c.completedAt && !c.weekId);
    if (!picked.length && !waiting.length) throw new Error("Nenhuma tarefa para fechar nesta semana");
    const week: Week = { id: id(), closedAt: new Date().toISOString(), closedBy: me.id };
    board.weeks.push(week);
    picked.forEach((c) => Object.assign(c, { completedAt: week.closedAt, weekId: week.id }));
    waiting.forEach((c) => (c.weekId = week.id));
    return { week, count: picked.length + waiting.length };
  }
  if ((m = path.match(/^\/api\/cards\/([^/]+)$/))) {
    if (b.archived === false && archived.has(m[1])) {
      // Desfazer exclusão: volta para o mesmo lugar.
      board.cards.push(archived.get(m[1])!);
      archived.delete(m[1]);
      return ok;
    }
    const c = findCard(m[1]);
    if (!c) throw new Error("Tarefa não encontrada");
    if (method === "DELETE" || b.archived) {
      board.cards = board.cards.filter((x) => x.id !== c.id);
      if (b.archived) archived.set(c.id, c);
      return ok;
    }
    if (typeof b.completed === "boolean") {
      if (b.completed && c.status !== "done") throw new Error("Só dá para concluir tarefas em Feito");
      c.completedAt = b.completed ? new Date().toISOString() : null;
      c.weekId = null;
      return ok;
    }
    Object.assign(c, b);
    return ok;
  }
  if ((m = path.match(/^\/api\/cards\/([^/]+)\/(links|checklist|labels|files)$/))) {
    const c = findCard(m[1])!;
    if (m[2] === "links") c.links.push({ id: id(), url: String(b.url), title: String(b.title ?? "") });
    if (m[2] === "checklist") c.checklist.push(item(String(b.text), false, c.checklist.length));
    if (m[2] === "labels") {
      c.labels = c.labels.filter((l) => l.id !== b.labelId);
      const label = board.labels.find((l) => l.id === b.labelId);
      if (method === "POST" && label) c.labels.push(label);
    }
    if (m[2] === "files") {
      const f = form?.get("file");
      if (f instanceof File) c.files.push({ id: id(), name: f.name, type: f.type, size: f.size, url: "#" });
    }
    return ok;
  }
  if ((m = path.match(/^\/api\/(links|checklist|files)\/([^/]+)$/))) {
    for (const c of board.cards) {
      if (m[1] === "links") c.links = c.links.filter((x) => x.id !== m![2]);
      if (m[1] === "files") c.files = c.files.filter((x) => x.id !== m![2]);
      if (m[1] === "checklist") {
        if (method === "DELETE") c.checklist = c.checklist.filter((x) => x.id !== m![2]);
        else c.checklist.forEach((x) => x.id === m![2] && Object.assign(x, b));
      }
    }
    return ok;
  }
  throw new Error(`Demo: rota não prevista ${method} ${path}`);
}

export async function demoCall<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const form = init.body instanceof FormData ? init.body : undefined;
  await new Promise((r) => setTimeout(r, 60)); // latência mínima para a interface mostrar estados de carregamento
  // structuredClone: o SWR compara por valor, então nunca devolvemos o objeto vivo.
  return structuredClone(route(method, path, (init.json ?? {}) as Body, form)) as T;
}

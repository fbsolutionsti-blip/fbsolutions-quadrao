import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, max, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "./db";
import { found, HttpError } from "./http";
import { GAP } from "./positions";
import { deleteCardFile } from "./storage";

const { boards, cards, labels, cardLabels, checklistItems, links, files, users, companies, weeks } = schema;

export const STATUSES = ["todo", "doing", "done"] as const;

export const newCardSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).default(""),
  companyId: z.string().uuid().nullable().default(null),
  status: z.enum(STATUSES).default("todo"),
  assigneeId: z.string().uuid().nullable().default(null),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  labels: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  checklist: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
});
export type NewCard = z.infer<typeof newCardSchema>;

export const listUsers = () => db().select({ id: users.id, name: users.name, role: users.role }).from(users);

export const listBoards = () => db().select().from(boards).orderBy(asc(boards.createdAt));

export async function createBoard(title: string) {
  const [board] = await db().insert(boards).values({ title }).returning();
  return board;
}

/** O sistema usa um quadro só: o mais antigo, criado na primeira visita. */
export async function mainBoardId() {
  const [first] = await db().select({ id: boards.id }).from(boards).orderBy(asc(boards.createdAt)).limit(1);
  return (first ?? (await createBoard("Tarefas"))).id;
}

export async function getMainBoard(mode: "board" | "done" = "board") {
  return getBoard(await mainBoardId(), mode);
}

/** Apaga de vez as concluídas há mais de 2 meses, com os arquivos no Storage. Roda ao abrir o quadro. */
export async function purgeExpiredDone() {
  const old = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(lt(cards.completedAt, sql`now() - interval '2 months'`));
  if (!old.length) return;
  const ids = old.map((o) => o.id);
  const blobs = await db().select({ url: files.url }).from(files).where(inArray(files.cardId, ids));
  await db().delete(cards).where(inArray(cards.id, ids)); // checklist, links, etiquetas e arquivos vão junto (cascade)
  await Promise.all(blobs.map((b) => deleteCardFile(b.url).catch(() => undefined)));
  // Semana que ficou sem nenhuma tarefa também sai do histórico.
  await db()
    .delete(weeks)
    .where(sql`not exists (select 1 from ${cards} where ${cards.weekId} = ${weeks.id})`);
}

/**
 * Quadro completo: empresas (as colunas, na ordem do chefe), cartões, etiquetas, checklist, links e arquivos.
 * `done` traz só as concluídas (mais recente primeiro); o padrão traz só as que estão no quadro.
 */
export async function getBoard(boardId: string, mode: "board" | "done" = "board") {
  const board = found((await db().select().from(boards).where(eq(boards.id, boardId)))[0], "Quadro");
  const cardRows = await db()
    .select()
    .from(cards)
    .where(and(eq(cards.archived, false), mode === "done" ? isNotNull(cards.completedAt) : isNull(cards.completedAt)))
    .orderBy(mode === "done" ? desc(cards.completedAt) : asc(cards.position));
  const ids = cardRows.map((c) => c.id);
  const by =
    <T extends { cardId: string }>(rows: T[]) =>
    (id: string) =>
      rows.filter((r) => r.cardId === id);
  const [labs, comps] = await Promise.all([
    db().select().from(labels).where(eq(labels.boardId, boardId)).orderBy(asc(labels.name)),
    db()
      .select({ id: companies.id, name: companies.name, color: companies.color, position: companies.position })
      .from(companies)
      .orderBy(asc(companies.position), asc(companies.name)),
  ]);
  const [lab, check, lnk, fil] = ids.length
    ? await Promise.all([
        db().select().from(cardLabels).where(inArray(cardLabels.cardId, ids)),
        db()
          .select()
          .from(checklistItems)
          .where(inArray(checklistItems.cardId, ids))
          .orderBy(asc(checklistItems.position)),
        db().select().from(links).where(inArray(links.cardId, ids)),
        db().select().from(files).where(inArray(files.cardId, ids)),
      ])
    : [[], [], [], []];
  const labelsOf = by(lab as { cardId: string; labelId: string }[]);
  const checkOf = by(check as (typeof checklistItems.$inferSelect)[]);
  const linksOf = by(lnk as (typeof links.$inferSelect)[]);
  const filesOf = by(fil as (typeof files.$inferSelect)[]);
  const labelById = new Map(labs.map((l) => [l.id, l]));
  return {
    ...board,
    labels: labs.map(({ id, name, color }) => ({ id, name, color })),
    companies: comps,
    cards: cardRows.map((c) => ({
      ...c,
      labels: labelsOf(c.id).map((l) => labelById.get(l.labelId)!),
      checklist: checkOf(c.id),
      links: linksOf(c.id),
      files: filesOf(c.id),
    })),
  };
}

/** Cria a tarefa no fim da seção (cliente + status) dela. */
export async function createCard(input: NewCard) {
  if (input.companyId)
    found((await db().select().from(companies).where(eq(companies.id, input.companyId)))[0], "Cliente");
  const [{ last }] = await db()
    .select({ last: max(cards.position) })
    .from(cards)
    .where(
      and(
        input.companyId ? eq(cards.companyId, input.companyId) : isNull(cards.companyId),
        eq(cards.status, input.status),
        isNull(cards.completedAt),
      ),
    );
  const { labels: labelNames, checklist, ...fields } = input;
  const [card] = await db()
    .insert(cards)
    .values({ ...fields, position: (last ?? 0) + GAP })
    .returning();

  await attachLabels(card.id, await mainBoardId(), labelNames);
  if (checklist.length) {
    await db()
      .insert(checklistItems)
      .values(checklist.map((text, i) => ({ cardId: card.id, text, position: (i + 1) * GAP })));
  }
  return card;
}

/** Liga etiquetas (por nome) ao cartão, criando no quadro as que não existem. */
export async function attachLabels(cardId: string, boardId: string, names: string[]) {
  if (!names.length) return;
  const existing = await db().select().from(labels).where(eq(labels.boardId, boardId));
  const byName = new Map(existing.map((l) => [l.name.toLowerCase(), l.id]));
  const missing = [...new Set(names.filter((n) => !byName.has(n.toLowerCase())))];
  if (missing.length) {
    const created = await db()
      .insert(labels)
      .values(missing.map((name) => ({ boardId, name })))
      .returning();
    created.forEach((l) => byName.set(l.name.toLowerCase(), l.id));
  }
  const labelIds = [...new Set(names.map((n) => byName.get(n.toLowerCase())!))];
  await db()
    .insert(cardLabels)
    .values(labelIds.map((labelId) => ({ cardId, labelId })))
    .onConflictDoNothing();
}

/** Recusa nome de empresa repetido, sem diferenciar maiúsculas ("Voltera" = "voltera"). */
export async function assertCompanyNameFree(name: string, exceptId?: string) {
  const [dup] = await db()
    .select({ id: companies.id })
    .from(companies)
    .where(sql`lower(${companies.name}) = lower(${name})`)
    .limit(1);
  if (dup && dup.id !== exceptId) throw new HttpError(409, "Já existe uma empresa com esse nome");
}

/** Cada cliente tem cor própria: recusa a cor que outro cliente já usa. */
export async function assertCompanyColorFree(color: string, exceptId: string) {
  const [c] = await db()
    .select({ id: companies.id, name: companies.name })
    .from(companies)
    .where(eq(companies.color, color))
    .limit(1);
  if (c && c.id !== exceptId) throw new HttpError(409, `Essa cor já é do cliente "${c.name}"`);
}

/**
 * Fecha a semana: conclui as tarefas escolhidas (só as que estão em Feito no quadro) e junta a elas as
 * concluídas avulsas que aguardavam fechamento. Sem nada para fechar, recusa (não cria semana vazia).
 */
export async function closeWeek(userId: string, cardIds: string[]) {
  const picked = cardIds.length
    ? await db()
        .select({ id: cards.id })
        .from(cards)
        .where(
          and(
            inArray(cards.id, cardIds),
            eq(cards.status, "done"),
            eq(cards.archived, false),
            isNull(cards.completedAt),
          ),
        )
    : [];
  const waiting = await db()
    .select({ id: cards.id })
    .from(cards)
    .where(and(isNotNull(cards.completedAt), isNull(cards.weekId), eq(cards.archived, false)));
  if (!picked.length && !waiting.length) throw new HttpError(409, "Nenhuma tarefa para fechar nesta semana");
  // shortcut: sem transação (neon-http); se a 2ª/3ª escrita falhar, a semana fica parcial e dá para fechar de novo.
  const [week] = await db().insert(weeks).values({ closedBy: userId }).returning();
  const now = new Date();
  if (picked.length)
    await db()
      .update(cards)
      .set({ completedAt: now, weekId: week.id })
      .where(
        inArray(
          cards.id,
          picked.map((p) => p.id),
        ),
      );
  if (waiting.length)
    await db()
      .update(cards)
      .set({ weekId: week.id })
      .where(
        inArray(
          cards.id,
          waiting.map((w) => w.id),
        ),
      );
  return { week, count: picked.length + waiting.length };
}

export const listWeeks = () =>
  db()
    .select({ id: weeks.id, closedAt: weeks.closedAt, closedBy: weeks.closedBy })
    .from(weeks)
    .orderBy(desc(weeks.closedAt));

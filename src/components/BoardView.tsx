"use client";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { memo, useCallback, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import useSWR from "swr";
import { call, errText, fetcher, today, useMe } from "@/lib/client";
import { dropPosition, section, STATUS } from "@/lib/board";
import type { Board, Card, CardStatus, Company, User, Week } from "@/lib/types";
import { CardModal } from "./CardModal";
import { CloseWeek } from "./CloseWeek";
import { Done } from "./Done";
import { Settings, type SettingsTab } from "./Settings";
import { Shell } from "./Shell";
import { Avatar, Icon, Toast, type ToastData } from "./ui";

type Due = "all" | "overdue" | "soon" | "none";
const ALL = "all";
const NONE = "none";
const soonLimit = () => {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toLocaleDateString("sv");
};

/** Estado do prazo. Tarefa em Feito não fica atrasada. */
function dueState(card: Card): "bad" | "warn" | null {
  if (!card.dueDate || card.status === "done") return null;
  if (card.dueDate < today()) return "bad";
  return card.dueDate <= soonLimit() ? "warn" : null;
}
const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Coluna do quadro = um cliente (ou "Sem cliente"). */
type Col = { key: string; companyId: string | null; name: string; color?: string };
const secId = (col: Col, status: CardStatus) => `sec:${col.key}:${status}`;
const colKey = (companyId: string | null) => companyId ?? NONE;

/** Solta sobre o cartão sob o ponteiro; fora de cartão, sobre a seção. */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const card = hits.find((h) => !String(h.id).startsWith("sec:"));
  return card ? [card] : hits.length ? hits : rectIntersection(args);
};

// Avisos do arrastar para leitor de tela, em português e sem ids internos.
const DRAG_HELP = "Arraste com o mouse. Pelo teclado, abra a tarefa com Enter e troque o Cliente ou o Status.";
const announcements: Announcements = {
  onDragStart: () => "Tarefa pega.",
  onDragOver: ({ over }) => (over ? "Sobre um novo lugar." : "Fora de uma seção."),
  onDragEnd: ({ over }) => (over ? "Tarefa solta." : "Tarefa solta fora do quadro; nada mudou."),
  onDragCancel: () => "Movimento cancelado.",
};

export function BoardView() {
  const { data: me } = useMe();
  const { data, error, mutate } = useSWR<{ board: Board }>("/api/board", fetcher);
  const { data: doneData, mutate: mutateDone } = useSWR<{ cards: Card[]; weeks: Week[] }>("/api/done", fetcher);
  const [showDone, setShowDone] = useState(false);
  const [showWeek, setShowWeek] = useState(false);
  const [openDoneId, setOpenDoneId] = useState<string | null>(null);
  const board = data?.board;
  const users = useMemo(() => me?.users ?? [], [me]);
  const isChefe = me?.user.role === "chefe";

  const [query, setQuery] = useState("");
  const [who, setWho] = useState(ALL); // all | none | userId
  const [company, setCompany] = useState(ALL); // all | none | companyId
  const [due, setDue] = useState<Due>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [settings, setSettings] = useState<SettingsTab | null>(null); // aba aberta, ou fechado
  const [dragId, setDragId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastId = useRef(0);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const notify = useCallback((t: Omit<ToastData, "id">) => setToast({ ...t, id: ++toastId.current }), []);
  const clearToast = useCallback(() => setToast(null), []);

  const cards = useMemo(() => board?.cards ?? [], [board]);
  const allCards = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const companies = useMemo(() => new Map((board?.companies ?? []).map((c) => [c.id, c])), [board]);
  // Colunas: os clientes na ordem do chefe; "Sem cliente" só quando há tarefa sem cliente (ou nenhum cliente).
  const cols = useMemo<Col[]>(() => {
    const list: Col[] = (board?.companies ?? []).map((c) => ({
      key: c.id,
      companyId: c.id,
      name: c.name,
      color: c.color,
    }));
    if (!list.length || cards.some((c) => !c.companyId || !companies.has(c.companyId)))
      list.push({ key: NONE, companyId: null, name: "Sem cliente" });
    return list;
  }, [board, cards, companies]);

  const counts = useMemo(() => {
    let overdue = 0,
      soon = 0;
    for (const c of cards) {
      const s = dueState(c);
      if (s === "bad") overdue++;
      if (s === "warn") soon++;
    }
    return { overdue, soon, total: cards.length };
  }, [cards]);

  // Filtro que aponta para algo apagado (empresa excluída) volta a "todos".
  const companyFilter = company === ALL || company === NONE || companies.has(company) ? company : ALL;
  const filtering = !!query.trim() || who !== ALL || companyFilter !== ALL || due !== "all";
  const shownCols = companyFilter === ALL ? cols : cols.filter((c) => c.key === companyFilter);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (c: Card) => {
      if (q) {
        const text = `${c.title} ${companies.get(c.companyId ?? "")?.name ?? ""} ${c.description} ${c.labels.map((l) => l.name).join(" ")}`;
        if (!text.toLowerCase().includes(q)) return false;
      }
      if (who === NONE ? c.assigneeId : who !== ALL && c.assigneeId !== who) return false;
      if (due === "overdue") return dueState(c) === "bad";
      if (due === "soon") return dueState(c) === "warn";
      if (due === "none") return !c.dueDate;
      return true;
    };
    // Tarefa de cliente apagado cai em "Sem cliente".
    const keyOf = (c: Card) => (c.companyId && companies.has(c.companyId) ? c.companyId : NONE);
    const out = new Map<string, Card[]>();
    for (const c of [...cards].sort((a, b) => a.position - b.position))
      if (match(c)) out.set(`${keyOf(c)}:${c.status}`, [...(out.get(`${keyOf(c)}:${c.status}`) ?? []), c]);
    return out;
  }, [cards, query, who, due, companies]);

  function clearFilters() {
    setQuery("");
    setWho(ALL);
    setCompany(ALL);
    setDue("all");
  }

  /** Executa uma mudança e recarrega; erro vira aviso no rodapé. */
  const run = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        await action();
      } catch (e) {
        notify({ text: errText(e), tone: "error" });
      }
      await mutate();
    },
    [mutate, notify],
  );

  /** Cria a tarefa em A fazer do cliente (com o responsável do filtro, para não sumir) e abre a janela dela. */
  async function addCard(col: Col) {
    try {
      const { card } = await call<{ card: { id: string } }>("/api/cards", {
        method: "POST",
        json: {
          title: "Nova tarefa",
          companyId: col.companyId,
          status: "todo",
          assigneeId: who !== ALL && who !== NONE ? who : null,
        },
      });
      await mutate();
      setNewId(card.id);
      setOpenId(card.id);
    } catch (e) {
      notify({ text: errText(e), tone: "error" });
    }
  }

  /** Concluir (só em Feito) tira do quadro e deixa aguardando o fechamento da semana; Reabrir devolve. */
  function setCompleted(card: Card, completed: boolean) {
    setOpenId(null);
    setOpenDoneId(null);
    const change = (done: boolean) =>
      run(async () => {
        await call(`/api/cards/${card.id}`, { method: "PATCH", json: { completed: done } });
        await mutateDone();
      });
    change(completed);
    notify({
      text: completed
        ? `"${card.title}" concluída; entra no próximo fechamento.`
        : `"${card.title}" voltou para Feito.`,
      action: { label: "Desfazer", run: () => change(!completed) },
    });
  }

  async function closeWeek(cardIds: string[]) {
    try {
      const { count } = await call<{ count: number }>("/api/weeks", { method: "POST", json: { cardIds } });
      await Promise.all([mutate(), mutateDone()]);
      notify({ text: `Semana fechada: ${plural(count, "tarefa", "tarefas")} no Histórico.` });
      return true;
    } catch (e) {
      notify({ text: errText(e), tone: "error" });
      return false;
    }
  }

  function deleteCard(card: Card) {
    setOpenId(null);
    setOpenDoneId(null);
    // Excluir = arquivar; o Desfazer devolve o cartão ao mesmo lugar.
    run(() => call(`/api/cards/${card.id}`, { method: "PATCH", json: { archived: true } }));
    notify({
      text: `Tarefa "${card.title}" excluída.`,
      action: {
        label: "Desfazer",
        run: () =>
          run(async () => {
            await call(`/api/cards/${card.id}`, { method: "PATCH", json: { archived: false } });
            await mutateDone();
          }),
      },
    });
    mutateDone();
  }

  /** Soltar: sobre um cartão fica antes ou depois dele (metade de cima/baixo); na seção vazia, no fim. */
  function onDragEnd(e: DragEndEvent) {
    setDragId(null);
    const card = allCards.get(String(e.active.id));
    if (!card || !e.over || !board) return;
    const overId = String(e.over.id);
    const overCard = allCards.get(overId);
    if (overCard?.id === card.id) return;
    let companyId: string | null, status: CardStatus;
    if (overCard) {
      companyId = overCard.companyId && companies.has(overCard.companyId) ? overCard.companyId : null;
      status = overCard.status;
    } else {
      const [, key, st] = overId.split(":");
      companyId = key === NONE ? null : key;
      status = st as CardStatus;
    }
    const rect = e.active.rect.current.translated;
    const after = !!(overCard && rect && rect.top + rect.height / 2 > e.over.rect.top + e.over.rect.height / 2);
    const position = dropPosition(section(cards, companyId, status), card.id, overCard?.id ?? null, after);

    const moved: Card = { ...card, companyId, status, position };
    const optimistic: Board = { ...board, cards: board.cards.map((c) => (c.id === card.id ? moved : c)) };
    mutate(
      async () => {
        await call(`/api/cards/${card.id}`, { method: "PATCH", json: { companyId, status, position } });
        return fetcher<{ board: Board }>("/api/board");
      },
      { optimisticData: { board: optimistic }, rollbackOnError: true, revalidate: false },
    ).catch((err) => notify({ text: errText(err), tone: "error" }));
  }

  if (error || !board) {
    return (
      <Shell>
        <div className="state">
          {error ? (
            <>
              <p className="error">{errText(error)}</p>
              <button className="btn" onClick={() => mutate()}>
                Tentar de novo
              </button>
            </>
          ) : (
            <p className="muted">Carregando tarefas...</p>
          )}
        </div>
      </Shell>
    );
  }

  const openCard = openId
    ? allCards.get(openId)
    : openDoneId
      ? doneData?.cards.find((c) => c.id === openDoneId)
      : undefined;
  const doneCount = doneData?.cards.length;
  const waiting = doneData?.cards.filter((c) => !c.weekId).length ?? 0;
  const dragging = dragId ? allCards.get(dragId) : undefined;
  const shown = shownCols.reduce(
    (n, col) => n + STATUS.reduce((m, st) => m + (visible.get(`${col.key}:${st.id}`)?.length ?? 0), 0),
    0,
  );
  const others = users.filter((u) => u.id !== me?.user.id);
  const draggingCo = dragging?.companyId ? companies.get(dragging.companyId) : undefined;

  return (
    <Shell
      title={board.title}
      actions={
        <>
          <button className="btn ghost" onClick={() => setShowWeek(true)}>
            <Icon name="check" /> Fechar semana
          </button>
          <button className="btn ghost" onClick={() => setShowDone(true)}>
            Histórico
            {doneCount ? <span className="tab-count">{doneCount}</span> : null}
          </button>
          {isChefe ? (
            <button className="btn ghost" onClick={() => setSettings("companies")}>
              <Icon name="settings" /> Configurações
            </button>
          ) : null}
        </>
      }
    >
      <main className="page">
        <div className="toolbar" role="search">
          <label className="search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Buscar tarefas"
              placeholder="Buscar tarefas"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <Filter label="Responsável" value={who} onChange={setWho}>
            <option value={ALL}>Todos</option>
            {me ? <option value={me.user.id}>Minhas tarefas</option> : null}
            {others.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
            <option value={NONE}>Sem responsável</option>
          </Filter>
          <Filter label="Cliente" value={companyFilter} onChange={setCompany}>
            <option value={ALL}>Todos</option>
            {board.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NONE}>Sem cliente</option>
          </Filter>
          <Filter label="Prazo" value={due} onChange={(v) => setDue(v as Due)}>
            <option value="all">Qualquer prazo</option>
            <option value="overdue">Atrasadas ({counts.overdue})</option>
            <option value="soon">Próximos 7 dias ({counts.soon})</option>
            <option value="none">Sem prazo</option>
          </Filter>
          <div className="toolbar-end">
            <span className="muted count" aria-live="polite">
              {filtering ? `${shown} de ${counts.total}` : plural(counts.total, "tarefa", "tarefas")}
            </span>
            {filtering ? (
              <button className="btn ghost small-btn" onClick={clearFilters}>
                <Icon name="close" size={14} /> Limpar
              </button>
            ) : null}
          </div>
        </div>

        {board.companies.length || cards.length ? (
          <DndContext
            sensors={sensors}
            collisionDetection={collision}
            accessibility={{ announcements, screenReaderInstructions: { draggable: DRAG_HELP } }}
            onDragStart={(e: DragStartEvent) => setDragId(String(e.active.id))}
            onDragEnd={onDragEnd}
            onDragCancel={() => setDragId(null)}
          >
            <div className="board">
              {shownCols.map((col) => (
                <ColumnView
                  key={col.key}
                  col={col}
                  sections={STATUS.map((s) => ({ ...s, cards: visible.get(`${col.key}:${s.id}`) ?? [] }))}
                  total={
                    cards.filter(
                      (c) => colKey(c.companyId && companies.has(c.companyId) ? c.companyId : null) === col.key,
                    ).length
                  }
                  filtering={filtering}
                  users={users}
                  companies={companies}
                  dragging={!!dragId}
                  onOpen={setOpenId}
                  onComplete={(card) => setCompleted(card, true)}
                  onAdd={() => addCard(col)}
                />
              ))}
            </div>
            <DragOverlay>
              {dragging ? (
                <div
                  className={`card overlay${draggingCo ? " has-co" : ""}`}
                  style={draggingCo ? ({ "--co": draggingCo.color } as CSSProperties) : undefined}
                >
                  <CardBody card={dragging} users={users} />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        ) : (
          <div className="state">
            <p className="muted">Nenhum cliente cadastrado. Cada cliente vira uma coluna do quadro.</p>
            {isChefe ? (
              <button className="btn primary" onClick={() => setSettings("companies")}>
                Cadastrar clientes em Configurações
              </button>
            ) : (
              <p className="muted small">Peça ao chefe para cadastrar os clientes.</p>
            )}
          </div>
        )}
      </main>

      {openCard ? (
        <CardModal
          key={openCard.id}
          card={openCard}
          isNew={openCard.id === newId}
          users={users}
          board={board}
          onOpenSettings={
            isChefe
              ? (tab: SettingsTab) => {
                  setOpenId(null);
                  setSettings(tab);
                }
              : undefined
          }
          onComplete={
            !openCard.completedAt && openCard.status === "done" ? () => setCompleted(openCard, true) : undefined
          }
          onReopen={openCard.completedAt ? () => setCompleted(openCard, false) : undefined}
          onClose={() => {
            setOpenId(null);
            setOpenDoneId(null);
            setNewId(null);
          }}
          onChanged={() => (openCard.completedAt ? mutateDone() : mutate())}
          onDelete={() => deleteCard(openCard)}
        />
      ) : null}
      {showDone ? (
        <Done
          cards={doneData?.cards}
          weeks={doneData?.weeks ?? []}
          users={users}
          companies={companies}
          me={me?.user.id}
          onOpen={setOpenDoneId}
          onReopen={(card) => setCompleted(card, false)}
          onClose={() => setShowDone(false)}
        />
      ) : null}
      {showWeek ? (
        <CloseWeek
          cards={cards.filter((c) => c.status === "done")}
          companies={board.companies}
          waiting={waiting}
          onConfirm={closeWeek}
          onClose={() => setShowWeek(false)}
        />
      ) : null}
      {settings ? (
        <Settings board={board} initialTab={settings} onClose={() => setSettings(null)} onChanged={() => mutate()} />
      ) : null}
      <Toast key={toast?.id} toast={toast} onDone={clearToast} />
    </Shell>
  );
}

function Filter({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  const on = value !== ALL;
  return (
    <label className={`filter${on ? " on" : ""}`}>
      <span className="filter-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

function ColumnView(props: {
  col: Col;
  sections: { id: CardStatus; label: string; cards: Card[] }[];
  total: number;
  filtering: boolean;
  users: User[];
  companies: Map<string, Company>;
  dragging: boolean;
  onOpen: (id: string) => void;
  onComplete: (card: Card) => void;
  onAdd: () => Promise<void>;
}) {
  const { col, users, companies, total } = props;
  const [adding, setAdding] = useState(false);
  const shown = props.sections.reduce((n, s) => n + s.cards.length, 0);

  return (
    <section
      className={`col${col.color ? " has-co" : ""}`}
      style={col.color ? ({ "--co": col.color } as CSSProperties) : undefined}
      aria-label={col.name}
    >
      <header className="col-head">
        <h2 className="col-title">{col.name}</h2>
        <span className="col-count">{props.filtering && shown !== total ? `${shown} de ${total}` : total}</span>
      </header>

      <div className="col-body">
        {props.sections.map((s) => (
          <SectionView
            key={s.id}
            id={secId(col, s.id)}
            label={s.label}
            cards={s.cards}
            dragging={props.dragging}
            filtering={props.filtering}
            users={users}
            companies={companies}
            onOpen={props.onOpen}
            onComplete={s.id === "done" ? props.onComplete : undefined}
          />
        ))}
      </div>
      <button
        className="add-btn"
        disabled={adding}
        onClick={async () => {
          setAdding(true);
          await props.onAdd();
          setAdding(false);
        }}
      >
        <Icon name="plus" /> {adding ? "Criando..." : "Nova tarefa"}
      </button>
    </section>
  );
}

/** Uma seção de status dentro da coluna do cliente; recebe cartões soltos (vão para o fim). */
function SectionView(props: {
  id: string;
  label: string;
  cards: Card[];
  dragging: boolean;
  filtering: boolean;
  users: User[];
  companies: Map<string, Company>;
  onOpen: (id: string) => void;
  onComplete?: (card: Card) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: props.id });
  return (
    <div
      ref={setNodeRef}
      className={`sec${isOver && props.dragging ? " over" : ""}`}
      role="group"
      aria-label={props.label}
    >
      <h3 className="sec-head">
        {props.label} <span className="sec-count">{props.cards.length}</span>
      </h3>
      {props.cards.map((c) => (
        <DraggableCard
          key={c.id}
          card={c}
          users={props.users}
          companies={props.companies}
          onOpen={props.onOpen}
          onComplete={props.onComplete}
        />
      ))}
      {!props.cards.length ? (
        <p className="sec-empty">
          {props.dragging ? "Solte aqui" : props.filtering ? "Nada com esses filtros" : "Nenhuma"}
        </p>
      ) : null}
    </div>
  );
}

const DraggableCard = memo(function DraggableCard({
  card,
  users,
  companies,
  onOpen,
  onComplete,
}: {
  card: Card;
  users: User[];
  companies: Map<string, Company>;
  onOpen: (id: string) => void;
  onComplete?: (card: Card) => void;
}) {
  const drag = useDraggable({ id: card.id });
  const drop = useDroppable({ id: card.id });
  const company = card.companyId ? companies.get(card.companyId) : undefined;
  const late = dueState(card) === "bad";
  const isDone = card.status === "done";
  const body = (
    <div
      ref={(n) => {
        drag.setNodeRef(n);
        drop.setNodeRef(n);
      }}
      {...drag.attributes}
      {...drag.listeners}
      role="button"
      tabIndex={0}
      aria-label={`Abrir tarefa ${card.title}${late ? " (atrasada)" : ""}`}
      className={`card${company ? " has-co" : ""}${late ? " late" : ""}${drag.isDragging ? " dragging" : ""}${isDone ? " done" : ""}`}
      style={company ? ({ "--co": company.color } as CSSProperties) : undefined}
      onClick={() => onOpen(card.id)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(card.id))}
    >
      <CardBody card={card} users={users} />
    </div>
  );
  if (!onComplete) return body;
  // Em Feito: botão de concluir colado no pé do cartão (fora dele, para não abrir nem arrastar).
  return (
    <div className={`card-wrap${drag.isDragging ? " dragging" : ""}`}>
      {body}
      <button className="complete-btn" onClick={() => onComplete(card)} aria-label={`Concluir ${card.title}`}>
        <Icon name="check" size={14} /> Concluir
      </button>
    </div>
  );
});

function CardBody({ card, users }: { card: Card; users: User[] }) {
  const state = dueState(card);
  const assignee = users.find((u) => u.id === card.assigneeId);
  const doneItems = card.checklist.filter((i) => i.done).length;
  const hasMeta = card.dueDate || card.checklist.length || card.links.length || card.files.length || assignee;
  return (
    <>
      <div className="card-title">{card.title}</div>
      {card.labels.length ? (
        <div className="labels">
          {card.labels.map((l) => (
            <span key={l.id} className="label" style={{ "--c": l.color } as CSSProperties}>
              {l.name}
            </span>
          ))}
        </div>
      ) : null}
      {hasMeta ? (
        <div className="card-meta">
          {card.dueDate ? (
            <span className={`due${state ? ` ${state}` : ""}`} title={state === "bad" ? "Atrasada" : "Prazo"}>
              <Icon name="calendar" size={14} />
              {fmtDate(card.dueDate)}
            </span>
          ) : null}
          {card.checklist.length ? (
            <span className={doneItems === card.checklist.length ? "meta ok" : "meta"} title="Checklist">
              <Icon name="check" size={14} />
              {doneItems}/{card.checklist.length}
            </span>
          ) : null}
          {card.links.length ? (
            <span className="meta" title="Links">
              <Icon name="link" size={14} />
              {card.links.length}
            </span>
          ) : null}
          {card.files.length ? (
            <span className="meta" title="Arquivos">
              <Icon name="clip" size={14} />
              {card.files.length}
            </span>
          ) : null}
          <span className="spacer" />
          {assignee ? <Avatar name={assignee.name} size={22} /> : null}
        </div>
      ) : null}
    </>
  );
}

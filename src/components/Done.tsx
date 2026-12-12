"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Card, Company, User, Week } from "@/lib/types";
import { Avatar, Icon } from "./ui";

const ALL = "all";
const NONE = "none";
const fmt = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
/** A concluída é apagada 2 meses depois de concluída (ver purgeExpiredDone no servidor). */
export const expiresAt = (completedAt: string) => {
  const d = new Date(completedAt);
  d.setMonth(d.getMonth() + 2);
  return d;
};
const WAITING = "waiting";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Histórico: concluídas aguardando fechamento e depois uma seção por semana fechada (mais recente primeiro). */
export function Done({
  cards,
  weeks,
  users,
  companies,
  me,
  onOpen,
  onReopen,
  onClose,
}: {
  cards: Card[] | undefined;
  weeks: Week[];
  users: User[];
  companies: Map<string, Company>;
  me: string | undefined;
  onOpen: (id: string) => void;
  onReopen: (card: Card) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [who, setWho] = useState(ALL);
  const [company, setCompany] = useState(ALL);
  const [week, setWeek] = useState(ALL); // all | waiting | weekId

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = (cards ?? []).filter((c) => {
      if (q) {
        const text = `${c.title} ${companies.get(c.companyId ?? "")?.name ?? ""} ${c.description}`;
        if (!text.toLowerCase().includes(q)) return false;
      }
      if (who === NONE ? c.assigneeId : who !== ALL && c.assigneeId !== who) return false;
      if (company === NONE ? c.companyId : company !== ALL && c.companyId !== company) return false;
      return true;
    });
    const known = new Set(weeks.map((w) => w.id));
    const out = new Map<string, Card[]>([[WAITING, []], ...weeks.map((w) => [w.id, []] as [string, Card[]])]);
    for (const c of shown) out.get(c.weekId && known.has(c.weekId) ? c.weekId : WAITING)!.push(c);
    return [...out].filter(([key, list]) => list.length && (week === ALL || key === week));
  }, [cards, weeks, query, who, company, week, companies]);

  const filtering = !!query.trim() || who !== ALL || company !== ALL || week !== ALL;
  const latest = groups.find(([key]) => key !== WAITING)?.[0];
  /** Quantas tarefas cada semana tem (sem filtro), para a lista "Semana". */
  const countOf = (key: string) =>
    (cards ?? []).filter((c) =>
      key === WAITING ? !c.weekId || !weeks.some((w) => w.id === c.weekId) : c.weekId === key,
    ).length;
  /** Separa as tarefas por empresa, na ordem das colunas do quadro; sem empresa por último. */
  const byCompany = (list: Card[]) =>
    [...companies.values(), null]
      .map((co) => ({
        co,
        list: list.filter((c) => (co ? c.companyId === co.id : !c.companyId || !companies.has(c.companyId))),
      }))
      .filter((g) => g.list.length);
  const total = cards?.length ?? 0;
  const shown = groups.reduce((n, [, g]) => n + g.length, 0);
  const weekTitle = (key: string) => {
    if (key === WAITING) return "Aguardando fechamento";
    const w = weeks.find((x) => x.id === key)!;
    const by = users.find((u) => u.id === w.closedBy)?.name;
    return `Fechada em ${fmt(new Date(w.closedAt))}${by ? ` · por ${by}` : ""}`;
  };

  return (
    <dialog
      ref={ref}
      className="drawer wide"
      onClose={onClose}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="done-title"
    >
      <header className="drawer-head">
        <div>
          <h2 id="done-title">Histórico</h2>
          <p className="muted small">
            O que foi fechado em cada semana. Fica guardado por 2 meses depois de concluído e então é apagado.
          </p>
        </div>
        <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Fechar histórico">
          <Icon name="close" />
        </button>
      </header>

      <div className="done-filters" role="search">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Buscar no histórico"
            placeholder="Buscar no histórico"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className={`filter${week !== ALL ? " on" : ""}`}>
          <span className="filter-label">Semana</span>
          <select value={week} onChange={(e) => setWeek(e.target.value)}>
            <option value={ALL}>Todas</option>
            {countOf(WAITING) ? <option value={WAITING}>Aguardando fechamento ({countOf(WAITING)})</option> : null}
            {weeks.map((w) => (
              <option key={w.id} value={w.id}>
                Fechada em {fmt(new Date(w.closedAt))} ({countOf(w.id)})
              </option>
            ))}
          </select>
        </label>
        <label className={`filter${who !== ALL ? " on" : ""}`}>
          <span className="filter-label">Responsável</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value={ALL}>Todos</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.id === me ? "Minhas tarefas" : u.name}
              </option>
            ))}
            <option value={NONE}>Sem responsável</option>
          </select>
        </label>
        <label className={`filter${company !== ALL ? " on" : ""}`}>
          <span className="filter-label">Cliente</span>
          <select value={company} onChange={(e) => setCompany(e.target.value)}>
            <option value={ALL}>Todos</option>
            {[...companies.values()].map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NONE}>Sem cliente</option>
          </select>
        </label>
        <span className="muted small count">{filtering ? `${shown} de ${total}` : `${total} no total`}</span>
      </div>

      <div className="drawer-body">
        {!cards ? (
          <p className="muted">Carregando...</p>
        ) : !total ? (
          <p className="set-empty">
            Nada concluído ainda. Em Feito, use &quot;Concluir&quot; numa tarefa ou &quot;Fechar semana&quot; no topo.
          </p>
        ) : !shown ? (
          <p className="set-empty">Nenhuma concluída com esses filtros.</p>
        ) : (
          groups.map(([key, list]) => {
            const parts = byCompany(list);
            return (
              // "Aguardando" e a semana mais recente da lista vêm abertas; as outras abrem com um clique.
              <details key={key} className="week" open={key === WAITING || key === latest}>
                <summary className="week-head">
                  <span className="week-title">{weekTitle(key)}</span>
                  <span className="tab-count">{plural(list.length, "tarefa", "tarefas")}</span>
                  <span className="week-chips">
                    {parts.map(({ co, list: l }) => (
                      <span
                        key={co?.id ?? NONE}
                        className="week-chip"
                        style={co ? ({ "--co": co.color } as CSSProperties) : undefined}
                      >
                        {co?.name ?? "Sem cliente"} {l.length}
                      </span>
                    ))}
                  </span>
                </summary>
                {key === WAITING ? (
                  <p className="muted small">
                    Concluídas uma a uma; entram na semana no próximo &quot;Fechar semana&quot;.
                  </p>
                ) : null}
                {parts.map(({ co, list: l }) => (
                  <section key={co?.id ?? NONE} className="week-co" aria-label={co?.name ?? "Sem cliente"}>
                    <h4 className="week-co-title" style={co ? ({ "--co": co.color } as CSSProperties) : undefined}>
                      {co?.name ?? "Sem cliente"} <span className="tab-count">{l.length}</span>
                    </h4>
                    <ul className="done-list">
                      {l.map((c) => {
                        const who = users.find((u) => u.id === c.assigneeId);
                        return (
                          <li
                            key={c.id}
                            className={`done-item${co ? " has-co" : ""}`}
                            style={co ? ({ "--co": co.color } as CSSProperties) : undefined}
                          >
                            <button className="done-open" onClick={() => onOpen(c.id)}>
                              <span className="done-title">{c.title}</span>
                              <span className="muted small">
                                criada {fmt(new Date(c.createdAt))} · concluída {fmt(new Date(c.completedAt!))} · some
                                em {fmt(expiresAt(c.completedAt!))}
                              </span>
                            </button>
                            {who ? <Avatar name={who.name} size={22} /> : null}
                            <button className="btn ghost small-btn" onClick={() => onReopen(c)}>
                              Reabrir
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </details>
            );
          })
        )}
      </div>
    </dialog>
  );
}

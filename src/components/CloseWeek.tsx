"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Card, Company } from "@/lib/types";
import { Icon } from "./ui";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Fechar semana: lista as tarefas em Feito (todas já marcadas, agrupadas por cliente) para desmarcar
 * o que não deve entrar. As concluídas avulsas que aguardam fechamento entram sempre.
 */
export function CloseWeek({
  cards,
  companies,
  waiting,
  onConfirm,
  onClose,
}: {
  cards: Card[];
  companies: Company[];
  waiting: number;
  onConfirm: (cardIds: string[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState(() => new Set(cards.map((c) => c.id)));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const groups = [...companies, null]
    .map((co) => ({ co, list: cards.filter((c) => c.companyId === (co?.id ?? null)) }))
    .filter((g) => g.list.length);
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const total = picked.size + waiting;

  return (
    <dialog
      ref={ref}
      className="drawer"
      onClose={onClose}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="week-title"
    >
      <header className="drawer-head">
        <div>
          <h2 id="week-title">Fechar semana</h2>
          <p className="muted small">As marcadas são concluídas e vão para o Histórico desta semana.</p>
        </div>
        <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Fechar janela">
          <Icon name="close" />
        </button>
      </header>

      <div className="drawer-body">
        {cards.length ? (
          <div className="row">
            <button className="btn ghost small-btn" onClick={() => setPicked(new Set(cards.map((c) => c.id)))}>
              Marcar todas
            </button>
            <button className="btn ghost small-btn" onClick={() => setPicked(new Set())}>
              Desmarcar todas
            </button>
          </div>
        ) : (
          <p className="set-empty">Nenhuma tarefa em Feito no quadro.</p>
        )}
        {groups.map(({ co, list }) => (
          <section key={co?.id ?? "none"} className="done-group" aria-label={co?.name ?? "Sem cliente"}>
            <h3 className="done-month">
              {co?.name ?? "Sem cliente"} <span className="tab-count">{list.length}</span>
            </h3>
            <ul className="done-list">
              {list.map((c) => (
                <li
                  key={c.id}
                  className={`done-item${co ? " has-co" : ""}`}
                  style={co ? ({ "--co": co.color } as CSSProperties) : undefined}
                >
                  <label className="week-pick">
                    <input
                      type="checkbox"
                      aria-label={`Incluir ${c.title}`}
                      checked={picked.has(c.id)}
                      onChange={() => toggle(c.id)}
                    />
                    <span className="done-title">{c.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {waiting ? (
          <p className="muted small">
            Entram junto {plural(waiting, "tarefa concluída", "tarefas concluídas")} uma a uma desde o último
            fechamento.
          </p>
        ) : null}
      </div>

      <footer className="drawer-foot">
        <button className="btn ghost" onClick={() => ref.current?.close()}>
          Cancelar
        </button>
        <button
          className="btn primary"
          disabled={!total || busy}
          onClick={async () => {
            setBusy(true);
            const ok = await onConfirm([...picked]);
            setBusy(false);
            if (ok) ref.current?.close();
          }}
        >
          <Icon name="check" /> {busy ? "Fechando..." : `Fechar semana (${plural(total, "tarefa", "tarefas")})`}
        </button>
      </footer>
    </dialog>
  );
}

"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { call, errText } from "@/lib/client";
import { colorName, COMPANY_COLORS, LABEL_COLORS } from "@/lib/colors";
import type { Board, Company } from "@/lib/types";
import { positionBetween } from "@/server/positions";
import { Icon } from "./ui";

export type SettingsTab = "companies" | "labels";
type Tab = SettingsTab;
type Act = (fn: () => Promise<unknown>) => Promise<boolean>;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Painel lateral do chefe: empresas (que são as colunas do quadro) e etiquetas num lugar só. */
export function Settings({
  board,
  initialTab = "companies",
  onClose,
  onChanged,
}: {
  board: Board;
  initialTab?: Tab;
  onClose: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const act: Act = async (fn) => {
    setMsg("");
    try {
      await fn();
      await onChanged();
      return true;
    } catch (e) {
      setMsg(errText(e));
      await onChanged();
      return false;
    }
  };

  const cards = board.cards;
  const cos = board.companies;
  /** Sobe/desce a empresa: é a ordem das colunas no quadro. */
  const move = (c: Company, dir: -1 | 1) => {
    const i = cos.indexOf(c);
    const [prev, next] = dir === -1 ? [cos[i - 2], cos[i - 1]] : [cos[i + 1], cos[i + 2]];
    const position = positionBetween(prev?.position ?? null, next?.position ?? null);
    return act(() => call(`/api/companies/${c.id}`, { method: "PATCH", json: { position } }));
  };
  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "companies", label: "Empresas", count: board.companies.length },
    { id: "labels", label: "Etiquetas", count: board.labels.length },
  ];

  return (
    <dialog
      ref={ref}
      className="drawer"
      onClose={onClose}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="settings-title"
    >
      <header className="drawer-head">
        <h2 id="settings-title">Configurações</h2>
        <button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Fechar configurações">
          <Icon name="close" />
        </button>
      </header>

      <div className="tabs" role="tablist" aria-label="Seções">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setMsg("");
            }}
          >
            {t.label} <span className="tab-count">{t.count}</span>
          </button>
        ))}
      </div>

      {msg ? (
        <p className="error drawer-error" role="alert">
          {msg}
        </p>
      ) : null}

      <div className="drawer-body" role="tabpanel">
        {tab === "companies" ? (
          <Section
            hint="Cada cliente é uma coluna do quadro; de cima para baixo = da esquerda para a direita. Cada um ganha uma cor só dele ao ser criado; clique na bolinha para trocar."
            add={
              <AddRow
                label="Nome da nova empresa"
                placeholder="Nome da empresa"
                maxLength={80}
                onAdd={(name) => act(() => call("/api/companies", { method: "POST", json: { name } }))}
              />
            }
            empty="Nenhuma empresa ainda. Cadastre a primeira acima."
          >
            {cos.map((c, i) => {
              const used = cards.filter((x) => x.companyId === c.id).length;
              return (
                <Row
                  key={`${c.id}:${c.name}`}
                  name={c.name}
                  label="Nome da empresa"
                  maxLength={80}
                  info={used ? plural(used, "tarefa", "tarefas") : undefined}
                  before={
                    <>
                      <span className="order">
                        <button
                          className="icon-btn"
                          aria-label={`Subir ${c.name} (coluna vai para a esquerda)`}
                          disabled={i === 0}
                          onClick={() => move(c, -1)}
                        >
                          <Icon name="up" size={14} />
                        </button>
                        <button
                          className="icon-btn"
                          aria-label={`Descer ${c.name} (coluna vai para a direita)`}
                          disabled={i === cos.length - 1}
                          onClick={() => move(c, 1)}
                        >
                          <Icon name="down" size={14} />
                        </button>
                      </span>
                      <ColorPicker
                        value={c.color}
                        colors={COMPANY_COLORS}
                        taken={
                          new Map(
                            board.companies.filter((o) => o.id !== c.id).map((o) => [o.color, `cliente ${o.name}`]),
                          )
                        }
                        label={`Cor do cliente ${c.name}`}
                        onChange={(color) =>
                          act(() => call(`/api/companies/${c.id}`, { method: "PATCH", json: { color } }))
                        }
                      />
                    </>
                  }
                  onRename={(name) => act(() => call(`/api/companies/${c.id}`, { method: "PATCH", json: { name } }))}
                  confirm={used ? `${plural(used, "tarefa fica", "tarefas ficam")} sem cliente.` : "Excluir empresa?"}
                  onDelete={() => act(() => call(`/api/companies/${c.id}`, { method: "DELETE" }))}
                />
              );
            })}
          </Section>
        ) : null}

        {tab === "labels" ? <Labels board={board} act={act} cards={cards.map((c) => c.labels)} /> : null}
      </div>
    </dialog>
  );
}

function Labels({ board, act, cards }: { board: Board; act: Act; cards: { id: string }[][] }) {
  // Etiquetas têm 10 cores só delas (nenhuma é de cliente); sugere a próxima ainda não usada.
  const taken = new Map<string, string>();
  const firstFree = (after?: string) => {
    const start = after ? LABEL_COLORS.indexOf(after) + 1 : 0;
    const order = [...LABEL_COLORS.slice(start), ...LABEL_COLORS.slice(0, start)];
    return order.find((c) => !board.labels.some((l) => l.color === c)) ?? order[0];
  };
  const [picked, setColor] = useState<string | null>(null);
  const color = picked ?? firstFree();
  return (
    <Section
      hint="Escolhidas na tarefa. A cor aparece no cartão."
      add={
        <AddRow
          label="Nome da nova etiqueta"
          placeholder="Nome da etiqueta"
          maxLength={40}
          before={
            <ColorPicker
              value={color}
              colors={LABEL_COLORS}
              taken={taken}
              onChange={setColor}
              label="Cor da nova etiqueta"
            />
          }
          onAdd={async (name) => {
            const ok = await act(() =>
              call(`/api/boards/${board.id}/labels`, { method: "POST", json: { name, color } }),
            );
            if (ok) setColor(firstFree(color));
            return ok;
          }}
        />
      }
      empty="Nenhuma etiqueta ainda. Crie a primeira acima."
    >
      {board.labels.map((l) => {
        const used = cards.filter((ls) => ls.some((x) => x.id === l.id)).length;
        return (
          <Row
            key={`${l.id}:${l.name}`}
            name={l.name}
            label="Nome da etiqueta"
            maxLength={40}
            info={used ? plural(used, "tarefa", "tarefas") : undefined}
            before={
              <ColorPicker
                value={l.color}
                colors={LABEL_COLORS}
                taken={taken}
                label={`Cor da etiqueta ${l.name}`}
                onChange={(c) => act(() => call(`/api/labels/${l.id}`, { method: "PATCH", json: { color: c } }))}
              />
            }
            onRename={(name) => act(() => call(`/api/labels/${l.id}`, { method: "PATCH", json: { name } }))}
            confirm={used ? `Sai de ${plural(used, "tarefa", "tarefas")}.` : "Excluir etiqueta?"}
            onDelete={() => act(() => call(`/api/labels/${l.id}`, { method: "DELETE" }))}
          />
        );
      })}
    </Section>
  );
}

function Section({
  hint,
  add,
  empty,
  children,
}: {
  hint: string;
  add: ReactNode;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <>
      <p className="muted small">{hint}</p>
      {add}
      {children.length ? <ul className="set-list">{children}</ul> : <p className="set-empty">{empty}</p>}
    </>
  );
}

function AddRow({
  label,
  placeholder,
  maxLength,
  before,
  onAdd,
}: {
  label: string;
  placeholder: string;
  maxLength: number;
  before?: ReactNode;
  onAdd: (v: string) => Promise<boolean>;
}) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const t = v.trim();
    if (!t || busy) return;
    setBusy(true);
    if (await onAdd(t)) setV("");
    setBusy(false);
  }
  return (
    <form className="set-add" onSubmit={submit}>
      {before}
      <input
        className="input"
        aria-label={label}
        placeholder={placeholder}
        value={v}
        maxLength={maxLength}
        onChange={(e) => setV(e.target.value)}
      />
      <button className="btn primary" disabled={!v.trim() || busy}>
        <Icon name="plus" size={14} /> Adicionar
      </button>
    </form>
  );
}

/** Uma linha da lista: nome editável no lugar (Enter salva, Esc desfaz) e excluir em dois passos. */
function Row({
  name,
  label,
  maxLength,
  info,
  before,
  onRename,
  blocked,
  confirm,
  onDelete,
}: {
  name: string;
  label: string;
  maxLength: number;
  info?: string;
  before?: ReactNode;
  onRename: (v: string) => Promise<boolean>;
  blocked?: string;
  confirm: string;
  onDelete: () => Promise<boolean>;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <li className={`set-row${asking ? " asking" : ""}`}>
      {before}
      <input
        className="set-name"
        aria-label={label}
        defaultValue={name}
        maxLength={maxLength}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.preventDefault(); // não fecha o painel
            e.currentTarget.value = name;
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (!v) e.target.value = name;
          else if (v !== name) onRename(v);
        }}
      />
      {asking ? (
        <span className="set-confirm" role="group" aria-label={`Confirmar exclusão de ${name}`}>
          <span className="small">{confirm}</span>
          <button className="btn danger small-btn" onClick={() => onDelete()}>
            Excluir
          </button>
          <button className="btn ghost small-btn" autoFocus onClick={() => setAsking(false)}>
            Cancelar
          </button>
        </span>
      ) : (
        <>
          {info ? <span className="muted small set-info">{info}</span> : null}
          <button
            className="icon-btn"
            aria-label={`Excluir ${name}`}
            title={blocked ?? "Excluir"}
            disabled={!!blocked}
            onClick={() => setAsking(true)}
          >
            <Icon name="trash" size={14} />
          </button>
        </>
      )}
    </li>
  );
}

function ColorPicker({
  value,
  onChange,
  label,
  colors,
  taken,
}: {
  value: string;
  onChange: (c: string) => void;
  label: string;
  colors: string[];
  /** Cor -> quem já usa (do outro lado); aparece riscada e não pode ser escolhida. */
  taken: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <span className="color-pick" ref={ref}>
      <button
        type="button"
        className="swatch"
        style={{ background: value }}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => e.key === "Escape" && open && (e.preventDefault(), setOpen(false))}
      />
      {open ? (
        <span className="palette" role="group" aria-label={label}>
          {colors.map((c) => (
            <button
              type="button"
              key={c}
              className="swatch"
              style={{ background: c }}
              aria-label={taken.has(c) ? `${colorName(c)} (já é do ${taken.get(c)})` : colorName(c)}
              title={taken.has(c) ? `Já é do ${taken.get(c)}` : colorName(c)}
              disabled={taken.has(c) && c !== value}
              aria-pressed={c === value}
              onClick={() => {
                setOpen(false);
                if (c !== value) onChange(c);
              }}
            />
          ))}
        </span>
      ) : null}
    </span>
  );
}

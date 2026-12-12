"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { call, errText } from "@/lib/client";
import { endPosition, STATUS } from "@/lib/board";
import type { Board, Card, CardStatus, Label, User } from "@/lib/types";
import { useDictation } from "@/lib/useDictation";
import type { SettingsTab } from "./Settings";
import { expiresAt } from "./Done";
import { Icon } from "./ui";

const sizeText = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

type Act = (fn: () => Promise<unknown>) => Promise<boolean>;

export function CardModal({
  card,
  users,
  board,
  isNew,
  onOpenSettings,
  onClose,
  onChanged,
  onDelete,
  onComplete,
  onReopen,
}: {
  card: Card;
  users: User[];
  board: Board;
  isNew: boolean;
  onOpenSettings?: (tab: SettingsTab) => void;
  onClose: () => void;
  onChanged: () => Promise<unknown> | void;
  onDelete: () => void;
  /** Só em Feito. */
  onComplete?: () => void;
  /** Só em tarefa concluída. */
  onReopen?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  /** Executa uma mudança e recarrega o quadro; erro aparece no topo da janela. */
  const act: Act = async (fn) => {
    setMsg("");
    try {
      await fn();
      await onChanged();
      return true;
    } catch (e) {
      setMsg(errText(e));
      return false;
    }
  };
  const patch = (json: Record<string, unknown>) => act(() => call(`/api/cards/${card.id}`, { method: "PATCH", json }));
  const close = () => ref.current?.close();

  return (
    <dialog
      ref={ref}
      className="modal"
      onClose={onClose}
      // Fecha só clicando no fundo escuro (o próprio <dialog>), nunca dentro do conteúdo.
      onMouseDown={(e) => e.target === ref.current && close()}
      aria-label={`Tarefa ${card.title}`}
    >
      <header className="modal-head">
        <textarea
          className="modal-title"
          aria-label="Título da tarefa"
          defaultValue={card.title}
          maxLength={200}
          rows={1}
          autoFocus={isNew}
          onFocus={(e) => isNew && e.currentTarget.select()}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), e.currentTarget.blur())}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== card.title) patch({ title: v });
            else e.target.value = card.title;
          }}
        />
        <button className="icon-btn" onClick={close} aria-label="Fechar">
          <Icon name="close" />
        </button>
      </header>

      {card.completedAt ? (
        <p className="modal-note" role="status">
          <Icon name="check" size={14} /> Concluída em {new Date(card.completedAt).toLocaleDateString("pt-BR")}. Fica
          guardada até {expiresAt(card.completedAt).toLocaleDateString("pt-BR")} e depois é apagada.
        </p>
      ) : null}
      {msg ? (
        <p className="error modal-error" role="alert">
          {msg}
        </p>
      ) : null}

      <div className="modal-body">
        <div className="modal-main">
          <Description card={card} save={(description) => patch({ description })} />
          <Checklist card={card} act={act} />
        </div>

        <aside className="modal-side">
          <Prop label="Cliente" htmlFor="cm-client">
            {board.companies.length ? (
              <select
                id="cm-client"
                className="input"
                value={card.companyId ?? ""}
                onChange={(e) => {
                  // Trocar o cliente move a tarefa para o fim da mesma seção na coluna do novo cliente.
                  const companyId = e.target.value || null;
                  patch({ companyId, position: endPosition(board.cards, companyId, card.status) });
                }}
              >
                <option value="">Sem cliente</option>
                {board.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <Missing what="empresa" tab="companies" onOpenSettings={onOpenSettings} />
            )}
          </Prop>
          <Prop label="Responsável" htmlFor="cm-who">
            <select
              id="cm-who"
              className="input"
              value={card.assigneeId ?? ""}
              onChange={(e) => patch({ assigneeId: e.target.value || null })}
            >
              <option value="">Ninguém</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </Prop>
          <Prop label="Prazo" htmlFor="cm-due">
            <div className="row nowrap">
              <input
                id="cm-due"
                type="date"
                className="input"
                value={card.dueDate ?? ""}
                onChange={(e) => patch({ dueDate: e.target.value || null })}
              />
              {card.dueDate ? (
                <button className="icon-btn" aria-label="Tirar prazo" onClick={() => patch({ dueDate: null })}>
                  <Icon name="close" size={14} />
                </button>
              ) : null}
            </div>
          </Prop>
          {card.completedAt ? null : (
            <Prop label="Status" htmlFor="cm-status">
              <select
                id="cm-status"
                className="input"
                value={card.status}
                onChange={(e) => {
                  const status = e.target.value as CardStatus;
                  patch({ status, position: endPosition(board.cards, card.companyId, status) });
                }}
              >
                {STATUS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Prop>
          )}
          <Labels card={card} all={board.labels} act={act} onOpenSettings={onOpenSettings} />
          <Links card={card} act={act} />
          <Files card={card} act={act} />
          <div className="side-foot">
            {onComplete ? (
              <button className="btn primary" onClick={onComplete}>
                <Icon name="check" /> Marcar como concluída
              </button>
            ) : null}
            {onReopen ? (
              <button className="btn primary" onClick={onReopen}>
                Reabrir tarefa
              </button>
            ) : null}
            <button className="btn ghost danger" onClick={onDelete}>
              <Icon name="trash" /> Excluir tarefa
            </button>
          </div>
        </aside>
      </div>
    </dialog>
  );
}

function Prop({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="prop">
      {htmlFor ? (
        <label className="prop-label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className="prop-label">{label}</span>
      )}
      {children}
    </div>
  );
}

/** Campo de uma linha que adiciona com Enter (e limpa em seguida). */
function QuickAdd({
  label,
  placeholder,
  onAdd,
  maxLength,
  type = "text",
}: {
  label: string;
  placeholder: string;
  onAdd: (v: string) => Promise<boolean>;
  maxLength: number;
  type?: string;
}) {
  const [v, setV] = useState("");
  return (
    <form
      className="quick-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const t = v.trim();
        if (t && (await onAdd(t))) setV("");
      }}
    >
      <Icon name="plus" size={14} />
      <input
        type={type}
        className="quick-input"
        aria-label={label}
        placeholder={placeholder}
        value={v}
        maxLength={maxLength}
        onChange={(e) => setV(e.target.value)}
      />
    </form>
  );
}

/** Descrição com ditado: a fala aparece ao vivo, a IA redige ao parar, e o resultado é salvo. */
function Description({ card, save }: { card: Card; save: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState(card.description);
  const [phase, setPhase] = useState<"idle" | "listening" | "polishing">("idle");
  const [note, setNote] = useState("");
  const [raw, setRaw] = useState<string | null>(null); // texto antes da redação, para desfazer
  const before = useRef("");

  const dictation = useDictation({
    onLive: (spoken) => setText(before.current + spoken),
    onDone: async (spoken) => {
      if (!spoken) {
        setText(before.current.trimEnd());
        setPhase("idle");
        return;
      }
      const original = before.current + spoken;
      setPhase("polishing");
      try {
        const { text: polished } = await call<{ text: string }>("/api/voice/polish", {
          method: "POST",
          json: { text: spoken, cardTitle: card.title },
        });
        const result = before.current + polished;
        setText(result);
        setRaw(original);
        setNote("");
        await save(result);
      } catch (e) {
        setText(original);
        setNote(errText(e));
        await save(original);
      } finally {
        setPhase("idle");
      }
    },
  });

  function toggle() {
    if (dictation.listening) return dictation.stop();
    before.current = text.trim() ? `${text.trimEnd()}\n\n` : "";
    setRaw(null);
    setNote("");
    setPhase("listening");
    dictation.start();
  }

  return (
    <section className="block">
      <div className="block-head">
        <h3>
          <label htmlFor="cm-desc">Descrição</label>
        </h3>
        {dictation.supported ? (
          <button
            type="button"
            className={`btn ${phase === "listening" ? "rec" : "primary"}`}
            onClick={toggle}
            disabled={phase === "polishing"}
            aria-pressed={phase === "listening"}
          >
            <Icon name="mic" />
            {phase === "listening" ? "Parar" : phase === "polishing" ? "Redigindo..." : "Ditar"}
          </button>
        ) : null}
      </div>
      <textarea
        id="cm-desc"
        className={`input desc${phase !== "idle" ? " busy" : ""}`}
        value={text}
        readOnly={phase !== "idle"}
        maxLength={5000}
        placeholder={
          dictation.supported
            ? "Escreva aqui, ou toque em Ditar e fale. A IA arruma o texto quando você parar."
            : "Detalhes, contexto, o que precisa ficar pronto"
        }
        onChange={(e) => setText(e.target.value)}
        onBlur={() => phase === "idle" && text !== card.description && save(text)}
      />
      {phase === "listening" ? (
        <p className="hint live" role="status">
          Ouvindo... fale à vontade e toque em Parar quando terminar.
        </p>
      ) : null}
      {dictation.error || note ? (
        <p className="error" role="alert">
          {dictation.error || note}
        </p>
      ) : null}
      {raw !== null && phase === "idle" ? (
        <p className="hint">
          Texto arrumado pela IA.{" "}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setText(raw);
              setRaw(null);
              save(raw);
            }}
          >
            Voltar ao que foi falado
          </button>
        </p>
      ) : null}
      {!dictation.supported ? <p className="hint">Para ditar, use o Chrome ou o Edge.</p> : null}
    </section>
  );
}

function Checklist({ card, act }: { card: Card; act: Act }) {
  const done = card.checklist.filter((i) => i.done).length;
  const total = card.checklist.length;
  return (
    <section className="block">
      <div className="block-head">
        <h3>Checklist</h3>
        {total ? (
          <span className="muted small">
            {done} de {total}
          </span>
        ) : null}
      </div>
      {total ? (
        <div className="progress" aria-hidden>
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
      ) : null}
      <ul className="list">
        {card.checklist.map((i) => (
          <li key={i.id} className="item">
            <input
              type="checkbox"
              id={`ck-${i.id}`}
              checked={i.done}
              onChange={(e) =>
                act(() => call(`/api/checklist/${i.id}`, { method: "PATCH", json: { done: e.target.checked } }))
              }
            />
            <label htmlFor={`ck-${i.id}`} className={i.done ? "done" : ""}>
              {i.text}
            </label>
            <button
              className="icon-btn subtle"
              aria-label={`Remover item ${i.text}`}
              onClick={() => act(() => call(`/api/checklist/${i.id}`, { method: "DELETE" }))}
            >
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <QuickAdd
        label="Novo item do checklist"
        placeholder="Adicionar item e apertar Enter"
        maxLength={300}
        onAdd={(text) => act(() => call(`/api/cards/${card.id}/checklist`, { method: "POST", json: { text } }))}
      />
    </section>
  );
}

/** Aviso no lugar de uma lista vazia: diz onde cadastrar (botão só para o chefe). */
function Missing({
  what,
  tab,
  onOpenSettings,
}: {
  what: string;
  tab: SettingsTab;
  onOpenSettings?: (tab: SettingsTab) => void;
}) {
  return onOpenSettings ? (
    <button className="link-btn small" onClick={() => onOpenSettings(tab)}>
      Cadastrar {what} em Configurações
    </button>
  ) : (
    <p className="muted small">Nenhuma {what} cadastrada. Peça ao chefe.</p>
  );
}

/** Etiquetas cadastradas viram botões: clicar liga ou desliga na tarefa. */
function Labels({
  card,
  all,
  act,
  onOpenSettings,
}: {
  card: Card;
  all: Label[];
  act: Act;
  onOpenSettings?: (tab: SettingsTab) => void;
}) {
  const on = new Set(card.labels.map((l) => l.id));
  return (
    <Prop label="Etiquetas">
      {all.length ? (
        <div className="labels pick" role="group" aria-label="Etiquetas da tarefa">
          {all.map((l) => (
            <button
              key={l.id}
              className="label"
              style={{ "--c": l.color } as CSSProperties}
              aria-pressed={on.has(l.id)}
              onClick={() =>
                act(() =>
                  call(`/api/cards/${card.id}/labels`, {
                    method: on.has(l.id) ? "DELETE" : "POST",
                    json: { labelId: l.id },
                  }),
                )
              }
            >
              {on.has(l.id) ? <Icon name="check" size={12} /> : null}
              {l.name}
            </button>
          ))}
        </div>
      ) : (
        <Missing what="etiqueta" tab="labels" onOpenSettings={onOpenSettings} />
      )}
    </Prop>
  );
}

function Links({ card, act }: { card: Card; act: Act }) {
  return (
    <Prop label="Links">
      {card.links.length ? (
        <ul className="list">
          {card.links.map((l) => (
            <li key={l.id} className="item">
              <Icon name="link" size={14} />
              <a href={l.url} target="_blank" rel="noopener noreferrer" title={l.url}>
                {l.title || hostOf(l.url)}
              </a>
              <button
                className="icon-btn subtle"
                aria-label={`Remover link ${l.title || l.url}`}
                onClick={() => act(() => call(`/api/links/${l.id}`, { method: "DELETE" }))}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <QuickAdd
        label="Colar link"
        placeholder="Colar link e apertar Enter"
        maxLength={2000}
        onAdd={(url) =>
          act(() =>
            call(`/api/cards/${card.id}/links`, {
              method: "POST",
              json: { url: /^https?:\/\//i.test(url) ? url : `https://${url}`, title: "" },
            }),
          )
        }
      />
    </Prop>
  );
}

function Files({ card, act }: { card: Card; act: Act }) {
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  async function upload(f: File | undefined) {
    if (!f) return;
    const form = new FormData();
    form.set("file", f);
    setSending(true);
    await act(() => call(`/api/cards/${card.id}/files`, { method: "POST", body: form }));
    setSending(false);
    if (input.current) input.current.value = "";
  }
  return (
    <Prop label="Arquivos">
      {card.files.length ? (
        <ul className="list">
          {card.files.map((f) => (
            <li key={f.id} className="item">
              <Icon name="clip" size={14} />
              <a href={`/api/files/${f.id}/download`} title={`Baixar ${f.name}`}>
                {f.name}
              </a>
              <span className="muted small">{sizeText(f.size)}</span>
              <button
                className="icon-btn subtle"
                aria-label={`Remover arquivo ${f.name}`}
                onClick={() => act(() => call(`/api/files/${f.id}`, { method: "DELETE" }))}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        ref={input}
        id="cm-file"
        type="file"
        hidden
        onChange={(e) => upload(e.target.files?.[0])}
        aria-label="Escolher arquivo"
      />
      <button className="btn ghost small-btn" disabled={sending} onClick={() => input.current?.click()}>
        <Icon name="clip" size={14} />
        {sending ? "Enviando..." : "Anexar arquivo (até 10 MB)"}
      </button>
    </Prop>
  );
}

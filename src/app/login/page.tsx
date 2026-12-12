"use client";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { call, errText } from "@/lib/client";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await call("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      router.replace("/");
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <main className="center">
      <form className="panel" onSubmit={submit}>
        <h1 className="login-brand">
          <Image src="/fb-solutions-logo.png" alt="FB Solutions" width={280} height={90} priority />
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Entre para ver o quadro da equipe.
        </p>
        <label className="lbl" htmlFor="email">
          E-mail
          <input id="email" name="email" type="email" className="input" autoComplete="username" required />
        </label>
        <label className="lbl" htmlFor="password">
          Senha
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            autoComplete="current-password"
            required
          />
        </label>
        {error ? (
          <div className="error" role="alert">
            {error}
          </div>
        ) : null}
        <button className="btn primary" disabled={busy}>
          {busy ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}

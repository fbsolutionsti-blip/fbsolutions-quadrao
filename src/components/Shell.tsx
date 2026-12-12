"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { call, useMe } from "@/lib/client";
import { Avatar } from "./ui";

/** Moldura das telas logadas: topo com marca, usuário e sair. */
export function Shell({ children, title, actions }: { children: ReactNode; title?: string; actions?: ReactNode }) {
  const { data: me } = useMe();
  const router = useRouter();
  async function logout() {
    await call("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }
  return (
    <div className="app">
      <header className="topbar">
        <Link href="/" className="brand brand-logo" aria-label="FB Solutions">
          <Image src="/fb-solutions-logo.png" alt="FB Solutions" width={210} height={68} priority />
        </Link>
        {title ? <span className="topbar-title">{title}</span> : null}
        <span className="spacer" />
        {actions}
        {me ? (
          <>
            <span className="user">
              <Avatar name={me.user.name} size={28} />
              <span className="uname">{me.user.name}</span>
            </span>
            <button className="btn ghost" onClick={logout}>
              Sair
            </button>
          </>
        ) : null}
      </header>
      {children}
    </div>
  );
}

"use client";
import useSWR from "swr";
import { demoCall } from "./demo";
import type { Me } from "./types";

/** fetch JSON; em 401 manda para o login. Erros viram Error com a mensagem do servidor. */
export async function call<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  if (process.env.NEXT_PUBLIC_DEMO === "1") return demoCall<T>(path, init);
  const { json, ...rest } = init;
  const res = await fetch(path, {
    ...rest,
    headers: json === undefined ? rest.headers : { "content-type": "application/json" },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/api/auth/login") && location.pathname !== "/login") {
      location.href = new URL("/login", location.origin).href; // recarga completa limpa o cache do SWR
    }
    throw new Error((data as { error?: string }).error ?? "Algo deu errado. Tente de novo.");
  }
  return data as T;
}

export const fetcher = <T>(url: string) => call<T>(url);

export const useMe = () => useSWR<Me>("/api/auth/me", fetcher, { shouldRetryOnError: false });

/** Data local de hoje como AAAA-MM-DD (mesmo formato do prazo). */
export const today = () => new Date().toLocaleDateString("sv");

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export const errText = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado.");

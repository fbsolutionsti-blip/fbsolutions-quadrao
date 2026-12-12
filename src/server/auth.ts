import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { db, schema } from "./db";
import { HttpError } from "./http";

const COOKIE = "session";
const MAX_AGE = 60 * 60 * 24 * 7;

export type SessionUser = { id: string; name: string; role: "chefe" | "dev" };

const key = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET ausente ou curta (mín. 32 caracteres)");
  return new TextEncoder().encode(secret);
};

export async function login(email: string, password: string): Promise<SessionUser> {
  const [user] = await db().select().from(schema.users).where(eq(schema.users.email, email.toLowerCase())).limit(1);
  // Mesma resposta para e-mail inexistente e senha errada.
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) throw new HttpError(401, "E-mail ou senha incorretos");
  const session: SessionUser = { id: user.id, name: user.name, role: user.role };
  const token = await new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return session;
}

export async function logout() {
  (await cookies()).delete(COOKIE);
}

/** Usuário logado ou 401. Toda rota da API (exceto login) chama isto primeiro. */
export async function requireUser(): Promise<SessionUser> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) throw new HttpError(401, "Faça login para continuar");
  try {
    const { payload } = await jwtVerify(token, key());
    return { id: String(payload.id), name: String(payload.name), role: payload.role as SessionUser["role"] };
  } catch {
    throw new HttpError(401, "Sessão expirada, faça login novamente");
  }
}

/** Só o chefe mexe nas configurações (empresas, colunas, etiquetas). */
export async function requireChefe(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "chefe") throw new HttpError(403, "Só o chefe pode mudar as configurações");
  return user;
}

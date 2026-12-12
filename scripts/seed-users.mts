// Cria (ou atualiza a senha de) um usuário. Pergunta os dados no terminal; nada fica no código nem no histórico.
// Uso: pnpm seed:user   (precisa de DATABASE_URL do Supabase no .env.local)
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { createInterface } from "node:readline";
import { Pool } from "pg";
import { users } from "../src/server/db/schema";

const rl = createInterface({ input: process.stdin, output: process.stdout });
let hide = false;
// Senha: o eco do que é digitado vira * (a pergunta é escrita direto no stdout, sem máscara).
const echo = rl as unknown as { _writeToOutput: (s: string) => void };
const write = echo._writeToOutput.bind(rl);
echo._writeToOutput = (s) => write(hide ? s.replace(/[^\r\n]/g, "*") : s);

// Fila de linhas: funciona digitando ou com várias linhas coladas de uma vez.
const lines = rl[Symbol.asyncIterator]();
const ask = async (q: string, secret = false) => {
  process.stdout.write(q);
  hide = secret;
  const { value } = await lines.next();
  hide = false;
  return String(value ?? "").trim();
};

const fail = (msg: string) => {
  console.error(msg);
  process.exit(1);
};

if (!process.env.DATABASE_URL?.startsWith("postgres")) fail("DATABASE_URL ausente ou inválida no .env.local.");

const name = await ask("Nome: ");
const email = (await ask("E-mail: ")).toLowerCase();
const role = await ask("Papel (chefe ou dev): ");
const password = await ask("Senha (mín. 10 caracteres): ", true);
rl.close();

if (!name || !/^\S+@\S+\.\S+$/.test(email)) fail("Nome ou e-mail inválido.");
if (role !== "chefe" && role !== "dev") fail('Papel precisa ser "chefe" ou "dev".');
if (password.length < 10) fail("Senha com pelo menos 10 caracteres.");

const passwordHash = await bcrypt.hash(password, 12);
const connectionString = process.env.DATABASE_URL!;
const pool = new Pool({
  connectionString,
  ssl: connectionString.includes("localhost") ? undefined : { rejectUnauthorized: false },
});
await drizzle({ client: pool })
  .insert(users)
  .values({ name, email, passwordHash, role: role as "chefe" | "dev" })
  .onConflictDoUpdate({ target: users.email, set: { name, passwordHash, role: role as "chefe" | "dev" } });
await pool.end();
console.log(`Usuário ${name} (${role}) salvo.`);

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Lazy: o build não pode exigir DATABASE_URL.
let instance: ReturnType<typeof create> | undefined;
function create() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida");
  const pool = new Pool({
    connectionString: url,
    ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
  });
  return drizzle({ client: pool, schema });
}
export const db = () => (instance ??= create());
export { schema };

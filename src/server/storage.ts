import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "card-files";

let instance: SupabaseClient | undefined;

/** Cliente administrativo, usado exclusivamente nas rotas protegidas do servidor. */
function storage() {
  if (instance) return instance;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Armazenamento de arquivos não configurado");
  instance = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  return instance;
}

export async function uploadCardFile(cardId: string, file: File) {
  const path = `cards/${cardId}/${crypto.randomUUID()}`;
  const { data, error } = await storage()
    .storage.from(BUCKET)
    .upload(path, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
  if (error) throw error;
  return data.path;
}

export async function downloadCardFile(path: string) {
  const { data, error } = await storage().storage.from(BUCKET).download(path);
  if (error) throw error;
  return data;
}

export async function deleteCardFile(path: string) {
  const { error } = await storage().storage.from(BUCKET).remove([path]);
  if (error) throw error;
}

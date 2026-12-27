import { createClient } from "@supabase/supabase-js";
import { seed, type Item } from "./core";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = import.meta.env;
export const incomplete = Boolean(url) !== Boolean(key);
export const db = url && key ? createClient(url, key) : null;
export const localKey = "aladzan.demo.1";
export async function read(): Promise<Item[]> {
  if (!db) {
    if (!localStorage.getItem(localKey))
      localStorage.setItem(localKey, JSON.stringify(seed()));
    return JSON.parse(localStorage.getItem(localKey)!);
  }
  const all: Item[] = [];
  for (;;) {
    let { data, error } = await db
      .from("work")
      .select("*")
      .order("id")
      .range(all.length, all.length + 499);
    if (error || !data) throw error;
    all.push(...data);
    if (data.length < 500) return all;
  }
}
export async function write(r: Item, remove = false) {
  const { id, kind, parent, data, rev } = r;
  if (db) {
    let table = db.from("work");
    let q = remove
      ? table.delete().eq("id", id).eq("rev", rev)
      : rev
        ? table
            .update({ data, parent, rev: rev + 1 })
            .eq("id", id)
            .eq("rev", rev)
        : table.insert({ kind, parent, id, data });
    let result = await q.select("id").single();
    if (result.error) throw result.error;
  } else {
    let rows = await read();
    if ((rows.find((x) => x.id === id)?.rev ?? 0) !== rev)
      throw Error("Data berubah. Muat ulang.");
    if (remove) {
      let ids = new Set([id]);
      for (let i = 0; i < 3; i++)
        for (let x of rows) if (ids.has(x.parent!)) ids.add(x.id);
      rows = rows.filter((x) => !ids.has(x.id));
    } else {
      if (parent && !rows.some((x) => x.id === parent))
        throw Error("Induk tidak tersedia");
      rows = rows.filter((x) => x.id !== id).concat({ ...r, rev: rev + 1 });
      if (rows.filter((x) => x.kind === "Sesi" && !x.data.end).length > 1)
        throw Error("Masih ada sesi aktif");
    }
    localStorage.setItem(localKey, JSON.stringify(rows));
  }
}

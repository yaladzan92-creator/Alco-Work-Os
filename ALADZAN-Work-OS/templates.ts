import type { Item } from "./core";

export const templates = [
  { id: "product", name: "Pengembangan Produk", icon: "◈", description: "Aplikasi, produk digital, bug dan peluncuran" },
  { id: "marketing", name: "Pemasaran", icon: "↗", description: "Kampanye, eksperimen dan hasil iklan" },
  { id: "content", name: "Konten", icon: "▤", description: "Ide, produksi hingga publikasi" },
  { id: "daily", name: "Tugas Sehari-hari", icon: "✓", description: "Rutinitas dan tanggung jawab harian" },
  { id: "blank", name: "Template kosong", icon: "□", description: "Ruang kerja fleksibel" },
] as const;
export type TemplateId = typeof templates[number]["id"];
export type Note = { id: string; title: string; body: string; category: string; pinned: boolean; created: number; updated: number };
export type QuickLink = { id: string; title: string; url: string };
export type Command = { id: string; title: string; command: string; shell: string; folder: string };
export const noteCategories = ["Umum", "Penting", "Ide", "Kendala", "Hasil pekerjaan", "Langkah berikutnya", "Referensi", "Bug"];
export const contentStages = ["Ide", "Naskah", "Audio", "Visual", "Editing", "Siap publikasi", "Dipublikasikan", "Evaluasi"];
export function templateOf(area?: Item): TemplateId {
  const explicit = templates.find(t => t.id === area?.data.template);
  if (explicit) return explicit.id;
  const n = String(area?.data.name ?? "").toLowerCase();
  if (/pemasaran|marketing|iklan|penjualan/.test(n)) return "marketing";
  if (/konten|content/.test(n)) return "content";
  if (/teknologi|produk|aplikasi|development/.test(n)) return "product";
  if (/harian|sehari|sekolah|pkbm|rutin/.test(n)) return "daily";
  return "blank";
}
export function safeLink(url: string): boolean {
  try { const u = new URL(url); return u.protocol === "https:" && !u.username && !u.password; }
  catch { return false; }
}
export function notesOf(x: Item): Note[] {
  if (Array.isArray(x.data.noteItems)) return x.data.noteItems;
  return x.data.notes ? [{ id: "legacy-note-" + x.id, title: "Catatan awal", body: String(x.data.notes), category: "Umum", pinned: false, created: 0, updated: 0 }] : [];
}
export function linksOf(x: Item): QuickLink[] {
  if (Array.isArray(x.data.links)) return x.data.links;
  return x.data.url && safeLink(x.data.url) ? [{ id: "legacy-link-" + x.id, title: "Pintasan proyek", url: x.data.url }] : [];
}
export function commandsOf(x: Item): Command[] {
  if (Array.isArray(x.data.commands)) return x.data.commands;
  return x.data.command ? [{ id: "legacy-command-" + x.id, title: x.data.label || "Perintah", command: x.data.command, shell: x.data.shell || "", folder: x.data.folder || "" }] : [];
}
export function progressOf(rows: Item[], projectId: string) {
  const children = rows.filter(x => x.parent === projectId && x.data.status !== "Dibatalkan");
  const targets = children.filter(x => x.kind === "Milestone");
  const items = targets.length ? targets : children.filter(x => x.kind === "Tugas");
  const done = items.filter(x => x.data.status === "Selesai").length;
  return { done, total: items.length, percent: items.length ? Math.round(done / items.length * 100) : null, basis: targets.length ? "target" : "tugas" };
}
export function projectSessions(rows: Item[], projectId: string) {
  const tasks = new Set(rows.filter(x => x.kind === "Tugas" && x.parent === projectId).map(x => x.id));
  return rows.filter(x => x.kind === "Sesi" && x.data.end && tasks.has(x.parent || "")).sort((a,b) => b.data.end - a.data.end);
}

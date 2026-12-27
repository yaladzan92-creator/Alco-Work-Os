export const day = 86400000;
export type Item = {
  id: string;
  kind: string;
  parent: string | null;
  data: Record<string, any>;
  rev: number;
};
export function item(
  kind: string,
  name: string,
  parent: string | null = null,
  fields = {},
): Item {
  return {
    id: crypto.randomUUID(),
    kind,
    parent,
    rev: 1,
    data: { name, ...fields },
  };
}
export function week(now: number) {
  let d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
}
export function rank(rows: Item[], now: number, minutes: number, next: number) {
  const get = (id: string | null) => rows.find((r) => r.id === id);
  return rows
    .filter((r) => r.kind === "Tugas")
    .flatMap((r) => {
      let d = r.data,
        p = get(r.parent),
        a = get(p?.parent ?? null);
      if (
        [r, p, a].some(
          (x) =>
            x?.data.status &&
            x.data.status !== "Aktif" &&
            !(x.data.status === "Parkir" && Date.parse(x.data.review) <= now),
        ) ||
        Date.parse(d.start) > now
      )
        return [];
      let due = Date.parse(d.due) || Infinity,
        h = (due - now) / day;
      let I = +(d.I ?? 60),
        D = !d.due ? 0 : h <= 1 ? 100 : h <= 3 ? 70 : h <= 7 ? 40 : 10;
      let ratio =
          d.limit && d.since
            ? Math.max(0, (now - Date.parse(d.since)) / (day * d.limit))
            : 0,
        N = 100 * Math.min(1, ratio);
      let B = +(d.B ?? 60),
        sessions = rows.filter(
          (x) => x.kind === "Sesi" && x.data.end >= week(now) && x.data.ms > 0,
        );
      let total = sessions.reduce((s, x) => s + x.data.ms, 0),
        used = sessions.reduce(
          (s, x) => s + (x.data.area === a?.id ? x.data.ms : 0),
          0,
        );
      let W =
        total && a?.data.share
          ? used * 100 < total * a.data.share
            ? 100
            : 0
          : 50;
      let score = (30 * I + 25 * D + 25 * N + 15 * B + 5 * W) / 100;
      let must = due <= Math.max(now, next) || ratio >= 1,
        fits = +(d.estimate || 25) <= minutes;
      return [
        {
          r,
          due,
          ratio,
          score,
          must,
          fits,
          I,
          D,
          N,
          B,
          W,
          project: p?.data.name,
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.must) - Number(a.must) ||
        (a.must
          ? a.due - b.due || b.ratio - a.ratio
          : Number(b.fits) - Number(a.fits)) ||
        b.score - a.score ||
        a.r.id.localeCompare(b.r.id),
    );
}
export function seed() {
  let a = item("Area", "Pemasaran", null, { share: 50 }),
    b = item("Area", "Teknologi", null, { share: 50 }),
    p = item("Proyek", "Studio Produk", a.id, {
      command: "npm run dev",
      shell: "Terminal",
      folder: "studio",
      label: "Jalankan lokal",
      url: "https://example.org",
      notes: "Periksa rancangan iklan.",
    }),
    q = item("Proyek", "Forge", b.id);
  let now = Date.now(),
    iso = (t: number) =>
      new Date(t - new Date(t).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
  let t = item("Tugas", "Uji iklan", p.id, {
      I: 100,
      B: 100,
      since: iso(now - 4 * day),
      limit: 3,
      due: iso(now + 2 * day),
      estimate: 25,
    }),
    u = item("Tugas", "Pengembangan Forge", q.id, {
      I: 30,
      B: 60,
      estimate: 30,
    });
  return [
    a,
    b,
    p,
    q,
    t,
    u,
    item("Milestone", "Prototipe siap", q.id),
    item("Sesi", "Eksplorasi Forge", u.id, {
      area: b.id,
      end: now,
      started: now - 1800000,
      ms: 1800000,
      pause: 0,
    }),
  ];
}
export function elapsed(d: any, n: number) {
  return Math.min(d.duration, d.ms + (d.running ? Math.max(0, n - d.tick) : 0));
}

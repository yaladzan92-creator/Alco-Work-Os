import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { item, rank, elapsed, week, type Item } from "./core";
import { read, write, db, incomplete } from "./storage";
import "./style.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
const kinds = ["Area", "Proyek", "Tugas", "Milestone"];
const device = (sessionStorage.device ||= crypto.randomUUID());
const fmt = (n: number) =>
  [Math.floor(n / 60000), Math.floor(n / 1000) % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
const opts = (rows: Item[]) =>
  rows.map((x) => (
    <option key={x.id} value={x.id}>
      {x.data.name}
    </option>
  ));
function Editor({
  r,
  rows,
  save,
  close,
}: {
  r: Item;
  rows: Item[];
  save: (r: Item, del?: boolean) => void;
  close: () => void;
}) {
  let { kind, data: d } = r;
  let fields: Record<string, string> = {
    Area: "share|Target waktu mingguan (%)|number",
    Proyek:
      "goal|Tujuan;due|Tenggat|datetime-local;url|Pintasan HTTPS|url;label|Label perintah;shell|Shell;folder|Folder;command|Perintah|long;runbook|Langkah kerja|long;next|Langkah berikutnya",
    Milestone: "due|Tenggat|datetime-local;proof|Bukti hasil",
    Tugas:
      "due|Tenggat|datetime-local;start|Mulai tersedia|datetime-local;estimate|Estimasi menit|number|25;I|Kepentingan|60,100,30;B|Dampak|60,100,20;limit|Batas pengabaian (hari)|number;since|Hasil terakhir atau aktivasi|datetime-local;proof|Bukti hasil",
  };
  return (
    <section>
      <h2>
        {r.rev ? "Edit" : "Tambah"} {kind}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          let { parent, ...values } = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          if (
            !values.name.trim() ||
            (values.status === "Parkir" && !values.review) ||
            (values.limit && !values.since)
          )
            return alert(
              "Isi nama, tanggal review untuk Parkir, dan tanggal awal jika ada batas.",
            );
          if (values.url) {
            let u = new URL(values.url);
            if (u.protocol !== "https:" || u.username || u.password)
              return alert("Gunakan HTTPS tanpa kredensial.");
          }
          save({
            ...r,
            parent: parent || null,
            data: {
              ...d,
              ...values,
              name: values.name.trim(),
              completed:
                values.status === "Selesai" ? d.completed || Date.now() : null,
            },
          });
        }}
      >
        <div className="grid sm:grid-cols-2 gap-x-5">
          {kind !== "Area" && (
            <label>
              {kind === "Proyek" ? "Area" : "Proyek"}
              <select required name="parent" defaultValue={r.parent || ""}>
                <option value="">Pilih induk</option>
                {opts(
                  rows.filter(
                    (x) => x.kind === (kind === "Proyek" ? "Area" : "Proyek"),
                  ),
                )}
              </select>
            </label>
          )}
          {(
            "name|Nama;status|Status|Aktif,Terblokir,Parkir,Selesai,Dibatalkan;review|Tinjau parkir|datetime-local;" +
            fields[kind] +
            ";notes|Catatan|long"
          )
            .split(";")
            .map((f) => {
              let [k, l, t = "text", v = ""] = f.split("|"),
                props = {
                  name: k,
                  defaultValue: d[k] ?? (t.includes(",") ? t.split(",")[0] : v),
                };
              return (
                <label key={k}>
                  {l}
                  {t.includes(",") ? (
                    <select {...props}>
                      {t.split(",").map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : t === "long" ? (
                    <textarea {...props} />
                  ) : (
                    <input
                      {...props}
                      required={k === "name"}
                      type={t}
                      min={1}
                      max={k === "share" ? 100 : undefined}
                    />
                  )}
                </label>
              );
            })}
        </div>
        <p>
          Gunakan URL tanpa token. Kepentingan P1 / P2 / P3 = 100 / 60 / 30.
        </p>
        <div className="line">
          <button className="primary">Simpan</button>
          <button type="button" onClick={close}>
            Batal
          </button>
          {!!r.rev && (
            <button
              type="button"
              onClick={() =>
                confirm(
                  "Hapus beserta seluruh turunan dan riwayat sesi terkait?",
                ) && save(r, true)
              }
            >
              Hapus
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
function App() {
  let [user, U] = useState(db ? "" : "demo"),
    [rows, R] = useState<Item[]>([]),
    [page, P] = useState("Hari ini"),
    [kind, K] = useState("Tugas"),
    [edit, E] = useState<Item | null>(null),
    [msg, M] = useState(""),
    [now, N] = useState(Date.now()),
    [minutes, F] = useState(60),
    [next, X] = useState(""),
    [search, Q] = useState(""),
    [selected, S] = useState(""),
    [busy, L] = useState(false);
  useEffect(() => {
    db?.auth.onAuthStateChange((_, s) => {
      U(s?.user.id || "");
      if (!s) {
        S("");
        Q("");
        M("");
        R([]);
        E(null);
        P("Hari ini");
      }
    });
    let i = setInterval(() => N(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if (!user) return;
    let live = true;
    let load = () =>
      read()
        .then((x) => {
          if (live) R(x);
        })
        .catch((e) => live && M("Gagal memuat · " + e.message));
    load();
    let i = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("storage", load);
    return () => {
      live = false;
      clearInterval(i);
      window.removeEventListener("focus", load);
      window.removeEventListener("storage", load);
    };
  }, [user]);
  function go(p: string) {
    P(p);
    E(null);
    Q("");
    M("");
    window.scrollTo(0, 0);
  }
  async function save(r: Item, del = false, target = page) {
    if (busy) return;
    if (del && active) {
      let task = get(active.parent),
        project = get(task?.parent);
      if ([active.parent, task?.parent, project?.parent].includes(r.id)) {
        M("Akhiri sesi fokus sebelum menghapus.");
        window.scrollTo(0, 0);
        return;
      }
    }
    L(true);
    try {
      await write(r, del);
      R(await read());
      go(target);
      M(del ? "Dihapus" : "Tersimpan");
    } catch (e: any) {
      M("Periksa koneksi atau muat ulang · " + e.message);
      window.scrollTo(0, 0);
    } finally {
      L(false);
    }
  }
  useEffect(() => {
    let i = setInterval(() => {
      if (
        d?.running &&
        d.device === device &&
        !busy &&
        Date.now() - d.beat < 45000 &&
        navigator.onLine
      ) {
        let t = Date.now(),
          ms = elapsed(d, t);
        write({
          ...active!,
          data: { ...d, ms, tick: t, beat: t, running: ms < d.duration },
        })
          .then(read)
          .then(R)
          .catch(() => M("Sesi berubah atau koneksi terputus. Muat ulang."));
      }
    }, 15000);
    return () => clearInterval(i);
  }, [rows, busy]);
  if (!user)
    return (
      <main>
        <h1>ALADZAN</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            let f = new FormData(e.currentTarget);
            let { error } = await db!.auth.signInWithPassword({
              email: String(f.get("email")),
              password: String(f.get("password")),
            });
            M(error?.message || "");
          }}
        >
          <label>
            Email
            <input required type="email" name="email" />
          </label>
          <label>
            Kata sandi
            <input required type="password" name="password" />
          </label>
          <button>Masuk</button>
          {msg}
        </form>
      </main>
    );
  let get = (id: any) => rows.find((x) => x.id === id),
    tasks = rows.filter((x) => x.kind === "Tugas"),
    sessions = rows.filter((x) => x.kind === "Sesi"),
    active = sessions.find((x) => !x.data.end),
    d = active?.data,
    used = d ? elapsed(d, now) : 0,
    stale = d?.running && now - d.beat > 45000;
  let list = rank(rows, now, minutes, Date.parse(next) || 0);
  function open(x: Item) {
    go("Pekerjaan");
    K(x.kind);
    E(x);
  }
  function focus(x: Item) {
    S(x.id);
    go("Fokus");
  }
  function update(fields: any) {
    if (active) save({ ...active, data: { ...d, ...fields } });
  }
  function finish(stop: boolean) {
    let result = prompt("Hasil sesi (opsional)", "");
    if (result === null) return;
    let end = Date.now(),
      ms = elapsed(d, end);
    update({
      end,
      ms,
      running: false,
      result,
      stop,
      pause: end - d!.started - ms,
      restUntil: stop ? end : end + d!.rest * 60000,
    });
  }
  let last = sessions
    .filter((x) => x.data.end)
    .sort((x, y) => y.data.end - x.data.end)[0]?.data;
  let timer =
    active && d ? (
      <article className="hero">
        <small>
          {used >= d.duration
            ? "WAKTU HABIS · Selesaikan sesi untuk istirahat"
            : "FOKUS"}{" "}
          · {get(active.parent)?.data.name}
        </small>
        <h1 className="tabular-nums">{fmt(d.duration - used)}</h1>
        <p>
          Fokus {fmt(used)} · Jeda {fmt(Math.max(0, now - d.started - used))}
        </p>
        {d.device !== device ? (
          <button
            onClick={() =>
              confirm("Alihkan sesi dan jeda pada perangkat ini?") &&
              update({ device, running: false, ms: d.ms })
            }
          >
            Ambil alih
          </button>
        ) : stale ? (
          <>
            <p>Waktu tanpa sinyal terdeteksi. Tetap hitung sebagai fokus?</p>
            <button onClick={() => update({ ms: used, running: false })}>
              Hitung
            </button>{" "}
            <button onClick={() => update({ running: false })}>
              Abaikan selang
            </button>
          </>
        ) : (
          <div className="line">
            {used < d.duration && (
              <button
                onClick={() =>
                  update({
                    ms: elapsed(d, Date.now()),
                    tick: Date.now(),
                    beat: Date.now(),
                    running: !d.running,
                  })
                }
              >
                {d.running ? "Jeda" : "Lanjut"}
              </button>
            )}
            <button onClick={() => finish(true)}>Stop</button>
            <button onClick={() => finish(false)}>Selesai sesi</button>
          </div>
        )}
      </article>
    ) : null;
  let cards = list
    .slice(0, 3)
    .map(({ r, score, must, fits, I, D, N, B, W, project }, i) => (
      <article key={r.id} className={!i ? "hero" : ""}>
        <div className="line">
          <small>
            0{i + 1}　/　{project}
          </small>
          <span className="score">{score.toFixed(1)}</span>
        </div>
        <h2 className="my-3 text-2xl">{r.data.name}</h2>
        <p>
          {must ? "Wajib · " : ""}
          {Date.parse(r.data.due) < now
            ? "Terlambat"
            : N === 100
              ? "Batas pengabaian tercapai"
              : D
                ? "Tenggat " + r.data.due.replace("T", " ")
                : "Prioritas berdasarkan dampak & alokasi"}{" "}
          · {r.data.estimate || 25} menit
        </p>
        <p>
          Penting {I} · Tenggat {D} · Pengabaian {Math.round(N)} · Dampak {B} ·
          Keseimbangan {W}
        </p>
        <div className="line mt-5">
          <button onClick={() => (fits ? focus(r) : open(r))}>
            {fits ? "Mulai fokus" : "Pecah tugas"}
          </button>
          <button onClick={() => open(r)}>Detail</button>
        </div>
      </article>
    ));
  return (
    <main>
      <header>
        <b className="tracking-widest">
          ◭　ALADZAN　<span className="font-normal">Work OS</span>
        </b>
        <small>
          {db ? (
            <button onClick={() => db!.auth.signOut()}>Keluar</button>
          ) : (
            "DEMO · Lokal di browser"
          )}
        </small>
      </header>
      <nav>
        {["Hari ini", "Pekerjaan", "Workspace", "Fokus", "Review"].map((x) => (
          <button
            key={x}
            className={x === page ? "primary" : ""}
            onClick={() => go(x)}
          >
            {x}
          </button>
        ))}
      </nav>
      <div role="status">{busy ? "Menyimpan…" : msg}</div>
      {page === "Hari ini" ? (
        <>
          <small>
            {new Date(now).toLocaleDateString("id", { dateStyle: "full" })}
          </small>
          <h1>Prioritas hari ini</h1>
          <div className="grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-x-6">
            <div>
              {cards.length ? cards : <article>Belum ada tugas siap.</article>}
            </div>
            <aside>
              {timer}
              <section>
                <h2>Waktu tersedia</h2>
                <label>
                  Menit
                  <input
                    type="number"
                    min="1"
                    value={minutes}
                    onChange={(e) => F(+e.target.value)}
                  />
                </label>
                <label>
                  Blok berikutnya
                  <input
                    type="datetime-local"
                    value={next}
                    onChange={(e) => X(e.target.value)}
                  />
                </label>
                <p>Agenda & aktivitas komputer belum tersedia.</p>
                <button onClick={() => open({ ...item("Tugas", ""), rev: 0 })}>
                  + Tambah tugas
                </button>
              </section>
            </aside>
          </div>
        </>
      ) : page === "Pekerjaan" || page === "Workspace" ? (
        edit ? (
          <Editor
            key={edit.id}
            r={edit}
            rows={rows}
            save={save}
            close={() => E(null)}
          />
        ) : (
          <>
            <h1>{page}</h1>
            {page === "Pekerjaan" && (
              <nav>
                {kinds.map((k) => (
                  <button
                    key={k}
                    className={kind === k ? "primary" : ""}
                    onClick={() => {
                      K(k);
                      Q("");
                    }}
                  >
                    {k}
                  </button>
                ))}
                <button onClick={() => open({ ...item(kind, ""), rev: 0 })}>
                  + Tambah {kind}
                </button>
              </nav>
            )}
            {page === "Workspace" && !rows.some((x) => x.kind === "Proyek") && (
              <p>Buat area dan proyek di Pekerjaan untuk mengisi workspace.</p>
            )}
            <input
              placeholder="Cari nama atau catatan"
              value={search}
              onChange={(e) => Q(e.target.value)}
            />
            {rows
              .filter(
                (x) =>
                  x.kind === (page === "Workspace" ? "Proyek" : kind) &&
                  JSON.stringify(x.data)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )
              .map((x) => {
                let a = x.data;
                return (
                  <article key={x.id}>
                    <div className="line">
                      <h2>{a.name}</h2>
                      <button onClick={() => open(x)}>Edit</button>
                    </div>
                    <p>
                      {get(x.parent)?.data.name} · {a.status || "Aktif"}{" "}
                      {a.due?.replace("T", " ")}
                    </p>
                    <p className="whitespace-pre-wrap">{a.notes}</p>
                    {x.kind === "Tugas" && a.status !== "Selesai" && (
                      <button
                        onClick={() =>
                          save({
                            ...x,
                            data: {
                              ...a,
                              status: "Selesai",
                              completed: Date.now(),
                            },
                          })
                        }
                      >
                        Tandai selesai
                      </button>
                    )}
                    {page === "Workspace" && (
                      <>
                        <b>{a.goal}</b>
                        <p>
                          {rows
                            .filter(
                              (y) =>
                                y.parent === x.id && y.kind === "Milestone",
                            )
                            .map((y) => y.data.name)
                            .join(" · ")}
                        </p>
                        <p className="whitespace-pre-wrap">{a.runbook}</p>
                        <p>{a.next}</p>
                        {a.command && (
                          <>
                            <small>
                              {a.label} · {a.shell} · {a.folder}
                            </small>
                            <code>{a.command}</code>
                            <button
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(
                                    a.command,
                                  );
                                  M("Perintah disalin");
                                } catch {
                                  M("Salin manual dari kotak perintah");
                                }
                                window.scrollTo(0, 0);
                              }}
                            >
                              Salin perintah
                            </button>{" "}
                          </>
                        )}
                        {/^https:\/\//i.test(a.url) && (
                          <a href={a.url} target="_blank" rel="noreferrer">
                            Buka tautan ↗
                          </a>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
          </>
        )
      ) : page === "Fokus" ? (
        <>
          <h1>Ruang fokus</h1>
          {timer || (
            <section>
              {last?.restUntil > now && (
                <h2>Istirahat {fmt(last.restUntil - now)}</h2>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!navigator.onLine) return M("Mulai saat online");
                  let f = new FormData(e.currentTarget),
                    id = String(f.get("task")),
                    t = Date.now();
                  save({
                    ...item("Sesi", get(id)!.data.name, id, {
                      started: t,
                      beat: t,
                      tick: t,
                      ms: 0,
                      running: true,
                      device,
                      duration: Number(f.get("duration")) * 60000,
                      rest: Number(f.get("rest")),
                      area: get(get(id)?.parent)?.parent,
                    }),
                    rev: 0,
                  });
                }}
              >
                <label>
                  Tugas
                  <select
                    required
                    name="task"
                    key={selected || list[0]?.r.id}
                    defaultValue={selected || list[0]?.r.id}
                  >
                    {opts(list.map((x) => x.r))}
                  </select>
                </label>
                <label>
                  Preset
                  <select
                    onChange={(e) => {
                      let f = e.target.form!;
                      [f.duration.value, f.rest.value] =
                        e.target.value.split("/");
                    }}
                  >
                    {["25/5", "30/5", "50/10"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Fokus (menit)
                  <input
                    type="number"
                    name="duration"
                    min="1"
                    required
                    defaultValue="25"
                  />
                </label>
                <label>
                  Istirahat (menit)
                  <input
                    type="number"
                    name="rest"
                    min="1"
                    required
                    defaultValue="5"
                  />
                </label>
                <button className="primary">Mulai</button>
              </form>
            </section>
          )}
        </>
      ) : (
        <>
          <h1>Review</h1>
          {[new Date(now).setHours(0, 0, 0, 0), week(now)].map((start, i) => {
            let s = sessions.filter((x) => x.data.end >= start);
            return (
              <section key={i}>
                <h2>{i ? "Minggu ini" : "Hari ini"}</h2>
                <p>
                  {tasks.filter((x) => x.data.completed >= start).length} tugas
                  selesai · {s.length} sesi
                </p>
                <b>
                  Fokus {fmt(s.reduce((n, x) => n + x.data.ms, 0))} · Jeda{" "}
                  {fmt(s.reduce((n, x) => n + x.data.pause, 0))}
                </b>
                {rows
                  .filter((x) => x.kind === "Area")
                  .map((x) => (
                    <p key={x.id}>
                      {x.data.name} ·{" "}
                      {fmt(
                        s.reduce(
                          (n, y) => n + (y.data.area === x.id ? y.data.ms : 0),
                          0,
                        ),
                      )}
                    </p>
                  ))}
              </section>
            );
          })}
          <p>
            {list.filter((x) => x.due < now).length} terlambat ·{" "}
            {list.filter((x) => x.N === 100).length} terabaikan
          </p>
          {sessions
            .filter((x) => x.data.result)
            .map((x) => (
              <p key={x.id}>
                {x.data.name} · {x.data.result}
              </p>
            ))}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(incomplete ? <main>Lengkapi kedua variabel Supabase di .env.local</main> : <App />);

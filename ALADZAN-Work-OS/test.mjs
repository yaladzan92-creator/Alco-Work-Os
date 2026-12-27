import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { rank, seed, elapsed, day } from "./core.ts";
test("score, order, exclusions, fit, mandatory", () => {
  let rows = seed(),
    now = Date.now(),
    calc = () => rank(rows, now, 30, 0);
  assert.deepEqual(
    calc().map((x) => x.score),
    [92.5, 18],
  );
  let a = rows[4].data;
  a.status = "Parkir";
  a.review = new Date(now + day).toISOString();
  assert.equal(calc().length, 1);
  a.status = "Aktif";
  a.limit = 0;
  a.estimate = 70;
  assert.equal(calc()[0].score, 18);
  a.due = new Date(now - day).toISOString();
  assert.equal(calc()[0].D, 100);
  a.start = new Date(now + day).toISOString();
  assert.equal(calc().length, 1);
});
test("paused and capped", () => {
  let d = { ms: 2000, tick: 1000, duration: 5000, running: false };
  assert.equal(elapsed(d, 9000), 2000);
  d.running = true;
  assert.equal(elapsed(d, 9000), 5000);
});
test("RLS, FK, active session", async () => {
  const pg = new PGlite();
  const sql = (s) => pg.exec(s);
  const [a, b, x, y, z, t, u] = Array.from(
    { length: 7 },
    () => "'" + crypto.randomUUID() + "'",
  );
  await sql(
    `create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values(${a}),(${b});create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;grant usage on schema auth to authenticated;`,
  );
  await sql(readFileSync("supabase/001.sql", "utf8"));
  const add = (id, k, p = "null") =>
    sql(`insert into work(id,kind,parent,data) values(${id},'${k}',${p},'{}')`);
  await sql("set role authenticated;set app.uid=" + a);
  await add(x, "Area");
  await add(y, "Proyek", x);
  await add(z, "Tugas", y);
  await add(t, "Sesi", z);
  await assert.rejects(add(u, "Sesi", z), { code: "23505" });
  await sql("set app.uid=" + b);
  for (let q of [
    "select * from work",
    "update work set rev=3 returning *",
    "delete from work returning *",
  ])
    assert.equal((await sql(q))[0].rows.length, 0);
  await assert.rejects(add(u, "Proyek", x), { code: "23503" });
  await assert.rejects(
    sql(`insert into work(owner,id,kind,data) values(${a},${u},'Area','{}')`),
    { code: "42501" },
  );
  await add(u, "Area");
  await sql("set app.uid=" + a);
  assert.equal((await sql("select * from work"))[0].rows.length, 4);
  await pg.close();
});

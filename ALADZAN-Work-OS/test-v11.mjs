import { test } from "node:test";
import assert from "node:assert/strict";
import { seed, rank, item, elapsed } from "./core.ts";
import { templateOf, safeLink, linksOf, notesOf, commandsOf, progressOf, projectSessions, templates, contentStages } from "./templates.ts";

test("v1.0 data remains usable and template inferred",()=>{
  const rows=seed();
  assert.equal(templateOf(rows[0]),"marketing");
  assert.equal(templateOf(rows[1]),"product");
  assert.equal(templateOf(item("Area","Sekolah",null,{template:"content"})),"content");
  assert.equal(linksOf(rows[2])[0].url,"https://example.org");
  assert.equal(commandsOf(rows[2])[0].command,"npm run dev");
  assert.equal(notesOf(rows[2])[0].body,"Periksa rancangan iklan.");
  assert.deepEqual(rank(rows,Date.now(),60,0).map(r=>r.score),[92.5,18]);
  assert.equal(templates.length,5);
  assert.equal(contentStages.length,8);
});
test("new arrays override legacy fields, including intentionally empty arrays",()=>{
  const x=item("Proyek","old",null,{notes:"old",url:"https://example.org",command:"old",noteItems:[],links:[],commands:[]});
  assert.deepEqual(notesOf(x),[]);
  assert.deepEqual(linksOf(x),[]);
  assert.deepEqual(commandsOf(x),[]);
  for(const u of ["javascript:alert(1)","http://example.org","https://u:p@example.org","not a URL"])assert.equal(safeLink(u),false);
  assert.equal(safeLink("https://example.org/a"),true);
});
test("progress uses actual milestones first, with tasks fallback and no data distinguished",()=>{
  const p=item("Proyek","APF"),t=item("Tugas","A",p.id,{status:"Selesai"}),m=item("Milestone","Target",p.id);
  assert.equal(progressOf([p],p.id).percent,null);
  assert.equal(progressOf([p,t],p.id).percent,100);
  assert.equal(progressOf([p,t,m],p.id).percent,0);
  m.data.status="Selesai";
  assert.equal(progressOf([p,t,m],p.id).percent,100);
});
test("project history filters by task and ignores active sessions",()=>{
  const rows=seed();
  assert.equal(projectSessions(rows,rows[3].id).length,1);
  assert.equal(projectSessions(rows,rows[2].id).length,0);
  rows.push(item("Sesi","active",rows[5].id,{ms:20}));
  assert.equal(projectSessions(rows,rows[3].id).length,1);
  assert.equal(elapsed({ms:2000,tick:1000,duration:5000,running:true},9000),5000);
});

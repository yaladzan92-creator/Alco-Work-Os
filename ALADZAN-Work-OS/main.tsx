import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { item, rank, elapsed, week, type Item } from "./core";
import { read, write, db, incomplete } from "./storage";
import { templates, templateOf, contentStages, notesOf, type TemplateId, type Note, projectSessions } from "./templates";
import { AreaCards, Progress, Workspace, Notes, Links } from "./workspace";
import "./style.css";
if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
const device = (sessionStorage.device ||= crypto.randomUUID());
const fmt = (n: number) => [Math.floor(Math.max(0,n)/60000), Math.floor(Math.max(0,n)/1000)%60].map(v=>String(v).padStart(2,"0")).join(":");
const opts = (rows: Item[]) => rows.map(x=><option key={x.id} value={x.id}>{x.data.name}</option>);
const newItem = (kind:string,name="",parent:string|null=null,data={}) => ({...item(kind,name,parent,data),rev:0});
const statusOptions=["Aktif","Terblokir","Parkir","Selesai","Dibatalkan"];

function Editor({r,rows,save,close}: {r:Item;rows:Item[];save:(r:Item,del?:boolean)=>void;close:()=>void}) {
  const d=r.data, kind=r.kind;
  const [status,T]=useState(d.status||"Aktif");
  const [advanced,A]=useState(Boolean(d.limit||d.start||d.review));
  const title=kind==="Milestone"?"Target pencapaian":kind;
  return <section className="editor"><div className="line"><h2>{r.rev?"Edit":"Tambah"} {title}</h2><button onClick={close}>Tutup</button></div>
    <form onSubmit={e=>{e.preventDefault();const {parent,...v}=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;if(!v.name.trim()||(status==="Parkir"&&!v.review&&!d.review)||(v.limit&&!v.since))return alert("Isi nama, tanggal review untuk Parkir, dan tanggal awal bila ada batas pengabaian.");save({...r,parent:parent||null,data:{...d,...v,status,name:v.name.trim(),completed:status==="Selesai"?d.completed||Date.now():null}});}}>
      <label>Nama<input name="name" required defaultValue={d.name}/></label>
      {kind!=="Area"&&<label>{kind==="Proyek"?"Area":"Proyek"}<select name="parent" required defaultValue={r.parent||""}><option value="">Pilih induk</option>{opts(rows.filter(x=>x.kind===(kind==="Proyek"?"Area":"Proyek")))}</select></label>}
      {kind==="Area"&&<div className="form-grid"><label>Template<select name="template" defaultValue={d.template||templateOf(r)}>{templates.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label><label>Ikon (opsional)<input name="icon" defaultValue={d.icon||""} maxLength={8}/></label><label>Target waktu mingguan (%)<input name="share" type="number" min="0" max="100" defaultValue={d.share??""}/></label></div>}
      {kind==="Proyek"&&<><label>Tujuan<textarea name="goal" defaultValue={d.goal||""}/></label><label>Langkah berikutnya<input name="next" defaultValue={d.next||""}/></label></>}
      {kind!=="Area"&&<label>Tenggat (opsional)<input name="due" type="datetime-local" defaultValue={d.due||""}/></label>}
      {kind==="Tugas"&&<div className="form-grid"><label>Estimasi menit<input name="estimate" type="number" min="1" defaultValue={d.estimate||25}/></label><label>Kepentingan<select name="I" defaultValue={d.I??60}><option value="100">Tinggi (P1)</option><option value="60">Sedang (P2)</option><option value="30">Rendah (P3)</option></select></label><label>Dampak<select name="B" defaultValue={d.B??60}><option value="100">Tinggi</option><option value="60">Sedang</option><option value="20">Rendah</option></select></label></div>}
      <label>Status<select name="status" value={status} onChange={e=>T(e.target.value)}>{statusOptions.map(s=><option key={s}>{s}</option>)}</select></label>
      {(status==="Parkir")&&<label>Tinjau parkir<input name="review" type="datetime-local" required defaultValue={d.review||""}/></label>}
      {kind==="Tugas"&&<><button type="button" className="subtle" onClick={()=>A(!advanced)}>{advanced?"Sembunyikan":"Pengaturan prioritas lanjutan"}</button>{advanced&&<><label>Mulai tersedia<input name="start" type="datetime-local" defaultValue={d.start||""}/></label><label>Batas pengabaian (hari)<input name="limit" type="number" min="1" defaultValue={d.limit||""}/></label><label>Hasil terakhir atau aktivasi<input name="since" type="datetime-local" defaultValue={d.since||""}/></label></>}</>}
      {(kind==="Milestone"||kind==="Tugas")&&<><label>Catatan<textarea name="notes" defaultValue={d.notes||""}/></label><label>Bukti hasil<input name="proof" defaultValue={d.proof||""}/></label></>}
      <div className="actions"><button className="primary">Simpan</button><button type="button" onClick={close}>Batal</button>{!!r.rev&&<button type="button" className="danger" onClick={()=>{if(confirm("Hapus beserta seluruh turunan dan riwayat sesi terkait?"))save(r,true);}}>Hapus</button>}</div>
    </form>
  </section>;
}

function App() {
  const [user,U]=useState(db?"":"demo"), [rows,R]=useState<Item[]>([]), [page,P]=useState("Beranda"), [areaId,AI]=useState(""), [projectId,PI]=useState(""), [edit,E]=useState<Item|null>(null), [msg,M]=useState(""), [now,N]=useState(Date.now()), [minutes,F]=useState(60), [next,X]=useState(""), [busy,L]=useState(false), [focusTarget,FT]=useState<{project:string;task?:string}|null>(null), [finishStop,FS]=useState<boolean|null>(null), [quick,Q]=useState(false), [loading,LD]=useState(true);
  const lock=useRef(false);
  useEffect(()=>{
    const sub=db?.auth.onAuthStateChange((_,s)=>{U(s?.user.id||"");if(!s){R([]);E(null);P("Beranda");AI("");PI("");FT(null);FS(null);Q(false);M("");}});
    const i=setInterval(()=>N(Date.now()),1000);
    return()=>{clearInterval(i);sub?.data.subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    if(!user)return;
    let live=true;LD(true);
    const load=()=>read().then(x=>{if(live){R(x);LD(false);}}).catch(e=>{if(live){M("Gagal memuat: "+e.message);LD(false);}});
    load();const i=setInterval(load,30000);
    window.addEventListener("focus",load);window.addEventListener("storage",load);
    return()=>{live=false;clearInterval(i);window.removeEventListener("focus",load);window.removeEventListener("storage",load);};
  },[user]);
  const get=(id:any)=>rows.find(x=>x.id===id);
  const tasks=rows.filter(x=>x.kind==="Tugas"), sessions=rows.filter(x=>x.kind==="Sesi"), active=sessions.find(x=>!x.data.end), d=active?.data, used=d?elapsed(d,now):0, stale=d?.running&&now-d.beat>45000;
  const list=rank(rows,now,minutes,Date.parse(next)||0);
  const area=get(areaId), project=get(projectId);
  const last=sessions.filter(x=>x.data.end).sort((a,b)=>b.data.end-a.data.end)[0];
  const lastProject=get(get(last?.parent)?.parent);
  const activeProject=get(get(active?.parent)?.parent);
  const resumeProject=activeProject||lastProject;
  const resumeLast=resumeProject?projectSessions(rows,resumeProject.id)[0]:undefined;
  function go(p:string){P(p);E(null);M("");FT(null);Q(false);window.scrollTo(0,0);}
  function openArea(a:Item){AI(a.id);PI("");go("Area");}
  function openProject(p:Item){PI(p.id);AI(p.parent||"");go("Proyek");}
  function startArea(t:TemplateId){const v=templates.find(v=>v.id===t)!;E(newItem("Area",t==="blank"?"":v.name,null,{template:t}));}
  async function mutate(fn:()=>Promise<void>,success="Tersimpan") {
    if(lock.current)return false;
    lock.current=true;L(true);
    try {await fn();R(await read());M(success);return true;}
    catch(e:any){M("Periksa koneksi atau muat ulang: "+(e?.message||String(e)));return false;}
    finally{lock.current=false;L(false);}
  }
  async function save(r:Item,del=false) {
    if(del&&active&&[active.parent,activeProject?.id,activeProject?.parent].includes(r.id)){M("Akhiri sesi sebelum menghapus.");return false;}
    return mutate(()=>write(r,del),del?"Dihapus":"Tersimpan");
  }
  async function saveEditor(r:Item,del=false){
    if(await save(r,del)){
      E(null);
      if(del&&r.id===projectId){PI("");P("Area");}else if(del&&r.id===areaId){AI("");P("Area Kerja");}
      else if(!del&&r.kind==="Area"){AI(r.id);P("Area");}
      else if(!del&&r.kind==="Proyek"){PI(r.id);AI(r.parent||"");P("Proyek");}
    }
  }
  useEffect(()=>{
    if(!active||!d?.running||d.device!==device)return;
    const i=setInterval(async()=>{
      if(lock.current||Date.now()-d.beat>=45000||!navigator.onLine)return;
      lock.current=true;
      try{const t=Date.now(),ms=elapsed(d,t);await write({...active,data:{...d,ms,tick:t,beat:t,running:ms<d.duration}});R(await read());}
      catch{M("Sesi berubah atau koneksi terputus. Muat ulang.");}
      finally{lock.current=false;}
    },15000);
    return()=>clearInterval(i);
  },[active?.id,active?.rev,user]);
  function focus(x:Item){if(active){if(active.parent===x.id)document.querySelector(".focus-bar")?.scrollIntoView({behavior:"smooth",block:"start"});else M("Selesaikan sesi aktif sebelum memulai sesi baru.");return;}FT({project:x.parent||"",task:x.id});}
  function focusProject(p:Item){if(active){if(activeProject?.id===p.id)document.querySelector(".focus-bar")?.scrollIntoView({behavior:"smooth",block:"start"});else M("Masih ada sesi fokus aktif.");return;}FT({project:p.id,task:list.find(x=>x.r.parent===p.id)?.r.id});}
  async function startFocus(f:HTMLFormElement){
    if(!focusTarget||active||!navigator.onLine)return M("Sesi tidak dapat dimulai saat offline atau ketika sesi lain aktif.");
    const v=Object.fromEntries(new FormData(f)) as Record<string,string>;
    const p=get(focusTarget.project), t=Date.now(), dur=Number(v.duration), rest=Number(v.rest);
    if(!p||!Number.isFinite(dur)||dur<1||!Number.isFinite(rest)||rest<1)return;
    const chosen=v.task?get(v.task):undefined;
    if(v.task&&(!chosen||chosen.parent!==p.id||!list.some(x=>x.r.id===chosen.id)))return M("Tugas tidak tersedia.");
    if(!chosen&&!v.taskName?.trim())return M("Isi nama tugas.");
    if([p,get(p.parent)].some(x=>x?.data.status&&x.data.status!=="Aktif"&&!(x.data.status==="Parkir"&&Date.parse(x.data.review)<=Date.now())))return M("Proyek atau area tidak aktif.");
    const task=chosen||newItem("Tugas",v.taskName.trim(),p.id,{estimate:dur,I:60,B:60,status:"Aktif"});
    if(await mutate(async()=>{
      if(!chosen)await write(task);
      await write(newItem("Sesi",task.data.name,task.id,{started:t,beat:t,tick:t,ms:0,running:true,device,duration:dur*60000,rest,area:p.parent}));
    },"Sesi fokus dimulai")){FT(null);PI(p.id);AI(p.parent||"");P("Proyek");}
  }
  function update(fields:Record<string,any>){if(active)return save({...active,data:{...d,...fields}});}
  async function openFinish(stop:boolean){if(!d)return;if(d.running){const ok=await update({ms:elapsed(d,Date.now()),running:false});if(!ok)return;}FS(stop);}
  async function finish(f:HTMLFormElement){
    if(!active||!d)return;
    const v=Object.fromEntries(new FormData(f)) as Record<string,string>;
    const end=Date.now(),ms=elapsed(d,end),stop=finishStop===true;
    if(await update({end,ms,running:false,result:v.result.trim(),blocker:v.blocker.trim(),next:v.next.trim(),stop,pause:Math.max(0,end-d.started-ms),restUntil:stop?end:end+d.rest*60000})){FS(null);}
  }
  function quickSave(f:HTMLFormElement){
    const v=Object.fromEntries(new FormData(f)) as Record<string,string>, owner=get(v.owner);
    if(!owner||!v.title.trim()||!v.body.trim())return;
    const t=Date.now(), n:Note={id:crypto.randomUUID(),title:v.title.trim(),body:v.body.trim(),category:"Umum",pinned:false,created:t,updated:t};
    save({...owner,data:{...owner.data,notes:"",noteItems:[...notesOf(owner),n]}}).then(ok=>{if(ok)Q(false);});
  }
  if(!user)return <main className="login"><section><h1>ALADZAN Work OS</h1><form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget),{error}=await db!.auth.signInWithPassword({email:String(f.get("email")),password:String(f.get("password"))});M(error?.message||"");}}><label>Email<input required type="email" name="email"/></label><label>Kata sandi<input required type="password" name="password"/></label><button className="primary">Masuk</button><p role="status">{msg}</p></form></section></main>;
  const availableFocus=focusTarget?list.filter(x=>x.r.parent===focusTarget.project).map(x=>x.r):[];
  const timer=active&&d?<section className="focus-bar"><div><small>Fokus berjalan · {activeProject?.data.name}</small><strong>{get(active.parent)?.data.name||active.data.name}</strong></div><div className="timer-number tabular-nums">{fmt(d.duration-used)}</div><div className="actions">
    {d.device!==device?<button onClick={()=>{if(confirm("Alihkan dan jeda sesi?"))update({device,running:false,ms:d.ms});}}>Ambil alih</button>:stale?<><span>Waktu tanpa sinyal</span><button onClick={()=>update({ms:used,running:false})}>Hitung</button><button onClick={()=>update({running:false})}>Abaikan selang</button></>:<>{used<d.duration&&<button onClick={()=>update({ms:elapsed(d,Date.now()),tick:Date.now(),beat:Date.now(),running:!d.running})}>{d.running?"Jeda":"Lanjut"}</button>}<button onClick={()=>openFinish(true)}>Stop</button><button className="primary" onClick={()=>openFinish(false)}>Selesai sesi</button></>}
    {activeProject&&<button onClick={()=>openProject(activeProject)}>Buka proyek</button>}
  </div></section>:last?.data.restUntil>now?<section className="focus-bar"><strong>Istirahat {fmt(last.data.restUntil-now)}</strong></section>:null;
  const projects=rows.filter(x=>x.kind==="Proyek"&&x.parent===areaId);
  const projectCard=(p:Item)=><article className="project-card" key={p.id}><div className="line"><h2>{p.data.name}</h2><span className="tag">{p.data.status||"Aktif"}</span></div>{p.data.goal&&<p>{p.data.goal}</p>}<Progress rows={rows} id={p.id}/><button className="primary" onClick={()=>openProject(p)}>Buka ruang kerja →</button></article>;
  return <main>
    <header><div className="brand"><span className="brand-mark">A</span><div><b>ALADZAN <span>Work OS</span></b><small>v1.1</small></div></div><div className="actions"><span className="tag">{db?"Cloud":"DEMO · Lokal di browser"}</span>{db&&<button onClick={()=>db!.auth.signOut()}>Keluar</button>}</div></header>
    <nav className="main-nav">{["Beranda","Area Kerja","Statistik & Evaluasi"].map(x=><button key={x} className={page===x||x==="Area Kerja"&&["Area","Proyek"].includes(page)?"primary":""} onClick={()=>go(x)}>{x}</button>)}<button onClick={()=>{E(null);FT(null);Q(true);}}>+ Catatan cepat</button></nav>
    <div className="status-line" role="status">{busy?"Menyimpan…":msg}</div>
    {timer}
    {loading?<p>Memuat ruang kerja…</p>:edit?<Editor key={edit.id} r={edit} rows={rows} save={saveEditor} close={()=>E(null)}/>:page==="Beranda"?<>
      <div className="line"><div><small>{new Date(now).toLocaleDateString("id-ID",{dateStyle:"full"})}</small><h1>Apa yang ingin dikerjakan?</h1></div><button onClick={()=>startArea("blank")}>+ Area kerja</button></div>
      {resumeProject&&<section className="resume-card"><small>LANJUTKAN PEKERJAAN</small><h2>{resumeProject.data.name}</h2><p>Terakhir: {resumeLast?.data.result||"Belum ada hasil sesi."}</p><p>Berikutnya: {resumeLast?.data.next||resumeProject.data.next||"Buka ruang kerja dan pilih tugas."}</p><button className="primary" onClick={()=>openProject(resumeProject)}>Lanjutkan bekerja →</button></section>}
      <h2 className="section-title">Area kerja saya</h2><AreaCards rows={rows} open={openArea} create={startArea}/>
      <h2 className="section-title">Rekomendasi hari ini</h2><div className="recommend-grid">{list.slice(0,3).map(r=><article key={r.r.id}><div className="line"><small>{r.project}</small><span className="score">{r.score.toFixed(1)}</span></div><h2>{r.r.data.name}</h2><p>{r.due<now?"Terlambat":r.N===100?"Batas pengabaian tercapai":r.D?"Tenggat "+r.r.data.due.replace("T"," "):"Prioritas berdasarkan dampak dan alokasi"} · {r.r.data.estimate||25} menit</p><details><summary>Alasan skor</summary><p>Kepentingan {r.I} · Tenggat {r.D} · Pengabaian {Math.round(r.N)} · Dampak {r.B} · Keseimbangan {r.W}</p></details><div className="actions"><button className="primary" onClick={()=>r.fits?focus(r.r):E(r.r)}>{r.fits?"Mulai fokus":"Pecah tugas"}</button><button onClick={()=>{const p=get(r.r.parent);if(p)openProject(p);}}>Buka ruang kerja</button></div></article>)}</div>{!list.length&&<p>Belum ada tugas siap. Buat area atau proyek untuk mulai.</p>}
      <details className="availability"><summary>Atur waktu tersedia</summary><div className="form-grid"><label>Menit<input type="number" min="1" value={minutes} onChange={e=>F(Math.max(1,+e.target.value))}/></label><label>Blok berikutnya<input type="datetime-local" value={next} onChange={e=>X(e.target.value)}/></label></div><p>Kalender dan aktivitas komputer belum terhubung.</p></details>
    </>:page==="Area Kerja"?<><div className="line"><h1>Area kerja</h1><button className="primary" onClick={()=>startArea("blank")}>+ Area kerja</button></div><AreaCards rows={rows} open={openArea} create={startArea}/></>:page==="Area"&&area?<><button className="back" onClick={()=>go("Area Kerja")}>← Semua area</button><div className="line"><div><small>{templates.find(t=>t.id===templateOf(area))?.name}</small><h1>{area.data.icon} {area.data.name}</h1></div><div className="actions"><button onClick={()=>E(area)}>Edit area</button><button className="primary" onClick={()=>E(newItem("Proyek","",area.id))}>+ {templateOf(area)==="marketing"?"Kampanye":templateOf(area)==="content"?"Konten":templateOf(area)==="daily"?"Ruang tugas":"Proyek"}</button></div></div>
      {templateOf(area)==="content"?<div className="stage-grid">{contentStages.map((s,i)=><div className="stage" key={s}><h3>{s}</h3>{projects.filter(p=>(p.data.stage||contentStages[0])===s).map(projectCard)}{!projects.some(p=>(p.data.stage||contentStages[0])===s)&&<small>Belum ada konten</small>}</div>)}</div>:<div className="area-grid">{projects.map(projectCard)}</div>}
      {!projects.length&&<p>Belum ada ruang kerja. Tambahkan satu untuk mulai.</p>}<div className="workspace-grid"><Notes key={area.id} owner={area} save={save}/><Links owner={area} save={save}/></div>
    </>:page==="Proyek"&&project?<Workspace key={project.id} project={project} area={get(project.parent)} rows={rows} save={save} open={E} focus={focus} startProject={()=>focusProject(project)} notify={M} activeTask={active?.parent||undefined} back={()=>{const a=get(project.parent);if(a)openArea(a);else go("Area Kerja");}}/>:page==="Statistik & Evaluasi"?<>
      <h1>Statistik & Evaluasi</h1>{[new Date(now).setHours(0,0,0,0),week(now)].map((start,i)=>{const s=sessions.filter(x=>x.data.end>=start);return <section key={i}><h2>{i?"Minggu ini":"Hari ini"}</h2><div className="metric-grid"><div><small>Tugas selesai</small><b>{tasks.filter(t=>t.data.completed>=start).length}</b></div><div><small>Waktu fokus (mm:ss)</small><b>{fmt(s.reduce((n,x)=>n+x.data.ms,0))}</b></div><div><small>Sesi</small><b>{s.length}</b></div></div>{rows.filter(x=>x.kind==="Area").map(a=><p key={a.id}>{a.data.name} · {fmt(s.reduce((n,y)=>n+(y.data.area===a.id?y.data.ms:0),0))}</p>)}</section>;})}<p>{list.filter(x=>x.due<now).length} terlambat · {list.filter(x=>x.N===100).length} terabaikan</p>{sessions.filter(s=>s.data.result).map(s=><article key={s.id}><b>{s.data.name}</b><p>{s.data.result}</p>{s.data.blocker&&<p>Kendala: {s.data.blocker}</p>}{s.data.next&&<p>Berikutnya: {s.data.next}</p>}</article>)}
    </>:<section><p>Ruang kerja tidak ditemukan.</p><button onClick={()=>go("Area Kerja")}>Kembali ke area</button></section>}
    {focusTarget&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Mulai fokus"><div className="line"><h2>Mulai fokus</h2><button onClick={()=>FT(null)}>Tutup</button></div><p>{get(focusTarget.project)?.data.name}</p>{msg&&<p role="alert">{msg}</p>}<form onSubmit={e=>{e.preventDefault();startFocus(e.currentTarget);}}><label>Tugas<select name="task" value={focusTarget.task||""} onChange={e=>FT({...focusTarget,task:e.target.value||undefined})}><option value="">Tugas baru</option>{opts(availableFocus)}</select></label><label>Nama tugas baru<input name="taskName" required={!focusTarget.task} disabled={!!focusTarget.task} defaultValue={get(focusTarget.project)?.data.next||""} placeholder="Apa yang akan dikerjakan?"/></label><label>Preset<select onChange={e=>{const f=e.target.form!;const [d,r]=e.target.value.split("/");(f.elements.namedItem("duration") as HTMLInputElement).value=d;(f.elements.namedItem("rest") as HTMLInputElement).value=r;}}>{["25/5","30/5","50/10"].map(s=><option key={s}>{s}</option>)}</select></label><div className="form-grid"><label>Fokus (menit)<input type="number" name="duration" min="1" required defaultValue="25"/></label><label>Istirahat (menit)<input type="number" name="rest" min="1" required defaultValue="5"/></label></div><button className="primary" disabled={busy}>Mulai</button></form></section></div>}
    {finishStop!==null&&active&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Akhiri sesi"><h2>Akhiri sesi kerja</h2><p>Fokus tercatat: {fmt(used)}</p>{msg&&<p role="alert">{msg}</p>}<form onSubmit={e=>{e.preventDefault();finish(e.currentTarget);}}><label>Apa yang sudah dikerjakan?<textarea name="result"/></label><label>Apa kendalanya?<textarea name="blocker"/></label><label>Apa langkah berikutnya?<textarea name="next"/></label><div className="actions"><button className="primary" disabled={busy}>Simpan & akhiri sesi</button><button type="button" onClick={()=>FS(null)}>Batal</button></div></form></section></div>}
    {quick&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="Catatan cepat"><div className="line"><h2>Catatan cepat</h2><button onClick={()=>Q(false)}>Tutup</button></div>{rows.some(x=>["Area","Proyek"].includes(x.kind))?<form onSubmit={e=>{e.preventDefault();quickSave(e.currentTarget);}}><label>Simpan ke<select name="owner" required defaultValue={project?.id||area?.id||""}><option value="">Pilih ruang kerja</option>{opts(rows.filter(x=>["Area","Proyek"].includes(x.kind)))}</select></label><label>Judul catatan<input name="title" required/></label><label>Isi catatan<textarea name="body" required/></label><button className="primary" disabled={busy}>Simpan catatan</button></form>:<p>Buat area kerja terlebih dahulu.</p>}</section></div>}
  </main>;
}
createRoot(document.getElementById("root")!).render(incomplete?<main>Lengkapi kedua variabel Supabase di .env.local</main>:<App/>);





import { useState } from "react";
import { item, type Item } from "./core";
import { templates, templateOf, type TemplateId, type Note, type QuickLink, type Command, noteCategories, contentStages, notesOf, linksOf, commandsOf, safeLink, progressOf, projectSessions } from "./templates";

type Save = (r: Item, del?: boolean) => Promise<boolean>;
const dateLabel = (ts: number) => ts ? new Date(ts).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "";
const duration = (ms: number) => Math.floor(ms/3600000) + "j " + Math.floor(ms/60000)%60 + "m";
const fields = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string,string>;

export function AreaCards({ rows, open, create }: {rows: Item[]; open: (a:Item)=>void; create: (t:TemplateId)=>void}) {
  const areas = rows.filter(x => x.kind === "Area");
  const count = (a:Item) => rows.filter(p=>p.kind==="Proyek" && p.parent===a.id && !["Selesai","Dibatalkan"].includes(p.data.status)).length;
  return <div className="area-grid">
    {templates.filter(t=>t.id!=="blank").map(t => {
      const group = areas.filter(a=>templateOf(a)===t.id);
      return <article key={t.id} className="area-card">
        <div className="area-head"><span className="area-icon">{t.icon}</span><span className="muted">{group.reduce((sum,a)=>sum+count(a),0)} ruang aktif</span></div>
        <h2>{t.name}</h2><p>{t.description}</p>
        {group.map(a=><button className="area-link" key={a.id} onClick={()=>open(a)}>{a.data.icon || ""} {a.data.name === t.name ? "Buka area" : a.data.name} <span>→</span></button>)}
        <button className={group.length?"subtle":"area-link"} onClick={()=>create(t.id)}>+ {group.length?"Area lain":"Buat area"}</button>
      </article>;
    })}
    {areas.filter(a=>templateOf(a)==="blank").map(a=><article className="area-card" key={a.id}><span className="area-icon">{a.data.icon||"□"}</span><h2>{a.data.name}</h2><p>{count(a)} ruang aktif</p><button className="area-link" onClick={()=>open(a)}>Buka area <span>→</span></button></article>)}
  </div>;
}

export function Progress({rows,id}: {rows:Item[]; id:string}) {
  const p = progressOf(rows,id);
  return <div className="progress-wrap"><div className="line"><span>{p.total ? p.done+" / "+p.total+" "+p.basis+" selesai" : "Belum ada target atau tugas"}</span><strong>{p.percent===null?"—":p.percent+"%"}</strong></div><progress aria-label="Progres proyek" max={100} value={p.percent ?? 0}/></div>;
}

export function Notes({owner,save,toTask}: {owner:Item; save:Save; toTask?:(n:Note)=>void}) {
  const notes=notesOf(owner);
  const [query,Q]=useState("");
  const [edit,E]=useState<Note|null>(null);
  const update=(next:Note[])=>save({...owner,data:{...owner.data,notes:"",noteItems:next}});
  return <section className="workspace-panel" id={"workspace-notes-"+owner.id}>
    <div className="line"><h2>Catatan</h2><button className="primary" onClick={()=>E({id:crypto.randomUUID(),title:"",body:"",category:"Umum",pinned:false,created:Date.now(),updated:Date.now()})}>+ Catatan</button></div>
    {edit && <form className="panel-form" onSubmit={async e=>{e.preventDefault();const f=fields(e.currentTarget);if(!f.title.trim()||!f.body.trim())return;const n={...edit,title:f.title.trim(),body:f.body.trim(),category:f.category,pinned:f.pinned==="on",updated:Date.now()};if(await update([...notes.filter(x=>x.id!==n.id),n]))E(null);}} key={edit.id}>
      <label>Judul catatan<input name="title" required defaultValue={edit.title}/></label><label>Kategori<select name="category" defaultValue={edit.category}>{noteCategories.map(c=><option key={c}>{c}</option>)}</select></label><label>Isi catatan<textarea name="body" required defaultValue={edit.body} rows={4}/></label>
      <label className="check"><input type="checkbox" name="pinned" defaultChecked={edit.pinned}/> Sematkan di atas</label><div className="line"><button className="primary">Simpan catatan</button><button type="button" onClick={()=>E(null)}>Batal</button></div>
    </form>}
    {notes.length>0 && <input aria-label="Cari catatan" placeholder="Cari catatan..." value={query} onChange={e=>Q(e.target.value)}/>}
    {!notes.length && !edit && <p>Belum ada catatan. Simpan ide, kendala, dan hasil di sini.</p>}
    {[...notes].filter(n=>(n.title+" "+n.body+" "+n.category).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updated-a.updated).map(n=><div className="note-row" key={n.id}><div className="line"><strong>{n.pinned?"★ ":""}{n.title}</strong><span className="tag">{n.category}</span></div><p className="pre">{n.body}</p><small>{dateLabel(n.updated)}</small><div className="actions"><button onClick={()=>E(n)}>Edit catatan</button><button onClick={()=>update(notes.map(x=>x.id===n.id?{...x,pinned:!x.pinned}:x))}>{n.pinned?"Lepas sematan":"Sematkan"}</button>{toTask&&<button onClick={()=>toTask(n)}>Jadikan tugas</button>}<button onClick={()=>{if(confirm("Hapus catatan ini?"))update(notes.filter(x=>x.id!==n.id));}}>Hapus catatan</button></div></div>)}
  </section>;
}

export function Links({owner,save}: {owner:Item;save:Save}) {
  const links=linksOf(owner);
  const [edit,E]=useState<QuickLink|null>(null);
  const update=(next:QuickLink[])=>save({...owner,data:{...owner.data,url:"",links:next}});
  return <section className="workspace-panel"><div className="line"><h2>Akses cepat</h2><button onClick={()=>E({id:crypto.randomUUID(),title:"",url:""})}>+ Link</button></div>
    {edit&&<form className="panel-form" key={edit.id} onSubmit={async e=>{e.preventDefault();const f=fields(e.currentTarget);if(!safeLink(f.url))return alert("Gunakan HTTPS tanpa kredensial.");if(!f.title.trim())return;if(await update([...links.filter(x=>x.id!==edit.id),{id:edit.id,title:f.title.trim(),url:f.url.trim()}]))E(null);}}><label>Nama link<input name="title" required defaultValue={edit.title}/></label><label>URL HTTPS<input type="url" name="url" required defaultValue={edit.url}/></label><small>Jangan masukkan token atau kata sandi ke tautan.</small><div className="actions"><button className="primary">Simpan link</button><button type="button" onClick={()=>E(null)}>Batal</button></div></form>}
    {!links.length&&!edit&&<p>Tambahkan GitHub, dokumen, aplikasi, atau halaman kerja.</p>}
    <div className="link-list">{links.filter(l=>safeLink(l.url)).map(l=><div className="link-row" key={l.id}><a href={l.url} target="_blank" rel="noreferrer">{l.title} ↗</a><button onClick={()=>E(l)} aria-label={"Edit link "+l.title}>Edit</button><button aria-label={"Hapus link "+l.title} onClick={()=>{if(confirm("Hapus link ini?"))update(links.filter(x=>x.id!==l.id));}}>×</button></div>)}</div>
  </section>;
}

function Commands({owner,save,notify}: {owner:Item;save:Save;notify:(s:string)=>void}) {
  const commands=commandsOf(owner); const [edit,E]=useState<Command|null>(null);
  const update=(next:Command[])=>save({...owner,data:{...owner.data,command:"",label:"",shell:"",folder:"",commands:next}});
  const copy=async(s:string)=>{try{await navigator.clipboard.writeText(s);notify("Perintah disalin");}catch{notify("Clipboard tidak tersedia; salin manual.");}};
  return <section className="workspace-panel"><div className="line"><h2>Perintah terminal</h2><button onClick={()=>E({id:crypto.randomUUID(),title:"",command:"",shell:"PowerShell",folder:""})}>+ Perintah</button></div>
    {edit&&<form className="panel-form" key={edit.id} onSubmit={async e=>{e.preventDefault();const f=fields(e.currentTarget);if(!f.title.trim()||!f.command.trim())return;if(await update([...commands.filter(x=>x.id!==edit.id),{id:edit.id,title:f.title,command:f.command,shell:f.shell,folder:f.folder}]))E(null);}}><label>Label<input name="title" required defaultValue={edit.title}/></label><label>Shell<input name="shell" defaultValue={edit.shell}/></label><label>Folder kerja<input name="folder" defaultValue={edit.folder}/></label><label>Perintah<textarea name="command" required defaultValue={edit.command}/></label><div className="actions"><button className="primary">Simpan perintah</button><button type="button" onClick={()=>E(null)}>Batal</button></div></form>}
    {!commands.length&&!edit&&<p>Perintah hanya disalin, tidak dieksekusi otomatis.</p>}
    {commands.map(c=><div className="note-row" key={c.id}><strong>{c.title}</strong><small>{c.shell} {c.folder}</small><code>{c.command}</code><div className="actions"><button onClick={()=>copy(c.command)}>Salin perintah</button><button onClick={()=>E(c)}>Edit</button><button onClick={()=>{if(confirm("Hapus perintah ini?"))update(commands.filter(x=>x.id!==c.id));}}>Hapus</button></div></div>)}
  </section>;
}

function Specific({owner,type,save}: {owner:Item;type:TemplateId;save:Save}) {
  const d=owner.data, [editing,E]=useState(false);
  const marketing=type==="marketing", content=type==="content";
  if(!marketing&&!content&&type!=="product"&&type!=="daily")return null;
  const config: [string,string,string][] = marketing ? [
    ["salesTarget","Target penjualan (produk)","number"],["salesActual","Penjualan tercapai","number"],["budget","Anggaran (Rp)","number"],["spend","Biaya iklan (Rp)","number"],["revenue","Pendapatan iklan (Rp)","number"],["ctr","CTR (%)","number"],["cpc","CPC (Rp)","number"],["experiment","Eksperimen / materi iklan","long"],["evaluation","Evaluasi kampanye","long"]
  ] : content ? [
    ["platform","Platform tujuan","text"],["audience","Target audiens","text"],["script","Naskah","long"],["hook","Hook","text"],["cta","CTA","text"],["publishAt","Jadwal publikasi","datetime-local"],["performance","Evaluasi performa","long"]
  ] : type==="product" ? [["runbook","Langkah kerja / dokumentasi","long"],["release","Checklist peluncuran / kesiapan","long"]] : [["routine","Rutinitas dan jadwal","long"]];
  const title=marketing?"Monitoring kampanye":content?"Alur produksi":type==="product"?"Panduan pengembangan":"Rutinitas";
  return <section className="workspace-panel"><div className="line"><h2>{title}</h2><button onClick={()=>E(!editing)}>{editing?"Tutup":"Edit detail"}</button></div>
    {marketing&&<><div className="metric-grid"><div><small>Penjualan</small><b>{d.salesActual||0} / {d.salesTarget||"—"}</b></div><div><small>Biaya iklan</small><b>Rp{Number(d.spend||0).toLocaleString("id-ID")}</b></div><div><small>ROAS</small><b>{Number(d.spend)>0?(Number(d.revenue||0)/Number(d.spend)).toFixed(2)+"×":"—"}</b></div></div>{Number(d.salesTarget)>0&&<div className="progress-wrap"><progress aria-label="Target penjualan" max={100} value={Math.min(100,Number(d.salesActual||0)/Number(d.salesTarget)*100)}/><small>{Math.round(Number(d.salesActual||0)/Number(d.salesTarget)*100)}% target penjualan</small></div>}<p>Data kampanye dicatat manual.</p></>}
    {content&&<label>Status produksi<select value={d.stage||contentStages[0]} onChange={e=>save({...owner,data:{...d,stage:e.target.value}})}>{contentStages.map(s=><option key={s}>{s}</option>)}</select></label>}
    {editing?<form className="panel-form" onSubmit={async e=>{e.preventDefault();if(await save({...owner,data:{...d,...fields(e.currentTarget)}}))E(false);}}>{config.map(([k,label,t])=><label key={k}>{label}{t==="long"?<textarea name={k} defaultValue={d[k]||""}/>:<input name={k} type={t} min={t==="number"?0:undefined} step={t==="number"?"any":undefined} defaultValue={d[k]??""}/>}</label>)}<button className="primary">Simpan detail</button></form>:config.filter(([k])=>d[k]!==undefined&&d[k]!=="").map(([k,label])=><p className="pre" key={k}><strong>{label}:</strong> {d[k]}</p>)}
  </section>;
}

export function Workspace({project,area,rows,save,open,focus,notify,activeTask,back,startProject}: {project:Item;area?:Item;rows:Item[];save:Save;open:(x:Item)=>void;focus:(x:Item)=>void;notify:(s:string)=>void;activeTask?:string;back:()=>void;startProject:()=>void}) {
  const type=templateOf(area), t=templates.find(v=>v.id===type)!;
  const tasks=rows.filter(x=>x.parent===project.id&&x.kind==="Tugas"), milestones=rows.filter(x=>x.parent===project.id&&x.kind==="Milestone");
  const sessions=projectSessions(rows, project.id);
  const last=sessions[0];
  const available=tasks.filter(x=>!x.data.status||x.data.status==="Aktif").filter(x=>!x.data.start||Date.parse(x.data.start)<=Date.now());
  const next=available[0];
  const todayStart=new Date().setHours(0,0,0,0), tomorrowStart=new Date().setHours(24,0,0,0);
  const todayTasks=tasks.filter(x=>x.data.status!=="Dibatalkan"&&(x.data.status==="Selesai"?Number(x.data.completed)>=todayStart&&Number(x.data.completed)<tomorrowStart:(!x.data.due||Date.parse(x.data.due)<tomorrowStart)&&(!x.data.start||Date.parse(x.data.start)<tomorrowStart)));
  const create=(kind:string,name="",notes="")=>open({...item(kind,name,project.id,{notes}),rev:0});
  const mark=(x:Item)=>save({...x,data:{...x.data,status:x.data.status==="Selesai"?"Aktif":"Selesai",completed:x.data.status==="Selesai"?null:Date.now()}});
  const taskList=(xs:Item[])=>xs.map(x=><div className="task-row" key={x.id}><label className="check"><input type="checkbox" checked={x.data.status==="Selesai"} onChange={()=>mark(x)}/><span>{x.data.name}</span></label><div className="actions">{x.kind==="Tugas"&&available.some(t=>t.id===x.id)&&<button onClick={()=>focus(x)}>{activeTask===x.id?"Buka fokus":"Mulai fokus"}</button>}<button onClick={()=>open(x)}>Edit</button></div></div>);
  return <>
    <button className="back" onClick={back}>← {area?.data.name||"Area Kerja"}</button>
    <section className="project-hero"><div className="line"><small>{t.name} · {project.data.status||"Aktif"}</small><button onClick={()=>open(project)}>Edit proyek</button></div><h1>{project.data.name}</h1>{project.data.goal&&<p>{project.data.goal}</p>}<Progress rows={rows} id={project.id}/><div className="actions"><button className="primary" onClick={startProject}>▶ Mulai bekerja</button><button onClick={()=>create("Tugas")}>+ Tugas baru</button><button onClick={()=>document.getElementById("workspace-notes-"+project.id)?.scrollIntoView({behavior:"smooth",block:"start"})}>Catatan</button></div></section>
    <div className="workspace-grid"><div>
      <section className="workspace-panel"><h2>Lanjutkan pekerjaan</h2><p><strong>Terakhir:</strong> {last?.data.result||"Belum ada hasil sesi."}</p>{last?.data.blocker&&<p><strong>Kendala:</strong> {last.data.blocker}</p>}<p><strong>Berikutnya:</strong> {last?.data.next||project.data.next||next?.data.name||"Belum ditentukan."}</p>{last?.data.end&&<small>{dateLabel(last.data.end)}</small>}</section>
      <Links owner={project} save={save}/>
      <section className="workspace-panel"><div className="line"><h2>{type==="daily"?"Checklist harian":"Daftar tugas"}</h2><button onClick={()=>create("Tugas")}>+ Tugas</button></div>{type==="daily"?<><p>{todayTasks.filter(x=>x.data.status==="Selesai").length} / {todayTasks.length} tugas hari ini selesai</p>{!todayTasks.length&&<p>Belum ada tugas hari ini.</p>}{taskList(todayTasks)}{tasks.some(x=>!todayTasks.includes(x))&&<details><summary>Tugas lainnya & riwayat</summary>{taskList(tasks.filter(x=>!todayTasks.includes(x)))}</details>}</>:<>{!tasks.length&&<p>Belum ada tugas.</p>}{taskList(tasks)}</>}</section>
      <section className="workspace-panel"><div className="line"><h2>Target pencapaian</h2><button onClick={()=>create("Milestone")}>+ Target</button></div>{!milestones.length&&<p>Belum ada target.</p>}{taskList(milestones)}</section>
      <Specific owner={project} type={type} save={save}/>
      {(type==="product"||commandsOf(project).length>0)&&<Commands owner={project} save={save} notify={notify}/>}
    </div><aside>
      <Notes owner={project} save={save} toTask={n=>create("Tugas",n.title,n.body)}/>
      <section className="workspace-panel"><h2>Riwayat pekerjaan</h2><p>Total fokus tercatat <strong>{duration(sessions.reduce((s,x)=>s+Number(x.data.ms||0),0))}</strong></p>{!sessions.length&&<p>Belum ada riwayat sesi.</p>}{sessions.map(s=><div className="note-row" key={s.id}><strong>{s.data.name}</strong><small>{dateLabel(s.data.end)} · {duration(Number(s.data.ms||0))}</small>{s.data.result&&<p className="pre">{s.data.result}</p>}{s.data.blocker&&<p>Kendala: {s.data.blocker}</p>}{s.data.next&&<p>Berikutnya: {s.data.next}</p>}</div>)}</section>
    </aside></div>
  </>;
}





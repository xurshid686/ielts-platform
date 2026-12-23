"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UploadCloud } from "lucide-react";
import { uploadTest } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { QUESTION_TYPES } from "@/lib/ielts/question-types";

/** The Discipline days a paper can be uploaded onto, drafts included. */
export type UploadDay = { id: string; day_number: number; title: string | null; published: boolean };

export function UploadForm({ disciplineDays = [] }: { disciplineDays?: UploadDay[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [loading, setLoading] = useState(false);
  const [skill, setSkill] = useState("reading");
  const [kind, setKind] = useState("single");
  // Watched so the day picker can appear: the Discipline track is the one track
  // that needs somewhere to put the paper.
  const [track, setTrack] = useState("regular");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [titles,setTitles]=useState<string[]>([]);
  const [log,setLog]=useState<string[]>([]);
  const [finished,setFinished]=useState<number[]>([]);
  async function action(formData: FormData) {
    const files=formData.getAll("file").filter((x):x is File=>x instanceof File && x.size>0);
    const batch=files.length>1;
    if(files.length===0 || files.length>20 || (batch && (track==="discipline" || titles.some(t=>!t.trim()) || new Set(titles.map(t=>t.trim().toLowerCase())).size!==files.length))){
      setMsg({ok:false,text:"Select 1–20 files with unique titles. Upload Discipline papers individually."}); return;
    }
    if(batch && !window.confirm("Publish the remaining tests with these shared settings?"))return;
    setLoading(true);setMsg(null);setLog([]);
    const completed=new Set(finished);
    try {
      for(const [i,file] of files.entries()){
        if(completed.has(i))continue;
        formData.set("file",file);
        if(batch)formData.set("title",titles[i].trim());
        try{
          const res=await uploadTest(formData);
          if(res.ok){completed.add(i);setFinished([...completed]);}
          setLog(old=>[...old,file.name+" · "+(res.ok?"Published":res.error)]);
        }catch{
          setLog(old=>[...old,file.name+" · Upload interrupted. Check the catalogue before retrying."]);break;
        }
      }
      const ok=completed.size===files.length;
      setMsg({ok,text:completed.size+" of "+files.length+" published."});
      if(ok){formRef.current?.reset();setTitles([]);setFinished([]);setTrack("regular");setSkill("reading");setKind("single");}
      if(completed.size)router.refresh();
    }finally{setLoading(false);}
  }

  return (
    <form ref={formRef} onSubmit={e=>{e.preventDefault();if(!loading)void action(new FormData(e.currentTarget));}} className="space-y-4">
      <fieldset className="min-w-0 space-y-4" disabled={loading}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Title</span>
          <input name="title" disabled={titles.length>1} required={titles.length<=1} placeholder="Cambridge 18 — Test 1" className="admin-input" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Skill</span>
          <select
            name="skill"
            required
            className="admin-input"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          >
            <option value="reading">Reading</option>
            <option value="listening">Listening</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Type</span>
          <select
            name="kind"
            required
            className="admin-input"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="single">
              {skill === "listening" ? "Single section" : "Single passage"}
            </option>
            <option value="full">Full test</option>
          </select>
        </label>
        {skill === "reading" && kind === "single" && (
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Passage</span>
            <select name="passage" className="admin-input" defaultValue="">
              <option value="">— select —</option>
              <option value="1">Passage 1</option>
              <option value="2">Passage 2</option>
              <option value="3">Passage 3</option>
            </select>
          </label>
        )}
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Access</span>
          <select name="tier" required className="admin-input" defaultValue="free">
            <option value="free">Free — everyone</option>
            <option value="premium">Premium — subscribers only</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium">For</span>
          <select
            name="track"
            required
            className="admin-input"
            value={track}
            onChange={(e) => setTrack(e.target.value)}
          >
            <option value="regular">Regular IELTS — normal pages</option>
            <option value="pre_ielts">Pre-IELTS students only</option>
            <option value="intro">Introduction students only</option>
            <option value="discipline">Discipline challenge only</option>
            <option value="mock">Mock exam only — never public</option>
          </select>
        </label>

        {/* A Discipline paper is reached ONLY through the programme, so one that
            lands on no day is invisible to every student — and to the owner who
            uploaded it. Required here rather than optional for that reason. */}
        {track === "discipline" && (
          <label className="space-y-1.5">
            <span className="text-sm font-medium">Discipline day</span>
            {disciplineDays.length === 0 ? (
              <p className="rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-sm">
                No days exist yet. Add one on{" "}
                <Link href="/admin/discipline" className="underline">
                  Discipline
                </Link>{" "}
                first — a paper with no day cannot be seen by anyone.
              </p>
            ) : (
              <select name="dayId" required className="admin-input" defaultValue="">
                <option value="" disabled>
                  Choose a day…
                </option>
                {disciplineDays.map((d) => (
                  <option key={d.id} value={d.id}>
                    Day {d.day_number}
                    {d.title ? ` — ${d.title}` : ""}
                    {d.published ? "" : " (draft)"}
                  </option>
                ))}
              </select>
            )}
          </label>
        )}
        <label className="space-y-1.5">
          <span className="text-sm font-medium">Level (optional)</span>
          <input name="level" placeholder="Band 6–7" className="admin-input" />
        </label>
        <label className="space-y-1.5 sm:col-span-2">
          <span className="text-sm font-medium">HTML file</span>
          <input name="file" type="file" multiple onChange={e=>{setFinished([]);setLog([]);setMsg(null);setTitles(Array.from(e.target.files??[],f=>f.name.replace(/\.html?$/i,"").replace(/_/g," ")));}} accept=".html,text/html" required className="admin-input pt-2" />
        </label>
      </div>

      {/* Question types in this test */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          Question types <span className="text-muted">(optional — used for filtering)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {QUESTION_TYPES[skill === "listening" ? "listening" : "reading"].map((qt) => (
            <label
              key={qt}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs hover:bg-surface-2 has-[:checked]:border-primary/50 has-[:checked]:bg-primary/10 has-[:checked]:text-primary"
            >
              <input type="checkbox" name="question_types" value={qt} className="sr-only" />
              {qt}
            </label>
          ))}
        </div>
      </fieldset>

      <p className="rounded-lg border border-border bg-surface p-3 text-xs text-muted">
        The answer key is read out of the file on upload and stored on the server. It is then
        stripped from the HTML before the test is ever served, so students receive the questions
        but never the answers. A file whose key can&apos;t be read is rejected.
      </p>

      {titles.length>1 && <div className="space-y-2">
        <h3 className="font-semibold">Batch titles · shared settings apply to every file</h3>
        {titles.map((title,i)=><label key={i} className="block text-sm">{i+1}. {finished.includes(i)?"Published":"Title"}
          <input className="admin-input" required disabled={finished.includes(i)} value={title} onChange={e=>setTitles(titles.map((t,j)=>i===j?e.target.value:t))}/>
        </label>)}
      </div>}
      </fieldset>
      <ul aria-live="polite" className="break-words text-sm">{log.map((item,i)=><li key={i}>{item}</li>)}</ul>
      {msg && (
        <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>
      )}

      <Button type="submit" disabled={loading}>
        <UploadCloud className="h-4 w-4" />
        {loading ? "Uploading…" : titles.length>1 ? "Publish batch" : "Upload test"}
      </Button>

      <style jsx>{`
        :global(.admin-input) {
          width: 100%;
          height: 2.5rem;
          border-radius: 0.5rem;
          border: 1px solid var(--border);
          background: var(--surface-2);
          color: var(--foreground);
          padding: 0 0.75rem;
          font-size: 0.9rem;
          outline: none;
        }
        :global(.admin-input:focus) {
          border-color: var(--ring);
        }
      `}</style>
    </form>
  );
}

"use client";

import {useState} from "react";
import {myInvite} from "@/app/actions/dashboard-growth";

export function FriendChallenge(){
  const [invite,setInvite]=useState<{code:string;count:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const url=invite?"https://mockonline.uz/?utm_source=invite&utm_campaign="+invite.code:"";
  return <section className="rounded-xl border border-border bg-surface p-5 shadow-soft">
    <h2 className="font-semibold">Practise with friends</h2>
    <p className="my-2 text-sm text-muted">Invite a study partner. Only the number of attributed signups is shown to you.</p>
    {invite&&<div className="space-y-2">
      <strong className="block text-lg">{invite.count} signups</strong>
      <input readOnly aria-label="Personal invitation link" className="w-full rounded-lg border border-border bg-surface-2 p-2 text-sm" value={url} onFocus={e=>e.target.select()}/>
      <button className="mr-4 text-sm font-semibold text-primary" onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus("Link copied");}catch{setStatus("Select the link to copy it.");}}}>Copy link</button>
    </div>}
    <button disabled={busy} className="min-h-11 text-sm font-semibold text-primary" onClick={async()=>{
      setBusy(true);setStatus("");
      try{const data=await myInvite();if(!data)throw new Error();setInvite(data);}
      catch{setStatus("Invitations are currently unavailable.");}finally{setBusy(false);}
    }}>{busy?"Loading…":invite?"Refresh count":"Get invitation link →"}</button>
    <p role="status" className="text-sm">{status}</p>
  </section>;
}

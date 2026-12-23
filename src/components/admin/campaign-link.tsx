"use client";

import {useState} from "react";

export function CampaignLink(){
  const [source,setSource]=useState("telegram");
  const [name,setName]=useState("");
  const [copied,setCopied]=useState(false);
  const valid=/^[a-z0-9_-]{1,40}$/.test(source)&&/^[a-z0-9_-]{1,64}$/.test(name);
  const url="https://mockonline.uz/?"+new URLSearchParams({utm_source:source,utm_campaign:name});
  return <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
    <h2 className="text-lg font-semibold">Campaign link</h2>
    <p className="text-sm text-muted">Use lowercase letters, numbers, underscores and hyphens. Keep personal information out of campaign names.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Source<input value={source} maxLength={40} onChange={e=>{setSource(e.target.value.toLowerCase());setCopied(false);}} className="min-w-0 rounded-lg border border-border bg-surface p-2"/></label>
      <label className="grid gap-1 text-sm">Campaign<input value={name} placeholder="spring-reading" maxLength={64} onChange={e=>{setName(e.target.value.toLowerCase());setCopied(false);}} className="min-w-0 rounded-lg border border-border bg-surface p-2"/></label>
    </div>
    {valid&&<><p className="break-all text-sm">{url}</p><button className="text-sm font-medium text-primary" onClick={async()=>{try{await navigator.clipboard.writeText(url);setCopied(true);}catch{window.prompt("Copy link",url);}}}>{copied?"Copied":"Copy link"}</button></>}
  </section>;
}

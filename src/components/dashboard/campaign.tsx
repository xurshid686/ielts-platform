"use client";
import { useEffect } from "react";
import { recordCampaign } from "@/app/actions/dashboard-growth";

export function Campaign({signedIn=false}:{signedIn?:boolean}){
  useEffect(()=>{
    const key="mock-first-campaign";
    try{
      if(signedIn){
        const saved=sessionStorage.getItem(key);
        if(!saved)return;
        const [source,name,time]=JSON.parse(saved);
        if(Date.now()-Number(time)>86400000){sessionStorage.removeItem(key);return;}
        void recordCampaign(source,name).then(ok=>{if(ok)sessionStorage.removeItem(key);}).catch(()=>{});
      }else{
        const p=new URLSearchParams(location.search);
        const source=p.get("utm_source")?.toLowerCase(),campaign=p.get("utm_campaign")?.toLowerCase();
        if(source && campaign && /^[a-z0-9_-]{1,40}$/.test(source) && /^[a-z0-9_-]{1,64}$/.test(campaign) && !sessionStorage.getItem(key))
          sessionStorage.setItem(key,JSON.stringify([source,campaign,Date.now()]));
      }
    }catch{/* Browser storage is optional. */}
  },[signedIn]);
  return null;
}

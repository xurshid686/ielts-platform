"use server";
import {requireProfile,requireOwner} from "@/lib/auth";
import {growthEnabled,growthDB,audiences} from "@/lib/dashboard-growth";
import {revalidatePath} from "next/cache";

export async function recordCampaign(source:string,campaign:string){
  if(!growthEnabled||typeof source!=="string"||typeof campaign!=="string"||
    !/^[a-z0-9_-]{1,40}$/.test(source)||!/^[a-z0-9_-]{1,64}$/.test(campaign))return false;
  const me=await requireProfile();
  if(me.role==="admin"||Date.now()-Date.parse(me.created_at)>86400000)return true;
  if(source==="invite"){
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(campaign))return true;
    const {data}=await growthDB().from("dashboard_invites").select("user_id").eq("code",campaign).maybeSingle();
    if(!data||data.user_id===me.id)return true;
  }
  const {error}=await growthDB().from("dashboard_sources").insert({user_id:me.id,source,campaign});
  return !error||error.code==="23505";
}
export async function publishNotice(form:FormData){
  const me=await requireOwner();
  const audience=String(form.get("audience")),body=String(form.get("body")??"").trim();
  if(!audiences.some(a=>a===audience)||!body||body.length>350||form.get("confirmed")!=="on")throw new Error("Invalid announcement");
  const {error}=await growthDB().from("dashboard_messages").insert({author:me.id,body,audience});
  if(error)throw new Error("Could not publish announcement");
  revalidatePath("/admin/outreach");revalidatePath("/dashboard");
}
export async function endNotice(form:FormData){
  await requireOwner();
  const id=String(form.get("id"));
  const {error}=await growthDB().from("dashboard_messages").update({expires_at:new Date().toISOString()}).eq("id",id).gt("expires_at",new Date().toISOString());
  if(error)throw new Error("Could not end announcement");
  revalidatePath("/admin/outreach");revalidatePath("/dashboard");
}

export async function myInvite(){
  const me=await requireProfile();
  const db=growthDB();
  const find=()=>db.from("dashboard_invites").select("code").eq("user_id",me.id).maybeSingle();
  let {data}=await find();
  if(!data){
    const {error}=await db.from("dashboard_invites").insert({user_id:me.id});
    if(error&&error.code!=="23505")return null;
    data=(await find()).data;
  }
  if(!data)return null;
  const {count,error}=await db.from("dashboard_sources").select("user_id",{count:"exact",head:true})
    .eq("source","invite").eq("campaign",data.code);
  if(error)return null;
  return {code:String(data.code),count:count??0};
}

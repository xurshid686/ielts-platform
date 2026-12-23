"use client";

import { practiceWindow } from "@/lib/dashboard-summary";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { setTargetBand } from "@/app/actions/profile";
import type { SkillSnapshot } from "@/lib/dashboard-shared";

const labels = {
  en: ["My study plan","Exam date","Goal","days left","Practice days","Last 7 days","Next 7 days","Review mistakes","Saved on this device","Exam today","Exam date passed","Weekly goal","Share challenge","Copy challenge","Progress","Copied","Choose a date","Goal reached","Reading","Listening","Writing","Speaking"],
  uz: ["O‘quv rejam","Imtihon sanasi","Maqsad","kun qoldi","Mashq kunlari","Oxirgi 7 kun","Keyingi 7 kun","Xatolarni ko‘rish","Ushbu qurilmada saqlanadi","Bugun imtihon","Imtihon sanasi o‘tdi","Haftalik maqsad","Do‘stni taklif qilish","Taklifni nusxalash","Natijalar","Nusxalandi","Sanani tanlang","Maqsadga erishildi","O‘qish","Tinglash","Yozish","Gapirish"],
  ru: ["Мой план","Дата экзамена","Цель","дн. до экзамена","Дни занятий","За 7 дней","План на 7 дней","Разбор ошибок","На этом устройстве","Экзамен сегодня","Экзамен прошёл","Цель на неделю","Пригласить друга","Скопировать вызов","Прогресс","Скопировано","Выберите дату","Цель достигнута","Чтение","Аудирование","Письмо","Говорение"]
};
type Locale = keyof typeof labels;
const dayMs = 86400000;
function listen(fn: () => void) {
  window.addEventListener("storage",fn);
  window.addEventListener("plan-change",fn);
  return () => { window.removeEventListener("storage",fn); window.removeEventListener("plan-change",fn); };
}
function useSetting(key: string, fallback: string) {
  const value = useSyncExternalStore(listen, () => {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }, () => fallback);
  return [value, (v:string) => {
    try { localStorage.setItem(key,v); window.dispatchEvent(new Event("plan-change")); }
    catch { window.alert("Allow local storage to save this setting."); }
  }] as const;
}

export function StudyPlan({ account, today, target, days, skills, practice, focus, streak }: {
  account:string; today:string; target:number|null; days:string[]; skills:SkillSnapshot[];
  practice:string; focus:string|null; streak:number;
}) {
  const prefix = "mock-plan:" + account;
  const [language,setLanguage] = useSetting(prefix+":lang","en");
  const [exam,setExam] = useSetting(prefix+":exam","");
  const [weekly,setWeekly] = useSetting(prefix+":weekly","4");
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  const locale: Locale = language==="ru" || language==="uz" ? language : "en";
  const l = labels[locale];
  const base = Date.parse(today);
  const iso = (i:number) => new Date(base+i*dayMs).toISOString().slice(0,10);
  const {week,done,left}=practiceWindow(today,days,exam);
  const goal = /^[1-7]$/.test(weekly)?Number(weekly):4;
  const copy = {
    en: ["Previous 7 days", "Priority", "Optional", "Today", "No score yet", "Below target", "At target or higher", "Lowest recorded band", "Start with Reading", "Practice recorded", "Compared with your target", "Recent skill bands"],
    uz: ["Oldingi 7 kun", "Asosiy", "Ixtiyoriy", "Bugun", "Hali ball yo‘q", "Maqsaddan past", "Maqsadga erishildi", "Eng past qayd etilgan ball", "Reading bilan boshlang", "Mashq qayd etildi", "Maqsadingiz bilan taqqoslash", "So‘nggi natijalar"],
    ru: ["Предыдущие 7 дней", "Основное", "По желанию", "Сегодня", "Пока нет оценки", "Ниже цели", "Цель достигнута", "Самый низкий балл", "Начните с чтения", "Практика засчитана", "Сравнение с целью", "Последние оценки"],
  }[locale];
  const previous = new Set(days.filter(d => d >= iso(-13) && d < iso(-6))).size;
  const sorted = [...skills].sort((a,b) => (a.band ?? Infinity) - (b.band ?? Infinity));
  const lowest = sorted[0];
  const priority = lowest.band == null ? "reading" : lowest.key;
  const routes = {reading:practice,listening:"/listening",writing:"/writing",speaking:"/speaking",review:"/dashboard/mistakes"};
  const names = {reading:l[18],listening:l[19],writing:l[20],speaking:l[21],review:l[7]};
  // Space priority sessions across the week. Keep the priority skill first,
  // then rotate through other skills before repeating the weakest one.
  const others = skills.filter(s => s.key !== priority).sort((a,b) => (a.band ?? -1) - (b.band ?? -1));
  const cycle = [priority, others[0].key, others[1].key, "speaking",
    target != null && lowest.band != null && lowest.band < target ? priority : "reading",
    "listening", "writing"] as const;
  const length = left >= 0 ? Math.min(7, left) : 7;
  const slots = Math.min(goal, length);
  const priorityDays = new Set(Array.from({length: slots}, (_, n) => Math.floor(n * length / slots)));
  // A stable weekday rotation prevents every visit restarting at session one.
  const weekday = (new Date(base).getUTCDay() + 6) % 7;
  const plan = Array.from({length}, (_, i) => {
    const slot = length === 7 && days.length > 0 ? (weekday + i) % 7 : i;
    const main = priorityDays.has(slot);
    const index = Math.ceil(slot * slots / length);
    const task: keyof typeof routes = left === i + 1 && days.length > 0 ? "review" :
      !days.length && i === 0 ? "reading" : main ? cycle[index] : days.length && slot % 2 ? "review" : cycle[6 - (slot - index)];
    return { task, main } as const;
  });
  const field="min-h-11 rounded-lg border border-border bg-surface px-2 text-sm text-foreground";
  const challenge = (locale==="uz"?"Bu hafta "+goal+" kun birga IELTS mashq qilaylik!":locale==="ru"?"Давай заниматься IELTS вместе! Дней на этой неделе: "+goal:"Join me for "+goal+" "+(goal===1?"day":"days")+" of IELTS practice this week.")+" https://mockonline.uz/?utm_source=friend&utm_campaign=weekly-practice";
  return <section className="rounded-2xl border border-border bg-surface p-4 shadow-soft sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{l[0]}</h2>
      <select aria-label="Plan language" value={locale} onChange={e=>setLanguage(e.target.value)} className={field}>
        <option value="en">English</option><option value="uz">O‘zbekcha</option><option value="ru">Русский</option>
      </select>
    </header>
    <div lang={locale} className="mt-4 grid gap-6 lg:grid-cols-2">
      <div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs text-muted">{l[2]}
            <select className={field} disabled={busy} value={target??""} onChange={async e=>{
              const band=e.target.value;
              setBusy(true);setStatus("");
              try {const r=await setTargetBand(band?Number(band):null);if(!r.ok)setStatus(r.error);else router.refresh();}
              catch {setStatus("Could not save your band. Try again.");} finally {setBusy(false);}
            }}><option value="">—</option>{Array.from({length:17},(_,i)=>1+i/2).map(n=><option key={n} value={n}>{n.toFixed(1)}</option>)}</select>
          </label>
          <label className="grid min-w-0 gap-1 text-xs text-muted">{l[1]}<input className={field} type="date" value={exam} min={today} onChange={e=>setExam(e.target.value)} /></label>
          <label className="grid gap-1 text-xs text-muted">{l[11]}<select value={weekly} onChange={e=>setWeekly(e.target.value)} className={field}>{[1,2,3,4,5,6,7].map(i=><option key={i}>{i}</option>)}</select></label>
        </div>
        <p className="mt-3 font-medium">{!Number.isFinite(left)?l[16]:left<0?l[10]:left===0?l[9]:left+" "+l[3]}</p>
        <p className="text-xs text-muted">{l[1]} · {l[11]} · {l[8]}</p>
        <div className="mt-5 flex justify-between text-sm"><span>{l[5]}</span><strong>{done}/{goal} {l[4]} {done>=goal?"✓":""}</strong></div>
        <div className="mt-1 text-xs text-muted">{copy[0]} · {previous}/7 {l[4]}</div>
        <div className="mt-2 grid grid-cols-7 gap-1">{week.map(d=><span key={d} title={d} className={"rounded-lg py-2 text-center text-xs tabular-nums "+(days.includes(d)?"bg-primary text-primary-foreground":"bg-surface-2 text-muted")}>{days.includes(d)?"✓ ":""}{d.slice(-2)}</span>)}</div>
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium text-primary">
          <Link href="/dashboard/progress">{l[14]} →</Link>
          <button onClick={async()=>{try{await navigator.clipboard.writeText(challenge);setStatus(l[15]);}catch{setStatus(challenge);}}}>{l[13]}</button>
          {done>=goal && <span>✓ {l[17]}</span>}
          {streak>=7 && <span>★ {streak} {l[4]}</span>}
        </div>
        <div className="mt-4 rounded-xl bg-surface-2 p-4">
          <h3 className="text-sm font-semibold">{target == null ? copy[11] : copy[10]}</h3>
          {skills.map(({key, band}) => (
            <div key={key} className="mt-3">
              <div className="flex flex-wrap items-center justify-between gap-1 text-sm">
                <span>{names[key]}</span>
                <span className="text-xs tabular-nums">{band == null ? copy[4] : (
                  <>{band.toFixed(1)}{target != null && (band >= target ? " · ✓ " + copy[6] : " · " + copy[5] + " (−" + (target - band).toFixed(1) + ")")}</>
                )}</span>
              </div>
              {band != null && <div aria-hidden className="relative mt-1.5 h-1.5 rounded-full bg-border">
                <div className="h-full rounded-full bg-primary" style={{width: (band / 9 * 100) + "%"}} />
                {target != null && <span className="absolute -top-1 h-3.5 w-0.5 bg-foreground" style={{left: (target / 9 * 100) + "%"}} />}
              </div>}
            </div>
          ))}
        </div>
        <p role="status" className="mt-1 break-words text-sm">{status}</p>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold">{l[6]}</h3>
        {length > 0 && <p className="mb-3 rounded-xl bg-primary/10 px-3 py-2 text-sm font-medium">
          {lowest.band == null ? copy[8] : copy[7] + " · " + names[priority] + " " + lowest.band.toFixed(1)}
        </p>}
        {plan.map(({task,main},i) => (
          <Link key={iso(i)} href={task === "reading" && i > 0 ? "/reading" : routes[task]}
            className="flex min-h-14 items-center gap-3 border-t border-border py-2 text-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-primary">
            <span className="w-16 shrink-0 text-xs text-muted">{i === 0 ? copy[3] : new Date(iso(i)).toLocaleDateString(locale,{month:"short",day:"numeric",timeZone:"UTC"})}</span>
            <span className="min-w-0 flex-1 break-words">
              <span className={main ? "font-semibold" : ""}>{names[task]}{i===0 && task==="reading" && focus ? " · "+focus : ""}</span>
              <span className="block text-xs text-muted">{main ? copy[1] : copy[2]}{i===0 && days.includes(today) ? " · ✓ " + copy[9] : ""}</span>
            </span>
            <span aria-hidden>→</span>
          </Link>
        ))}
        {left===0 && <p>{l[9]}</p>}
      </div>
    </div>
  </section>;
}

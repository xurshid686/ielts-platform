"use client";

import "./new-year.css";
import { createContext, useContext, useEffect, useState } from "react";
import { END, START, onSale, salePlans } from "@/lib/new-year";
import { PREMIUM_PLANS, formatUzs } from "@/lib/site";

const Clock = createContext(0);

export function OfferClock({ now, children }: { now: number; children: React.ReactNode }) {
  const [time, setTime] = useState(now);
  useEffect(() => {
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const current = Date.now();
      setTime(current);
      if (current < END) timer = window.setTimeout(sync, Math.min(2147483647, (current < START ? START : END) - current));
    }
    const first = window.setTimeout(sync, 0);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(first);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return <Clock.Provider value={time}>{children}</Clock.Provider>;
}

export function useOffer() {
  const sale = onSale(useContext(Clock));
  return { sale, plans: sale ? salePlans : PREMIUM_PLANS };
}

export function OfferPrices({ short = false }: { short?: boolean }) {
  const { plans, sale } = useOffer();
  return <>{sale && <b>70% off · </b>}{short ? plans[0].price : plans.map(p => p.price + " for " + p.label).join(" · ")}</>;
}

export function HomePlans() {
  const { plans, sale } = useOffer();
  return <>{plans.map((plan, i) => {
    const saving = plans[0].priceUzs * plan.months - plan.priceUzs;
    return (
      <div key={plan.months} className="border-b border-border py-4">
        <div className="flex flex-wrap justify-between gap-2 text-lg font-semibold">
          <span>{plan.label}</span>
          <span className="tabular-nums">{sale && <s className="mr-2 text-sm text-muted">{PREMIUM_PLANS[i].price}</s>}{plan.price}</span>
        </div>
        {saving > 0 && <p className="mt-1 text-sm text-primary">{formatUzs(plan.priceUzs / plan.months)} per month · Save {formatUzs(saving)} compared with monthly payments</p>}
      </div>
    );
  })}</>;
}

export function NewYear({ pricing = false }: { pricing?: boolean }) {
  const time = useContext(Clock);
  const [now, setNow] = useState(time);
  const [welcome, setWelcome] = useState(false);
  const active = onSale(time);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const welcomeTimer = window.setTimeout(() => {
      if (pricing || location.hash || document.hidden || document.querySelector('[role="dialog"]')) return;
      const today = new Date(Date.now() + 18000000).toISOString().slice(0, 10);
      try {
        if (localStorage.getItem("new-year-2027") === today) return;
        localStorage.setItem("new-year-2027", today);
        setWelcome(true);
      } catch { /* The banner still works without storage. */ }
    }, 1800);
    return () => { clearInterval(timer); clearTimeout(welcomeTimer); };
  }, [active, pricing]);
  if (!active) return null;
  const seconds = Math.max(0, Math.ceil((END - Math.max(START, time, now)) / 1000));
  const digits = (v: number) => String(Math.floor(v)).padStart(2, "0");
  const target = pricing ? "#prices" : "/premium#prices";
  return (
    <>
      <aside aria-label="New Year Premium sale" className="ny27 my-5 flex flex-wrap items-center justify-between gap-5 rounded-2xl p-5 sm:p-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest" style={{color:"#ffdc8b"}}>✦  {seconds <= 86400 ? "Last day" : seconds <= 172800 ? "Final 48 hours" : "New Year 2027"}  ·  MockOnline</p>
          <h2 className="my-2 text-3xl font-bold tracking-tight sm:text-4xl" style={{color:"white"}}>70% off Premium</h2>
          <p style={{color:"#e0eaff"}}>1 month for {salePlans[0].price} · 3 months for {salePlans[1].price}</p>
          <p className="mt-1 text-sm" style={{color:"#ffdc8b"}}>Yangi yil chegirmasi · 5-yanvar oxirigacha</p>
        </div>
        <div className="w-full sm:w-auto">
          <div role="timer" className="font-mono text-2xl font-bold tabular-nums">{Math.floor(seconds / 86400)}d {digits(seconds / 3600 % 24)}:{digits(seconds / 60 % 60)}:{digits(seconds % 60)}</div>
          <p className="mb-3 text-xs">Ends 5 Jan, 23:59 Tashkent time</p>
          <a href={target} className="ny27button">Get or gift Premium →</a>
        </div>
      </aside>
      {!pricing && <a className="ny27button sticky top-16 z-20 sm:hidden" href={target}>70% off · Get or gift Premium →</a>}
      {welcome && <aside aria-label="New Year welcome" className="ny27 fixed bottom-20 right-4 z-40 max-w-[calc(100vw-2rem)] rounded-xl p-4 shadow-xl">
        <button className="float-right ml-4 h-10 w-10 text-2xl" aria-label="Dismiss New Year offer" onClick={() => setWelcome(false)}>×</button>
        <b>Give a friend a head start in 2027</b>
        <p className="mt-1 text-sm"><a className="underline" href={target}>Gift Premium at 70% off</a> through 5 Jan.</p>
      </aside>}
    </>
  );
}

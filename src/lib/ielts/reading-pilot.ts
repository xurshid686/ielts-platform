// Pilot is off outside the dev preview, including production builds of this branch.
const papers = new Set([
  "535d54e7-440f-4510-8308-538fd2d1c54a", // Volume 7, Test 1
  "b1d10ac6-29bb-4b4c-8f16-0e9474530ee9", // Mock Test 1 (practice library)
  "569a9a91-d0f7-4383-a958-4cfc7f47df05", // Willpower
  "8bb3015d-2dad-4e13-984e-0b0e1cdfab26", // Why don't we sleep
  "56ef3e50-e7dc-4f12-a1c1-a39527d33b1f", // Insect-inspired Robots
]);

export function readingPilot(id: string | null) {
  return process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "dev" &&
    process.env.READING_PILOT !== "off" && !!id && papers.has(id);
}

// Enhance the paper's own rendered buttons. Never handle answers, submit,
// read a key, or replace the timer. Unrecognised templates stay untouched.
export function enhanceReading(html: string) {
  const at = html.toLowerCase().lastIndexOf("</body>");
  if (at < 0 || html.includes("data-reading-pilot") ||
      !["reviewOverlay","reviewQuestionGrid","reviewSubmit","userScore","submissionModal"]
        .every(id => html.includes('id="' + id + '"'))) return html;
  return html.slice(0, at) + pilot + html.slice(at);
}

const pilot = String.raw`
<style data-reading-pilot>
#reviewOverlay.rp,#submissionModal.rp {
  --ink:#142b46;--paper:#fff;--wash:#edf2f6;--line:#cdd8e1;--accent:#b54212;--good:#146546;--bad:#ae3026
}
body:is(.theme-dark,.theme-yellow) :is(#reviewOverlay,#submissionModal).rp {
  --ink:#fff;--paper:#182333;--wash:#233348;--line:#75859a;--accent:#ffac79;--good:#81dfb0;--bad:#ffaaa1
}
body.theme-yellow :is(#reviewOverlay,#submissionModal).rp {--ink:#ffff70;--paper:#000;--wash:#191919}
#reviewOverlay.rp .review-body {overflow:auto;padding:0 14px;min-height:0;display:block;background:var(--wash)}
#reviewOverlay.rp .review-card {max-width:820px;width:100%;margin:18px auto;padding:clamp(14px,3vw,30px);box-sizing:border-box;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:14px;overflow:visible}
#reviewOverlay.rp .review-card>h3,#reviewOverlay.rp .review-progress,#reviewOverlay.rp #reviewSummary {display:none}
.rp .rp-top,.rp .rp-tools,.rp .rp-tiles,#reviewOverlay.rp .review-actions {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.rp .rp-top {gap:18px;margin-bottom:20px}
.rp .rp-ring {position:relative;display:grid;place-items:center;width:86px;height:86px;flex:none;border-radius:50%;background:conic-gradient(var(--good) var(--pct),var(--wash) 0);font-size:18px;font-weight:700}
.rp .rp-ring::before {content:"";position:absolute;inset:7px;border-radius:50%;background:var(--paper)}
.rp .rp-ring span {position:relative}
.rp .rp-info {flex:1;min-width:132px;line-height:1.55;font-size:15px}
.rp .rp-info strong {display:block;font-size:19px}
.rp .rp-tools {gap:6px;margin:12px 0}
.rp .rp-tools button,.rp .rp-tiles button,#reviewOverlay.rp .review-q {
  font:inherit;font-weight:600;font-size:14px;display:inline-flex;align-items:center;justify-content:center;
  background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:8px;cursor:pointer;
  min-width:42px;min-height:42px;width:auto;height:auto;padding:7px 10px;box-sizing:border-box
}
.rp .rp-tools button[aria-pressed=true],#reviewOverlay.rp .review-q.answered {background:var(--ink)!important;color:var(--paper)!important;border-color:var(--ink)!important}
#reviewOverlay.rp #reviewQuestionGrid {display:block;max-height:none;overflow:visible;margin:0;padding:0}
#reviewOverlay.rp .review-q:not(.answered){border:1.5px dashed var(--accent)!important;color:var(--accent)!important;background:var(--paper)!important}
.rp .rp-tiles {gap:7px}
.rp .rp-label {margin:18px 0 7px;font-size:14px;font-weight:600;line-height:1.4}
#reviewOverlay.rp .review-actions {position:sticky;bottom:0;z-index:2;justify-content:space-between;margin:18px 0 0;border-top:1px solid var(--line);padding:14px 0 max(14px,env(safe-area-inset-bottom));background:var(--paper)}
#reviewOverlay.rp .review-actions button {min-height:44px;flex:1 1 auto;margin:0;padding:10px 12px;font-size:15px}
#reviewOverlay.rp #reviewSubmit {background:#b54212!important;color:white!important;border:0;border-radius:8px}
.rp .rp-tiles button[data-state=wrong]{color:var(--bad);border-color:currentColor}
.rp .rp-tiles button[data-state=correct]{color:var(--good)}
.rp .rp-tiles button[data-state=blank]{border-style:dashed}
.rp .rp-panel {padding:18px;margin:14px 0;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:12px}
.rp button:focus-visible {outline:3px solid var(--accent);outline-offset:2px}
.rp .rp-tiles button:hover,.rp .rp-tools button:hover {box-shadow:0 0 0 2px var(--accent)}
.rp .rp-panel h3 {margin:0;color:inherit}
.rp .rp-panel p {font-size:14px;line-height:1.5;margin:8px 0}
#submissionModal.rp .report-grid {grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr))}
#submissionModal.rp .score-card {background:var(--paper);color:var(--ink);display:flex;flex-direction:column;align-items:center;gap:6px}
#submissionModal.rp .score-card .rc-label {color:var(--ink)}
#submissionModal.rp #userScore {color:var(--ink);margin:0}
#submissionModal.rp .score-card .rc-pill {color:var(--ink);background:var(--wash)}
</style>
<script data-reading-pilot>
(function(){
  "use strict";
  const id = name => document.getElementById(name);
  const overlay=id("reviewOverlay"), grid=id("reviewQuestionGrid"), modal=id("submissionModal");
  const timer=id("testTimer"), score=id("userScore"), submit=id("reviewSubmit");
  if(!grid || !overlay || !modal || !timer || !score || !submit || !id("reviewTitle") ||
    !id("reviewBack") || !id("reviewClose") || !id("deliver-button") ||
    typeof questionTypes==="undefined" || typeof computeReport!=="function") return;

  function node(tag,cls,text){
    const el=document.createElement(tag);
    el.className=cls;
    if(text!=null) el.textContent=text;
    return el;
  }
  function button(label,fn){
    const b=node("button","",label);
    b.type="button";b.addEventListener("click",fn);
    return b;
  }
  function ring(el,count,total){
    el.classList.add("rp-ring");
    el.style.setProperty("--pct",100*count/total+"%");
    el.replaceChildren(node("span","",count+"/"+total));
  }
  const intro=node("div","rp-top"), progress=node("div",""), info=node("div","rp-info");
  const heading=node("strong",""), live=node("span",""), tools=node("div","rp-tools");
  info.append(heading,live);intro.append(progress,info);
  grid.before(intro,tools);
  function clock(){live.textContent=(typeof testMode!=="undefined" && testMode==="mock"?"Time left · ":"Time used · ")+timer.textContent.trim()}
  new MutationObserver(()=>{if(overlay.classList.contains("active"))clock()}).observe(timer,{childList:true,subtree:true,characterData:true});

  function prepare(){
    if(!overlay.classList.contains("active") || grid.querySelector(".rp-tiles"))return;
    const buttons=Array.from(grid.querySelectorAll("button.review-q"));
    if(!buttons.length || buttons.length!==TOTAL)return;
    const missing=buttons.filter(b=>!b.classList.contains("answered"));
    const groups=[];
    buttons.forEach(b=>{
      const q=Number(b.textContent), answered=b.classList.contains("answered");
      const part=TOTAL===40 && typeof partForQ==="function"?"Part "+partForQ(q)+" · ":"";
      const label=part+(questionTypes[q]||"Questions");
      b.setAttribute("aria-label","Question "+q+", "+label+", "+(answered?"answered":"not attempted"));
      if(!groups.length || groups.at(-1).label!==label)groups.push({label,tiles:[]});
      groups.at(-1).tiles.push(b);
    });
    id("reviewTitle").textContent="Ready to submit?";
    ring(progress,buttons.length-missing.length,buttons.length);
    heading.textContent=missing.length?missing.length+" not attempted":"All questions answered";
    clock();
    const all=button("All questions ("+buttons.length+")",()=>paint(false));
    const gaps=button("Not attempted ("+missing.length+")",()=>paint(true));
    tools.replaceChildren(all);
    if(missing.length)tools.append(gaps);
    function paint(onlyMissing){
      all.setAttribute("aria-pressed",String(!onlyMissing));
      gaps.setAttribute("aria-pressed",String(onlyMissing));
      grid.replaceChildren();
      groups.forEach(({tiles,label})=>{
        const shown=tiles.filter(b=>!onlyMissing || missing.includes(b));
        if(!shown.length)return;
        const row=node("div","rp-tiles");
        row.append(...shown);
        grid.append(node("div","rp-label",label),row);
      });
    }
    paint(!!missing.length);
    if(id("rpReviewBlanks"))id("rpReviewBlanks").remove();
    if(missing.length){
      const review=button("Review blanks",()=>{paint(true);missing[0].click()});
      review.id="rpReviewBlanks";review.className="review-back";
      submit.before(review);
    }
    submit.textContent=missing.length?"Submit anyway ("+missing.length+" blank)":"Submit test";
    if(!overlay.classList.contains("rp"))overlay.classList.add("rp");
    const body=overlay.querySelector(".review-body");
    if(body)body.scrollTop=0;
    (missing.length?gaps:all).focus({preventScroll:true});
  }
  new MutationObserver(prepare).observe(overlay,{attributes:true,attributeFilter:["class"]});
  overlay.addEventListener("keydown",e=>{
    if(e.key==="Escape"){id("reviewClose").click();id("deliver-button").focus()}
    if(e.key!=="Tab")return;
    const items=[...overlay.querySelectorAll("button")].filter(b=>!b.disabled&&b.getClientRects().length);
    if(!items.length)return;
    if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus()}
    else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus()}
  });

  // Only run after the existing bridge has restored and rendered the report.
  function report(){
    if(typeof testSubmitted==="undefined" || !testSubmitted)return;
    const rep=computeReport();
    const anchor=id("diagStats") || modal.querySelector(".report-grid");
    if(!rep || !rep.total || !anchor || !id("closeSubmission"))return;
    const wrong=new Set(rep.mistakes.map(m=>m.q)), blank=new Set(rep.unanswered);
    const panel=node("section","rp-panel");
    panel.id="pilotMap";
    const filters=node("div","rp-tools"), map=node("div","rp-tiles");
    panel.append(node("h3","","Answer map"));
    const seconds=typeof totalSeconds==="number"?totalSeconds:null;
    const focus=Object.entries(rep.typeScores).sort((a,b)=>(b[1].t-b[1].c)-(a[1].t-a[1].c))[0];
    if(focus && focus[1].t>focus[1].c)panel.append(node("p","","Focus on "+focus[0]+" · "+focus[1].c+"/"+focus[1].t+" correct"));
    if(seconds!=null && seconds>0)panel.append(node("p","","Average time · "+Math.round(seconds/rep.total)+" seconds per question"));
    panel.append(node("p","","Select a question to review it in the test."),filters,map);
    const states=[];
    for(let q=Q_START;q<=Q_END;q++)states.push({q,state:blank.has(q)?"blank":wrong.has(q)?"wrong":"correct"});
    function render(filter){
      map.replaceChildren();
      for(const b of filters.children)b.setAttribute("aria-pressed",String(b.dataset.filter===filter));
      states.forEach(({q,state})=>{
        if(filter!=="all" && filter!==state)return;
        const b=button(q+" "+({correct:"✓",wrong:"×",blank:"–"})[state],()=>{
          id("closeSubmission").click();
          if(typeof setReviewFilter==="function")setReviewFilter("all");
          setCurrentQuestion(q);focusTarget(targetForQuestion(q));
        });
        b.dataset.state=state;
        b.setAttribute("aria-label","Question "+q+", "+state);
        map.append(b);
      });
    }
    for(const f of ["all","wrong","blank","correct"]){
      const count=states.filter(r=>f==="all"||r.state===f).length;
      const b=button(f[0].toUpperCase()+f.slice(1)+" ("+count+")",()=>render(f));
      b.dataset.filter=f;b.disabled=!count;filters.append(b);
    }
    render("all");
    if(id("pilotMap"))id("pilotMap").remove();
    anchor.after(panel);
    if(overlay.classList.contains("active"))id("reviewClose").click();
    modal.classList.add("rp");
    if(rep.total!==40 && id("bandScore"))id("bandScore").textContent="Passage practice";
    ring(score,rep.score,rep.total);
  }
  const observer=new MutationObserver(()=>{
    observer.disconnect();
    try{report()}finally{observer.observe(score,{childList:true})}
  });
  observer.observe(score,{childList:true});
})();
</script>`;

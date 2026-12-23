import {describe,it,expect} from "vitest";
import {audiencesFor,groupSeries,practiceWindow} from "./dashboard-summary";

const row=(day:string,revenue:number)=>({day,revenue,paid:1,signups:2,results:3,active:1,passes:0});
describe("Dashboard summaries",()=>{
  it("groups Monday to Sunday across the year boundary",()=>{
    const data=groupSeries([row("2027-01-03",10),row("2026-12-28",3),row("2027-01-04",0)],"Week");
    expect(data.map(([key,x])=>[key,x.revenue,x.paid])).toEqual([["2027-01-04",0,1],["2026-12-28",13,2]]);
  });
  it("never combines different calendar months",()=>{
    expect(groupSeries([row("2026-11-30",50),row("2026-12-01",40)],"Month")).toHaveLength(2);
    expect(groupSeries([],"Day")).toEqual([]);
  });
  it("counts unique practice days and uses calendar dates",()=>{
    const w=practiceWindow("2028-02-29",["2028-02-22","2028-02-23","2028-02-23","2028-02-29"],"2028-03-01");
    expect(w.done).toBe(2);expect(w.left).toBe(1);expect(w.week).toHaveLength(7);
    expect(practiceWindow("2028-02-29",[],"2028-02-29").left).toBe(0);
    expect(practiceWindow("2028-02-29",[],"").left).toBeNaN();
  });
  it("never treats expired access as expiring",()=>{
    const now=Date.parse("2026-12-23T00:00:00Z");
    const p={created_at:"2026-12-22",premium_until:"2026-12-23",last_activity_date:null};
    expect(audiencesFor(p,now)).toEqual(["all","new"]);
    expect(audiencesFor({...p,created_at:"2026-11-01",premium_until:"2026-12-30"},now)).toEqual(["all","expiring","inactive"]);
  });
});

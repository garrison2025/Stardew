// Deliberately allow CI variance over the measured baseline; not field Core Web Vitals.
export const MOBILE_BUDGET={lcp:2500,cls:0.1,hydratedMs:5500,totalBlocking:500,transferBytes:1000000};
export function performanceViolations(rows,limits=MOBILE_BUDGET){
 const out=[];
 for(const row of rows.filter(x=>x.profile==='mobile-lab'))for(const [metric,max] of Object.entries(limits)){
  const value=row[metric];if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>max)out.push({path:row.path,metric,value,max});
 }
 return out;
}

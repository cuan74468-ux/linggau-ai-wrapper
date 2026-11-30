// In-memory provenance for the active workspace, not a persistent or cryptographic identity.
export function captureResultContext(values,sources,mode={}){
 return {values:JSON.stringify(Object.entries(values).sort(([a],[b])=>a.localeCompare(b))),sources:[...sources],mode:JSON.stringify(mode)};
}
export function sameResultContext(snapshot,values,sources,mode={}){
 if(!snapshot)return false;
 const next=captureResultContext(values,sources,mode);
 return snapshot.values===next.values&&snapshot.mode===next.mode&&snapshot.sources.length===next.sources.length&&snapshot.sources.every((s,i)=>s===next.sources[i]);
}
export function elapsedLabel(ms){return Number.isFinite(ms)&&ms>=0?" · "+(ms/1000).toFixed(1)+" detik":"";}

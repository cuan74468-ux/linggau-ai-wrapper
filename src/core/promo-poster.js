// Deterministic photo composition; AI only for explicitly requested copywriting.
import {decodeImage} from "./images.js";
import {MAX_IMAGE,imageBytes} from "./ai-client.js";
import {wrapCopy} from "./text-overlay.js";
import {getFeature} from "./feature-registry.js";
import {normalize} from "./parameters.js";
import {TEXT_CONTRACTS,parseSections,checkText} from "./output-contracts.js";
export const PROMO_TOOL=Object.freeze({id:"photo-promo",title:"Poster Promo Foto & Copywriting WA",category:"Branding & Desain Komersial",description:"Foto asli, harga dan CTA literal dalam poster 1:1 atau 9:16; tiga opsi pesan WhatsApp."});
export function matchesPromo(q="",cat="all"){return (cat==="all"||cat===PROMO_TOOL.category)&&[PROMO_TOOL.title,PROMO_TOOL.description,"poster harga promo story katalog makanan whatsapp"].join(" ").toLocaleLowerCase("id").includes(q.trim().toLocaleLowerCase("id"));}
export const PROMO_LIMITS=Object.freeze({name:80,price:40,cta:100,facts:700,audience:300,contact:400});
const palettes=Object.freeze({warm:["#f7f2e9","#20211f","#ffffff","#ffdaae"],light:["#ffffff","#f2f0e9","#20211f","#87400c"],dark:["#e8e5de","#20211f","#ffffff","#f3df9c"]});
export function promoPlan(input){
 const v={};for(const [k,n] of Object.entries(PROMO_LIMITS)){const val=input?.[k]??"";if(typeof val!=="string"||val.length>n||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(val))throw Error("PROMO_INPUT");v[k]=val.trim();}
 if(!v.name||!v.price||!["1:1","9:16"].includes(input?.ratio)||!Object.hasOwn(palettes,input?.theme))throw Error("PROMO_INPUT");
 if(!["Natural","Profesional","Persuasif ringan"].includes(input?.tone))throw Error("PROMO_INPUT");
 const width=1080,height=input.ratio==="1:1"?1080:1920,pad=54,band=Math.round(height*.40);
 return {...v,ratio:input.ratio,theme:input.theme,tone:input.tone,width,height,pad,band,colors:palettes[input.theme]};
}
export function containPhoto(w,h,box){
 if(![w,h,box.x,box.y,box.width,box.height].every(Number.isFinite)||w<=0||h<=0||box.width<=0||box.height<=0)throw Error("PROMO_DIMENSIONS");
 const scale=Math.min(box.width/w,box.height/h,1);
 const width=w*scale,height=h*scale;
 return {x:box.x+(box.width-width)/2,y:box.y+(box.height-height)/2,width,height};
}
function fit(ctx,copy,width,height,initial,min,weight){
 for(let size=initial;size>=min;size-=2){ctx.font=weight+" "+size+"px Arial, sans-serif";let lines;try{lines=wrapCopy(copy,width,t=>ctx.measureText(t).width);}catch{continue;}const leading=Math.ceil(size*1.25);if(lines.length&&lines.length*leading<=height)return {lines,font:ctx.font,leading};}
 throw Error("OVERLAY_TEXT_FIT");
}
export function promoLayout(ctx,p){
 const space=p.band-2*p.pad,gap=16,ctaSpace=p.cta?Math.floor((space-2*gap)*.25):0,priceSpace=Math.floor((space-gap-(p.cta?gap:0)-ctaSpace)*.45),nameSpace=space-gap-(p.cta?gap:0)-priceSpace-ctaSpace;
 return {name:fit(ctx,p.name,p.width-2*p.pad,nameSpace,76,32,"bold"),price:fit(ctx,p.price,p.width-2*p.pad,priceSpace,94,34,"bold"),cta:p.cta?fit(ctx,p.cta,p.width-2*p.pad,ctaSpace,38,24,"normal"):null,gap};
}
export async function renderPromoPoster(asset,input,{signal}={}){
 const p=promoPlan(input);if(imageBytes(asset)>MAX_IMAGE)throw Error("IMAGE_LIMIT");
 const canvas=document.createElement("canvas");canvas.width=p.width;canvas.height=p.height;const img=new Image();
 try{const ctx=canvas.getContext("2d");if(!ctx)throw Error("LOCAL_CANVAS_UNAVAILABLE");
 const l=promoLayout(ctx,p);if(signal?.aborted)throw Error("AI_CANCELLED");
 const d=await decodeImage(asset);img.src=d.url;await img.decode();if(signal?.aborted)throw Error("AI_CANCELLED");
 const [photoBg,panelBg,ink,accent]=p.colors;ctx.fillStyle=photoBg;ctx.fillRect(0,0,p.width,p.height);
 const r=containPhoto(d.width,d.height,{x:p.pad,y:p.pad,width:p.width-2*p.pad,height:p.height-p.band-2*p.pad});
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(img,r.x,r.y,r.width,r.height);
 ctx.fillStyle=panelBg;ctx.fillRect(0,p.height-p.band,p.width,p.band);ctx.textAlign="left";ctx.textBaseline="top";
 let y=p.height-p.band+p.pad;
 for(const [b,color] of [[l.name,ink],[l.price,accent],[l.cta,ink]]){if(!b)continue;ctx.font=b.font;ctx.fillStyle=color;for(const line of b.lines){ctx.fillText(line,p.pad,y);y+=b.leading;}y+=l.gap;}
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("LOCAL_ENCODE_FAILED")),"image/png"));if(blob.size>MAX_IMAGE)throw Error("LOCAL_OUTPUT_LIMIT");
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(Error("FILE_READ_FAILED"));reader.readAsDataURL(blob);});
 if(signal?.aborted)throw Error("AI_CANCELLED");return {kind:"image",mimeType:"image/png",base64,width:p.width,height:p.height,processing:"local-promo"};
 }finally{canvas.width=canvas.height=1;img.src="";}
}
export function promoCopyValues(input){
 const p=promoPlan(input);if(!p.audience)throw Error("PROMO_AUDIENCE");
 const product=["Nama produk: "+p.name,"Harga/penawaran persis: "+p.price,p.facts?"Fakta tambahan: "+p.facts:"",p.cta?"CTA poster: "+p.cta:""].filter(Boolean).join("\n");
 return normalize(getFeature("wa-promo-copy"),{product,audience:p.audience,tone:p.tone,offerContact:p.contact});
}
export function promoMessages(text,values){
 const id="wa-promo-copy",checks=checkText(id,values,text);
 return {valid:checks.every(c=>c.state==="pass"),checks,parts:parseSections(text,TEXT_CONTRACTS[id].headings).parts};
}

// Offline layout of an existing merchant payment image. Never generate, decode, or modify QR data.
import {decodeImage} from "./images.js";
import {imageBytes,MAX_IMAGE} from "./ai-client.js";
import {wrapCopy} from "./text-overlay.js";
export const QRIS_TOOL=Object.freeze({id:"qris-poster",title:"Poster QRIS Meja",category:"Branding & Desain Komersial",description:"Susun poster cetak dari gambar QRIS resmi milik usaha, tanpa AI atau kode pembayaran baru."});
export function matchesQris(q="",cat="all"){return (cat==="all"||cat===QRIS_TOOL.category)&&[QRIS_TOOL.title,QRIS_TOOL.description,"pembayaran kasir scan bayar a5 a6"].join(" ").toLocaleLowerCase("id").includes(q.trim().toLocaleLowerCase("id"));}
const sizes=Object.freeze({A6:[1240,1748],A5:[1748,2480]});
export function qrisPlan(input,w,h){
 if(input?.confirmed!==true)throw Error("QRIS_CONFIRM_REQUIRED");
 if(!Object.hasOwn(sizes,input?.format)||typeof input.merchant!=="string")throw Error("QRIS_INPUT");
 const merchant=input.merchant.trim();if(merchant.length>70||/[\u0000-\u001F\u007F]/.test(merchant))throw Error("QRIS_INPUT");
 const [width,height]=sizes[input.format],pad=80,top=400,bottom=300;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<320||h<320||w>width-2*pad||h>height-top-bottom)throw Error("QRIS_SOURCE_SIZE");
 // Native resolution only. Integer coordinates; no crop, rotation, filters or resampling.
 return {width,height,format:input.format,merchant,pad,source:{x:Math.floor((width-w)/2),y:top+Math.floor((height-top-bottom-h)/2),width:w,height:h}};
}
export function verifyQrisPixels(before,after){
 if(!before||!after||before.length!==after.length||before.length%4||!before.length)throw Error("QRIS_PIXEL_MISMATCH");
 for(let i=0;i<before.length;i++){if(i%4===3&&before[i]!==255)throw Error("QRIS_TRANSPARENT");if(before[i]!==after[i])throw Error("QRIS_PIXEL_MISMATCH");}
 return true;
}
export async function renderQrisPoster(asset,input,{signal}={}){
 if(imageBytes(asset)>MAX_IMAGE)throw Error("IMAGE_LIMIT");
 const d=await decodeImage(asset),p=qrisPlan(input,d.width,d.height);
 const img=new Image(),canvas=document.createElement("canvas"),source=document.createElement("canvas");canvas.width=p.width;canvas.height=p.height;source.width=d.width;source.height=d.height;
 try{
  if(signal?.aborted)throw Error("AI_CANCELLED");img.src=d.url;await img.decode();
  const ctx=canvas.getContext("2d"),sc=source.getContext("2d",{willReadFrequently:true});if(!ctx||!sc)throw Error("LOCAL_CANVAS_UNAVAILABLE");
  sc.drawImage(img,0,0);const original=sc.getImageData(0,0,d.width,d.height).data;verifyQrisPixels(original,original);
  ctx.fillStyle="#fff";ctx.fillRect(0,0,p.width,p.height);ctx.fillStyle="#20211f";ctx.textAlign="center";ctx.textBaseline="top";ctx.font="bold 76px Arial, sans-serif";ctx.fillText("BAYAR DENGAN QRIS",p.width/2,80);
  if(p.merchant){let lines;for(let n=54;n>=30;n-=2){ctx.font="bold "+n+"px Arial, sans-serif";try{const candidate=wrapCopy(p.merchant,p.width-2*p.pad,t=>ctx.measureText(t).width);if(candidate.length<=2){lines=candidate;break;}}catch{}}if(!lines)throw Error("OVERLAY_TEXT_FIT");let y=194;for(const line of lines){ctx.fillText(line,p.width/2,y);y+=68;}}
  // The source is drawn last in its own protected area, at exact native dimensions.
  ctx.imageSmoothingEnabled=false;ctx.drawImage(source,p.source.x,p.source.y);
  ctx.fillStyle="#20211f";ctx.font="40px Arial, sans-serif";ctx.fillText("Scan dengan aplikasi pembayaran Anda",p.width/2,p.height-240);ctx.font="32px Arial, sans-serif";ctx.fillText("Periksa nama penerima sebelum membayar.",p.width/2,p.height-172);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("LOCAL_ENCODE_FAILED")),"image/png"));if(blob.size>MAX_IMAGE)throw Error("LOCAL_OUTPUT_LIMIT");
  const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=()=>reject(Error("FILE_READ_FAILED"));reader.readAsDataURL(blob);});
  // Decode the final export and compare the full source rectangle, including its quiet zone.
  const check=new Image();try{check.src="data:image/png;base64,"+base64;await check.decode();ctx.clearRect(0,0,p.width,p.height);ctx.drawImage(check,0,0);verifyQrisPixels(original,ctx.getImageData(p.source.x,p.source.y,d.width,d.height).data);}finally{check.src="";}
  if(signal?.aborted)throw Error("AI_CANCELLED");return {kind:"image",mimeType:"image/png",base64,width:p.width,height:p.height,processing:"local-qris-poster",sourcePixelsVerified:true};
 }finally{source.width=source.height=canvas.width=canvas.height=1;img.src="";}
}

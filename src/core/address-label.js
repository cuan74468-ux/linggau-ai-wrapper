// Local-only extraction. No geocoding, provider, persistence or network.
export const ADDRESS_TOOL=Object.freeze({id:"address-label",title:"Smart Address Parser & Label Pengiriman",category:"Copywriting, Strategi & Bisnis",description:"Pisahkan alamat chat, periksa data penerima dan unduh label cetak thermal 58 mm atau A6."});
export function matchesAddress(query="",category="all"){
 return (category==="all"||category===ADDRESS_TOOL.category)&&[ADDRESS_TOOL.title,ADDRESS_TOOL.description,"alamat resi kurir stiker paket whatsapp ekspedisi"].join(" ").toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id"));
}
export const ADDRESS_LIMITS=Object.freeze({name:80,phone:25,address:500,postal:5,sender:120,note:120});
const phonePattern=/^(?:\+62|62|0)[0-9 ().-]{7,23}$/;
function validPhone(v){const digits=v.replace(/\D/g,"");return phonePattern.test(v)&&digits.length>=9&&digits.length<=15;}
const clean=v=>v.trim().replace(/\r\n?/g,"\n");
export function parseAddress(source){
 if(typeof source!=="string"||source.length>4000)throw Error("ADDRESS_SOURCE_LIMIT");
 const fields={name:"",phone:"",address:"",postal:"",sender:"",note:""},unassigned=[],warnings=[];
 const aliases={nama:"name","nama penerima":"name",penerima:"name",recipient:"name",hp:"phone","no hp":"phone","no. hp":"phone","nomor hp":"phone",telepon:"phone",telp:"phone",wa:"phone",whatsapp:"phone","no wa":"phone","no. wa":"phone","nomor wa":"phone",alamat:"address","alamat lengkap":"address","alamat pengiriman":"address","kode pos":"postal",pengirim:"sender","nama pengirim":"sender",catatan:"note",patokan:"note"};
 function set(key,value,original){if(!value||value.length>ADDRESS_LIMITS[key]){unassigned.push(original);return;}if(fields[key]&&fields[key]!==value){unassigned.push(original);warnings.push("Lebih dari satu nilai untuk "+key+"; periksa manual.");return;}fields[key]=value;}
 for(const raw of clean(source).split("\n")){
  const line=raw.trim();if(!line)continue;
  const m=line.match(/^\s*([^:]{1,30})\s*:\s*(.*)$/);
  if(m&&Object.hasOwn(aliases,m[1].trim().toLocaleLowerCase("id"))){const key=aliases[m[1].trim().toLocaleLowerCase("id")];set(key,m[2].trim(),line);continue;}
  if(validPhone(line)){set("phone",line,line);continue;}
  if(/^(?:jl\.?|jalan|dusun|desa|kelurahan|kel\.|kecamatan|kec\.|kabupaten|kab\.|kota|provinsi|rt\/rw|rt\.?\s*\d)\s/i.test(line)){
   const next=[fields.address,line].filter(Boolean).join("\n");if(next.length<=ADDRESS_LIMITS.address)fields.address=next;else unassigned.push(line);continue;
  }
  unassigned.push(line);
 }
 if(!fields.name)warnings.push("Nama penerima belum dikenali.");
 if(!validPhone(fields.phone))warnings.push("Nomor telepon belum valid; periksa sumber.");
 if(!fields.address)warnings.push("Alamat belum dikenali.");
 if(fields.postal&&!/^\d{5}$/.test(fields.postal))warnings.push("Kode pos harus lima digit.");
 if(unassigned.length)warnings.push("Ada baris yang belum dipetakan. Periksa sebelum mencetak.");
 return {fields,unassigned,warnings};
}
export function validateAddress(input){
 const out={};
 for(const [key,max] of Object.entries(ADDRESS_LIMITS)){
  const v=input?.[key]??"";if(typeof v!=="string")throw Error("ADDRESS_INVALID");
  const value=clean(v);if(value.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value))throw Error("ADDRESS_INVALID");
  out[key]=value;
 }
 if(!out.name||!out.address||!validPhone(out.phone)||out.postal&&!/^\d{5}$/.test(out.postal))throw Error("ADDRESS_REQUIRED");
 return out;
}
const esc=s=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function labelHtml(input,format,confirmed=false){
 if(confirmed!==true)throw Error("ADDRESS_CONFIRM_REQUIRED");
 const d=validateAddress(input);if(!["58mm","A6"].includes(format))throw Error("ADDRESS_FORMAT");
 const narrow=format==="58mm",width=narrow?"52mm":"99mm",page=narrow?"auto":"105mm 148mm";
 const row=(title,value)=>value?'<section><b>'+title+'</b><div>'+esc(value)+'</div></section>':"";
 // Standalone HTML uses no scripts, external assets or links; the print driver controls roll length.
 return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>Label pengiriman '+format+'</title><style>@page{size:'+page+';margin:0}*{box-sizing:border-box}body{margin:0;background:#fff;color:#000;font: '+(narrow?'10pt':'13pt')+'/1.3 Arial,sans-serif}.label{width:'+width+';max-width:100%;padding:3mm;overflow-wrap:anywhere}h1{font-size:1.2em;margin:0 0 2mm;border-bottom:1px solid #000;padding-bottom:2mm}section{margin:0 0 2mm;break-inside:avoid}section div{white-space:pre-wrap}b{display:block;font-size:.86em}section:first-of-type div{font-weight:bold}</style></head><body><main class="label"><h1>LABEL PENGIRIMAN</h1>'+row("PENERIMA",d.name)+row("TELEPON",d.phone)+row("ALAMAT",d.address)+row("KODE POS",d.postal)+row("PENGIRIM",d.sender)+row("CATATAN",d.note)+'</main></body></html>';
}

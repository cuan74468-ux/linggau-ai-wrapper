import { findFeatures, getFeature, CATEGORIES } from "./core/feature-registry.js";
import { createAIClient, friendlyError } from "./core/ai-client.js";
import { createAssetStore } from "./core/assets.js";
import {createFavorites,searchTokens} from "./core/favorites.js";
import { readImage, decodeImage, prepareWorkingPhoto } from "./core/images.js";
import {assessOutput} from "./core/quality.js";
import {captureResultContext,sameResultContext,elapsedLabel} from "./core/result-context.js";
import {supportsPrecision,backdropPlan,sharpenLocal,prepareCutout,composeCutout} from "./core/local-image.js";
import {validPolygon,validateDimensions} from "./core/pixels.js";
import {processingRoute,primaryFieldIds,preflightPrompt} from "./core/processing-router.js";
import {validateMask,validateSelectionArea,brushMask} from "./core/vision-mask.js";
import {needsReferenceReview,createReferenceReview} from "./core/reference-review.js";
import {routePresets,applyRoutePreset} from "./core/presets.js";
import {createChatSession,CHAT_MAX_INPUT} from "./core/chat.js";
import {renderChatBody} from "./core/chat-render.js";
import {ROI_TOOL,matchesRoi,calculateAds,adsReport} from "./core/roi-calculator.js";
import {HPP_TOOL,matchesHpp,calculateHpp,hppReport} from "./core/hpp-calculator.js";
import {ADDRESS_TOOL,matchesAddress,parseAddress,validateAddress,labelHtml,ADDRESS_LIMITS} from "./core/address-label.js";
import {PROMO_TOOL,matchesPromo,promoPlan,renderPromoPoster,promoCopyValues,promoMessages,PROMO_LIMITS} from "./core/promo-poster.js";
import {QRIS_TOOL,matchesQris,qrisPlan,renderQrisPoster} from "./core/qris-poster.js";

function el(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,cls){const n=el("button",text,cls);n.type="button";n.addEventListener("click",fn);return n;}
function image(asset){const n=el("img");n.alt="Aset visual";n.src="data:"+asset.mimeType+";base64,"+asset.base64;return n;}
function download(asset){const a=el("a");const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[asset.mimeType];const blob=new Blob([Uint8Array.from(atob(asset.base64),c=>c.charCodeAt(0))],{type:asset.mimeType});const url=URL.createObjectURL(blob);a.href=url;a.download="linggau-"+asset.id+"."+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
// Canvas may block Clipboard API. Fall back to selection and explicit manual copy.
export async function copyResult(field, {nav=globalThis.navigator, doc=globalThis.document}={}){
  const select=()=>{field.focus();field.select();field.setSelectionRange(0,field.value.length);};
  // Select synchronously while the click still has user activation.
  select();
  try{
    if(typeof nav?.clipboard?.writeText==="function"){
      await nav.clipboard.writeText(field.value);
      return "clipboard";
    }
  }catch{/* Permission denied: try legacy copy, otherwise leave text selected. */}
  try{
    select();
    if(typeof doc?.execCommand==="function"&&doc.execCommand("copy"))return "legacy";
  }catch{/* Some sandboxed frames deny both copy paths. */}
  select();
  return "manual";
}
function downloadText(asset){
  const url=URL.createObjectURL(new Blob([asset.text],{type:"text/plain;charset=utf-8"}));
  const a=el("a");a.href=url;a.download="linggau-"+asset.id+".txt";
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function mount({root,ai,version,revision="",signal}){
  if(!(root instanceof HTMLElement))throw new Error("APP_ROOT_INVALID");
  const client=createAIClient(ai,{signal}), store=createAssetStore(), conversation=createChatSession();
  const css=el("link");css.rel="stylesheet";css.href=new URL("./styles/studio.css",import.meta.url).href;
  const studio=el("section");studio.id="studio";
  const top=el("header",null,"top");
  const brand=el("div",null,"brand");
  const mark=el("img",null,"brandmark");mark.alt="";mark.src=new URL("./assets/linggau-mark.svg",import.meta.url).href;brand.append(mark);
  const identity=el("div");identity.append(el("strong","Linggau AI Studio"),el("small","Studio kerja · v"+version+(revision?" · "+revision.slice(0,7):"")));brand.append(identity);
  const ready=el("small",client.available().imageToImage?"Koneksi AI tersedia":"Sebagian alat perlu koneksi AI","bridge-status");
  const report=el("a","Laporkan masalah","report-link");
  report.href="https://wa.me/6283160697880?text=Mau%20laporkan%20masalah%20bug%20tool%20Linggau%20AI%20Studio";report.target="_blank";report.rel="noopener noreferrer";
  report.title="Jika menemukan fitur bermasalah, laporkan ke admin melalui WhatsApp.";
  report.setAttribute("aria-label","Fitur bermasalah? Laporkan masalah ke admin melalui WhatsApp");
  const reportArea=el("div",null,"report-area");
  reportArea.append(el("small","Fitur bermasalah?"),report);
  const topActions=el("div",null,"top-actions");topActions.append(ready,reportArea);
  top.append(brand,topActions);
  const sidebar=el("aside",null,"sidebar");sidebar.id="studio-sidebar";
  const nav=el("nav",null,"nav");nav.setAttribute("aria-label","Seluruh alat AI");
  const view=el("div",null,"workspace");view.id="studio-workspace";view.setAttribute("role","region");view.setAttribute("aria-label","Area kerja");view.tabIndex=-1;
  const global=el("p",null,"status");global.setAttribute("role","status");global.hidden=true;
  const work=el("div",null,"work");work.append(global,view);
  const frame=el("div",null,"frame");sidebar.append(nav);frame.append(sidebar,work);
  const mobileBar=el("nav",null,"mobile-bar");mobileBar.setAttribute("aria-label","Navigasi utama di HP");
  const mobileRail=el("div",null,"mobile-rail");mobileRail.setAttribute("aria-label","Asisten, alat, dan hasil");
  mobileBar.append(mobileRail);
  studio.append(top,frame,mobileBar);root.replaceChildren(css,studio);
  let active=false, disposed=false, viewEpoch=0, current=null, slots=[], result=null, page="home",activeCategory="all";
  const tell=t=>{global.textContent=t;global.hidden=!t;};
  const compact=window.matchMedia("(max-width: 700px)");
  function setNav(){for(const b of studio.querySelectorAll(".nav button, .nav input, .mobile-bar button, .workspace-favorite"))b.disabled=active;}
  function change(fn){if(active||disposed)return;closeConfirmation();++viewEpoch;tell("");fn();renderNavigation();view.focus({preventScroll:true});view.scrollIntoView({block:"start"});if(compact.matches){const selected=mobileRail.querySelector("[aria-current=page]");if(selected){const r=mobileRail.getBoundingClientRect(),s=selected.getBoundingClientRect();if(s.left<r.left||s.right>r.right)mobileRail.scrollLeft+=s.left-r.left-(r.width-s.width)/2;}}}
  const home=button("Asisten AI",()=>change(chatHome),"nav-main");
  const recent=button("Aset sesi",()=>change(history),"nav-main");
  let confirmation=null;
  function closeConfirmation(){confirmation?.remove();confirmation=null;}
  function confirmAction(message,label,action){
    if(active||disposed)return;closeConfirmation();
    const panel=el("section",null,"session-confirm");panel.setAttribute("role","alertdialog");panel.setAttribute("aria-label",message);
    const cancel=button("Batal",closeConfirmation),yes=button(label,()=>{if(active||disposed){closeConfirmation();return;}closeConfirmation();action();},"primary");
    const actions=el("div",null,"actions");actions.append(cancel,yes);panel.append(el("p",message),actions);confirmation=panel;studio.prepend(panel);cancel.focus();
  }
  const clear=button("Bersihkan sesi",()=>confirmAction("Hapus semua hasil dan percakapan sesi ini? Foto di perangkat dan favorit tidak ikut terhapus.","Hapus sesi",()=>change(()=>{store.clear();conversation.clear();slots=[];result=null;current=null;chatHome();tell("Sesi dibersihkan.");})),"nav-main");
  const sideSearch=el("input");sideSearch.type="search";sideSearch.placeholder="Cari alat AI…";sideSearch.setAttribute("aria-label","Cari alat di sidebar");
  const groups=el("div",null,"nav-groups");
  const opened=new Set([CATEGORIES[0]]);
  const dedicated=[[ROI_TOOL,matchesRoi,roiWorkspace,"Lokal"],[HPP_TOOL,matchesHpp,hppWorkspace,"Lokal"],[ADDRESS_TOOL,matchesAddress,addressWorkspace,"Lokal"],[PROMO_TOOL,matchesPromo,promoWorkspace,"Poster lokal · teks AI opsional"],[QRIS_TOOL,matchesQris,qrisWorkspace,"Lokal"]];
  const registry=findFeatures(),allTools=[...registry.map(f=>({feature:f,open:()=>workspace(f),matches:q=>findFeatures(q).some(x=>x.id===f.id),mode:f.id==="sharpen"?"Lokal":f.engine==="text-to-text"?"Teks AI":f.engine==="text-to-image"?"Gambar AI":supportsPrecision(f.id)?"Foto lokal / AI":"Foto AI"})),...dedicated.map(([feature,matches,open,mode])=>({feature,matches,open,mode}))];
  let preferenceStorage;try{preferenceStorage=window.localStorage;}catch{}
  const favorites=createFavorites(allTools.map(t=>t.feature.id),preferenceStorage);
  const filteredTools=(query,cat="all",only=false)=>allTools.filter(t=>(cat==="all"||t.feature.category===cat)&&(!only||favorites.has(t.feature.id))&&searchTokens(query).every(q=>t.matches(q)||t.feature.category.toLocaleLowerCase("id").includes(q)||t.mode.toLocaleLowerCase("id").includes(q)));
  const favoriteNav=button("Favorit",()=>change(()=>categoryView("all","",true)),"nav-main");
  function favoriteButton(f,after){const b=button("",()=>{if(active||disposed)return;favorites.toggle(f.id);syncFavoriteButton(b,f);after?.();},"favorite-toggle");b.dataset.favorite=f.id;syncFavoriteButton(b,f);return b;}
  function syncFavoriteButton(b,f){const yes=favorites.has(f.id);b.textContent=yes?"★":"☆";b.setAttribute("aria-pressed",String(yes));b.setAttribute("aria-label",(yes?"Hapus dari favorit: ":"Tambahkan ke favorit: ")+f.title);b.title=yes?"Hapus dari favorit":"Tambahkan ke favorit";}
  function syncFavoriteNav(){favoriteNav.textContent="Favorit ("+favorites.list().length+")";favoriteNav.setAttribute("aria-current",page==="category"&&catalogFavorites?"page":"false");}
  let catalogFavorites=false;
  nav.append(el("small","RUANG KERJA","nav-section-label"),home,recent,favoriteNav,sideSearch,el("small","KATEGORI ALAT","nav-section-label"),groups,clear);
  const mobileButtons=new Map();
  const categoryNames=["Foto","Editor","Desain","Bisnis","Edukasi","Media","Kreatif"];
  function mobileItem(id,label,full,action){
    const b=button("",()=>change(action),"mobile-item");b.setAttribute("aria-label",full);b.title=full;
    const glyph=document.createElementNS("http://www.w3.org/2000/svg","svg");glyph.setAttribute("viewBox","0 0 24 24");glyph.setAttribute("fill","none");glyph.setAttribute("stroke","currentColor");glyph.setAttribute("stroke-width","1.7");glyph.setAttribute("stroke-linecap","round");glyph.setAttribute("stroke-linejoin","round");glyph.setAttribute("aria-hidden","true");
    const shapes={home:"M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z",search:"M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",history:"M4 6h16v14H4z M8 3h8 M8 13l3-3 5 5 M15 9h.01"};
    const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",shapes[id]);glyph.append(path);b.append(glyph,el("span",label,"mobile-label"));mobileButtons.set(id,b);mobileRail.append(b);
  }
  mobileItem("home","Asisten","Asisten AI",chatHome);
  mobileItem("search","Alat","Cari alat",()=>categoryView("all"));
  mobileItem("history","Hasil","Aset sesi",history);
  function categoryView(cat,query="",only=false){
    page="category";current=null;slots=[];result=null;activeCategory=cat;catalogFavorites=only;
    const head=el("div",null,"catalog-heading"),h=el("h1",cat==="all"?"Alat kerja":cat),search=el("input");search.type="search";search.placeholder="Cari alat, misalnya foto produk atau HPP…";search.setAttribute("aria-label","Cari alat");search.value=query;
    head.append(el("small","LINGGAU AI STUDIO","eyebrow"),h,el("p","Pilih alat sesuai pekerjaan Anda. Alat AI mengikuti akses dan kuota akun Google; perhitungan lokal tidak memakai AI."));
    const filters=el("div",null,"catalog-filters");filters.setAttribute("role","group");filters.setAttribute("aria-label","Kategori alat");
    for(const [key,label] of [["all","Semua"],...CATEGORIES.map((c,i)=>[c,categoryNames[i]||c])]){const chip=button(label,()=>change(()=>categoryView(key,search.value,catalogFavorites)),"category-filter");chip.dataset.category=key;chip.setAttribute("aria-label",key==="all"?"Semua kategori":key);chip.setAttribute("aria-pressed",String(key===cat));filters.append(chip);}
    const favoriteFilter=button("☆ Favorit",()=>{catalogFavorites=!catalogFavorites;draw();},"favorite-filter");
    const count=el("p","","catalog-count");count.setAttribute("role","status");const items=el("div",null,"category-tools");
    const library=el("a","Buku dan materi belajar — Pustaka Digital");library.href="https://cuan74468-ux.github.io/buku-pintar-vibe-coder/";library.target="_blank";library.rel="noopener noreferrer";
    const note=el("small","","favorite-note");view.replaceChildren(head,search,filters,favoriteFilter,note,count,items,library);
    const draw=()=>{
      favoriteFilter.textContent=(catalogFavorites?"★":"☆")+" Favorit ("+favorites.list().length+")";favoriteFilter.setAttribute("aria-pressed",String(catalogFavorites));
      note.textContent=favorites.durable?"Favorit disimpan pada browser ini.":"Favorit tersedia selama sesi ini.";
      syncFavoriteNav();items.replaceChildren();
      const tools=filteredTools(search.value,cat,catalogFavorites);
      for(const t of tools){const f=t.feature,entry=el("div",null,"catalog-entry"),card=button("",()=>change(t.open),"category-tool");card.dataset.tool=f.id;
       card.append(el("small",t.mode,"tool-mode"),el("strong",f.title),el("small",f.description));
       const star=favoriteButton(f,()=>{draw();const restored=items.querySelector('[data-favorite="'+f.id+'"]');(restored||favoriteFilter).focus({preventScroll:true});});
       entry.append(card,star);items.append(entry);
      }
      count.textContent=tools.length+" alat ditemukan";
      if(!tools.length)items.append(el("p",catalogFavorites?"Belum ada favorit yang cocok. Matikan filter favorit atau pilih kategori lain.":"Alat tidak ditemukan. Coba kata kunci atau kategori lain.","empty"));
    };
    search.addEventListener("input",draw);draw();
  }
  sideSearch.addEventListener("input",renderNavigation);
  function renderNavigation(){
    home.setAttribute("aria-current",page==="home"?"page":"false");
    recent.setAttribute("aria-current",page==="history"?"page":"false");
    recent.textContent="Aset sesi ("+store.list().length+")";
    for(const [id,b] of mobileButtons)b.setAttribute("aria-current",id===((page==="tool"||page==="category")?"search":page)?"page":"false");
    mobileButtons.get("history").querySelector(".mobile-label").textContent="Hasil ("+store.list().length+")";
    syncFavoriteNav();
    if(page==="tool"&&current){const heading=view.querySelector(".tool-heading");if(heading){let star=heading.querySelector(".favorite-toggle");if(!star){star=favoriteButton(current,()=>syncFavoriteNav());star.classList.add("workspace-favorite");heading.append(star);}else syncFavoriteButton(star,current);}}
    groups.replaceChildren();
    const matches=filteredTools(sideSearch.value);
    for(const cat of CATEGORIES){
      const tools=matches.filter(t=>t.feature.category===cat);if(!tools.length)continue;
      const details=el("details",null,"nav-category");details.open=!!sideSearch.value.trim()||opened.has(cat)||tools.some(t=>t.feature.id===current?.id);
      const summary=el("summary",cat);details.append(summary);
      details.addEventListener("toggle",()=>{if(!sideSearch.value.trim()){if(details.open)opened.add(cat);else opened.delete(cat);}});
      for(const t of tools){const item=button(t.feature.title,()=>change(t.open),"nav-tool");item.setAttribute("aria-current",current?.id===t.feature.id?"page":"false");details.append(item);}
      groups.append(details);
    }
    if(!matches.length)groups.append(el("p","Alat tidak ditemukan.","empty"));
    setNav();
  }
  function roiWorkspace(){
    page="tool";current=ROI_TOOL;slots=[];result=null;
    const heading=el("div",null,"tool-heading");heading.append(button("‹ "+ROI_TOOL.category,()=>change(()=>categoryView(ROI_TOOL.category)),"tool-back"),el("h1",ROI_TOOL.title),el("p","Perhitungan lokal, tanpa kuota AI. Isi nominal Rupiah dengan angka saja."));
    const layout=el("div",null,"layout"),form=el("form",null,"card input-panel"),output=el("section",null,"card roi-output");output.setAttribute("aria-live","polite");
    const defs=[["price","Harga jual per pesanan","15000"],["cogs","HPP per pesanan","7000"],["extra","Biaya lain per pesanan (kemasan, fee, dll.)","1000"],["adSpend","Total biaya iklan","50000"],["orders","Jumlah pesanan dari iklan","10"]];
    const fields={};
    form.append(el("h2","1. Masukkan angka usaha"));
    for(const [key,label,hint] of defs){const l=el("label",label);l.htmlFor="roi-"+key;const input=el("input");input.id=l.htmlFor;input.type="text";input.inputMode="numeric";input.pattern="[0-9]+";input.maxLength=12;input.required=true;input.placeholder="Contoh: "+hint;input.autocomplete="off";fields[key]=input;form.append(l,input);}
    const submit=el("button","Hitung hasil","primary");submit.type="submit";const status=el("p",null,"status");status.setAttribute("role","status");
    form.append(el("small","Isi 0 jika tidak ada biaya atau pesanan. Gunakan jumlah pesanan yang dapat diatribusikan ke iklan."),el("div",null,"actions"),status);form.querySelector(".actions").append(submit);
    const disclaimer="Laba estimasi sebelum biaya tetap, pajak, retur dan biaya lain yang belum dimasukkan. Hasil bukan prediksi penjualan.";
    output.append(el("h2","2. Hasil perhitungan"),el("p","Hasil muncul setelah angka dihitung."),el("small",disclaimer));
    for(const input of Object.values(fields))input.addEventListener("input",()=>{status.textContent="";output.replaceChildren(el("h2","2. Hasil perhitungan"),el("p","Angka berubah. Hitung kembali."),el("small",disclaimer));});
    form.addEventListener("submit",e=>{e.preventDefault();if(disposed||active)return;
      try{
        const r=calculateAds(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))),rows=adsReport(r);
        output.replaceChildren(el("h2","2. Hasil perhitungan"));
        const metric=el("dl",null,"roi-metrics");for(const [label,value] of rows){const row=el("div");row.append(el("dt",label),el("dd",value));metric.append(row);}output.append(metric);
        if(r.margin<=0)output.append(el("p","Margin per pesanan nol atau negatif. Evaluasi harga jual dan biaya.","quality-warn"));
        if(r.orders===0)output.append(el("p","Belum ada pesanan. CPA belum dapat dihitung.","quality-warn"));
        if(r.adSpend===0)output.append(el("p","Tidak ada biaya iklan. ROAS dan laba/biaya iklan tidak terdefinisi."));
        output.append(el("small",disclaimer));status.textContent="Perhitungan selesai, tanpa permintaan AI.";
        const text=el("textarea");text.value=rows.map(([k,v])=>k+": "+v).join("\n")+"\n\n"+disclaimer;text.readOnly=true;text.rows=6;text.setAttribute("aria-label","Ringkasan perhitungan");const copyStatus=el("small");copyStatus.setAttribute("role","status");const details=el("details");details.append(el("summary","Salin ringkasan"),text,button("Salin teks",async()=>{try{const mode=await copyResult(text);copyStatus.textContent=mode==="manual"?"Teks dipilih. Gunakan menu Salin.":"Teks disalin.";}catch{copyStatus.textContent="Salin teks secara manual.";}}),copyStatus);output.append(details);
      }catch{status.textContent="Masukkan angka bulat yang valid. Harga jual minimal Rp1, biaya dan pesanan tidak boleh negatif.";output.replaceChildren(el("h2","2. Hasil perhitungan"),el("p","Periksa angka sebelum menghitung."));}
    });
    layout.append(form,output);view.replaceChildren(heading,layout);
  }
  function hppWorkspace(){
    page="tool";current=HPP_TOOL;slots=[];result=null;
    const heading=el("div",null,"tool-heading");heading.append(button("‹ "+HPP_TOOL.category,()=>change(()=>categoryView(HPP_TOOL.category)),"tool-back"),el("h1",HPP_TOOL.title),el("p","Hitung biaya satu batch resep dan target penjualan bulanan serta harian. Tanpa kuota AI."));
    const layout=el("div",null,"layout"),form=el("form",null,"card input-panel"),output=el("section",null,"card roi-output");output.setAttribute("aria-live","polite");
    const defs=[["ingredients","Total biaya bahan yang dipakai per batch (Rp)","100000"],["production","Biaya produksi variabel lain per batch (Rp)","20000"],["planned","Perkiraan porsi sebelum susut","12"],["yieldQty","Porsi layak jual setelah susut","10"],["packaging","Kemasan dan biaya variabel per porsi (Rp)","1000"],["price","Harga jual per porsi (Rp)","20000"],["fixed","Biaya tetap per bulan (Rp)","700000"],["target","Target porsi terjual per bulan","150"],["days","Jumlah hari buka per bulan (1–31)","26"]];
    const fields={};form.append(el("h2","1. Masukkan biaya dan hasil resep"),el("small","Gunakan biaya bahan yang benar-benar dipakai, termasuk bagian yang terbuang. Jangan tambahkan biaya susut lagi; susut sudah diperhitungkan melalui jumlah porsi layak jual."));
    for(const [key,label,hint] of defs){const l=el("label",label);l.htmlFor="hpp-"+key;const input=el("input");input.id=l.htmlFor;input.type="text";input.inputMode="numeric";input.pattern="[0-9]+";input.maxLength=12;input.required=true;input.placeholder="Contoh: "+hint;input.autocomplete="off";fields[key]=input;form.append(l,input);}
    const submit=el("button","Hitung HPP","primary");submit.type="submit";const status=el("p",null,"status");status.setAttribute("role","status");const actions=el("div",null,"actions");actions.append(submit);form.append(el("small","Isi 0 jika suatu biaya tidak ada. Biaya tetap tidak boleh dihitung ulang sebagai biaya variabel."),actions,status);
    const disclaimer="Estimasi dengan asumsi seluruh porsi target terjual, HPP dan harga tetap. Belum termasuk pajak atau biaya yang tidak dimasukkan. HPP ditampilkan sampai dua desimal; BEP memakai rasio asli. Target harian dibulatkan ke atas dalam porsi utuh; omzet harian mengikuti jumlah porsi tersebut, bukan rata-rata omzet bulanan.";
    const reset=msg=>output.replaceChildren(el("h2","2. Hasil perhitungan"),el("p",msg),el("small",disclaimer));
    reset("Hasil muncul setelah angka dihitung.");
    for(const input of Object.values(fields))input.addEventListener("input",()=>{status.textContent="";reset("Angka berubah. Hitung kembali.");});
    form.addEventListener("submit",e=>{e.preventDefault();if(disposed||active)return;
      try{
        const r=calculateHpp(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]))),rows=hppReport(r);
        output.replaceChildren(el("h2","2. Hasil perhitungan"));const metric=el("dl",null,"roi-metrics");for(const [label,value] of rows){const row=el("div");row.append(el("dt",label),el("dd",value));metric.append(row);}output.append(metric);
        if(r.margin<=0)output.append(el("p","Margin kontribusi nol atau negatif. Perbaiki HPP atau harga jual sebelum menentukan target impas.","quality-warn"));
        output.append(el("small",disclaimer));status.textContent="Perhitungan selesai, tanpa permintaan AI.";
        const text=el("textarea");text.value=rows.map(([k,v])=>k+": "+v).join("\n")+"\n\n"+disclaimer;text.readOnly=true;text.rows=6;text.setAttribute("aria-label","Ringkasan perhitungan HPP");const copyStatus=el("small");copyStatus.setAttribute("role","status");const details=el("details");details.append(el("summary","Salin ringkasan"),text,button("Salin teks",async()=>{try{const mode=await copyResult(text);copyStatus.textContent=mode==="manual"?"Teks dipilih. Gunakan menu Salin.":"Teks disalin.";}catch{copyStatus.textContent="Salin teks secara manual.";}}),copyStatus);output.append(details);
      }catch(err){status.textContent=err?.message==="HPP_RESULT_RANGE"?"Target impas melampaui batas hitung aman. Periksa margin, harga dan biaya tetap.":"Gunakan angka bulat yang valid. Harga jual dan porsi minimal 1; porsi layak jual tidak boleh melebihi perkiraan porsi; hari buka 1–31.";reset("Periksa angka sebelum menghitung.");}
    });
    layout.append(form,output);view.replaceChildren(heading,layout);
  }
  function addressWorkspace(){
    page="tool";current=ADDRESS_TOOL;slots=[];result=null;
    const heading=el("div",null,"tool-heading");heading.append(button("‹ "+ADDRESS_TOOL.category,()=>change(()=>categoryView(ADDRESS_TOOL.category)),"tool-back"),el("h1",ADDRESS_TOOL.title),el("p","Tempel alamat chat, periksa hasil, lalu unduh label. Data tidak dikirim ke AI atau disimpan oleh alat ini."));
    const layout=el("div",null,"layout"),form=el("section",null,"card input-panel"),output=el("section",null,"card roi-output");
    const source=el("textarea");source.id="address-source";source.rows=6;source.maxLength=4000;source.autocomplete="off";source.placeholder="Atas nama Budi\nNo HP 081234567890\nJl. Contoh No. 10\nRT 01/RW 02\nKode pos 12345";
    const sourceLabel=el("label","Teks alamat pelanggan");sourceLabel.htmlFor=source.id;
    const status=el("p",null,"status");status.setAttribute("role","status");const extra=el("textarea");extra.readOnly=true;extra.rows=3;extra.hidden=true;extra.setAttribute("aria-label","Baris belum dipetakan");
    const fields={};let dirty=false;
    const fieldDefs=[["name","Nama penerima"],["phone","Nomor telepon"],["address","Alamat lengkap"],["postal","Kode pos (opsional)"],["sender","Pengirim (opsional)"],["note","Catatan atau patokan (opsional)"]];
    const check=el("input");check.type="checkbox";check.id="address-confirm";
    const checkLabel=el("label","Saya sudah memeriksa semua data dan baris yang belum dipetakan.");checkLabel.htmlFor=check.id;
    const format=el("select");format.id="address-format";for(const [v,l] of [["58mm","Thermal 58 mm"],["A6","A6 — 105 × 148 mm"]]){const o=el("option",l);o.value=v;format.append(o);}const formatLabel=el("label","Ukuran kertas");formatLabel.htmlFor=format.id;
    const preview=el("div");preview.setAttribute("aria-live","polite");const save=button("Unduh label HTML",()=>{try{
      if(dirty||!check.checked)throw Error("ADDRESS_CONFIRM_REQUIRED");
      const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
      const html=labelHtml(data,format.value,check.checked),url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));const a=el("a");a.href=url;a.download="linggau-label-"+format.value+".html";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent="Unduhan diminta. Buka file, lalu cetak dengan ukuran kertas yang dipilih.";
    }catch{status.textContent="Periksa alamat, nomor telepon, dan konfirmasi sebelum mengunduh.";}},"primary");
    function draw(){const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));preview.replaceChildren();for(const [k,label] of fieldDefs){if(data[k]){const block=el("div");const value=el("p",data[k]);value.style.whiteSpace="pre-wrap";value.style.overflowWrap="anywhere";block.append(el("strong",label),value);preview.append(block);}}let valid=false;try{validateAddress(data);valid=true;}catch{}save.disabled=dirty||!valid||!check.checked;}
    function invalidate(){check.checked=false;draw();}
    const parse=button("Pisahkan alamat",()=>{try{const r=parseAddress(source.value);for(const [k,v] of Object.entries(r.fields))fields[k].value=v;extra.value=r.unassigned.join("\n");extra.hidden=!r.unassigned.length;dirty=false;status.textContent=r.warnings.join(" ")||"Data dikenali. Periksa kembali dengan chat asli.";invalidate();}catch{dirty=true;invalidate();status.textContent="Teks terlalu panjang. Batasi hingga 4.000 karakter.";}},"primary");
    form.append(el("h2","1. Tempel alamat"),sourceLabel,source,el("small","Boleh memakai format chat biasa. Nama tanpa penanda, nomor yang bertentangan, dan informasi lain yang meragukan tetap perlu diperiksa."),parse,status,extra,el("h2","2. Periksa dan lengkapi"));
    for(const [k,label] of fieldDefs){const l=el("label",label),input=el(k==="address"?"textarea":"input");input.id="address-"+k;l.htmlFor=input.id;input.maxLength=ADDRESS_LIMITS[k];input.autocomplete="off";if(k==="address")input.rows=4;else input.type=k==="phone"?"tel":"text";if(k==="postal")input.inputMode="numeric";fields[k]=input;input.addEventListener("input",invalidate);form.append(l,input);}
    source.addEventListener("input",()=>{dirty=true;extra.value="";extra.hidden=true;status.textContent="Teks sumber berubah. Pisahkan alamat kembali.";invalidate();});
    const reset=button("Bersihkan data",()=>{source.value="";extra.value="";extra.hidden=true;for(const f of Object.values(fields))f.value="";dirty=false;status.textContent="Data dibersihkan.";invalidate();});
    format.addEventListener("change",invalidate);check.addEventListener("change",draw);
    output.append(el("h2","3. Pratinjau dan unduh"),el("small","Pratinjau isi, bukan simulasi ukuran kertas."),preview,formatLabel,format,check,checkLabel,save,reset,el("small","Buka file HTML yang diunduh di browser. Pilih Cetak, skala 100%, margin nol, matikan header/footer; untuk thermal pilih roll 58 mm dan panjang sesuai isi. A6 memakai 105 × 148 mm. Periksa pratinjau dan hasil cetak; printer/driver menentukan area cetak aktual. Jangan cetak jika ada bagian terpotong."),el("small","File mengandung data pelanggan. Simpan dan hapus secara aman; alat tidak memverifikasi lokasi atau kode pos."));
    layout.append(form,output);view.replaceChildren(heading,layout);draw();
  }
  function promoWorkspace(){
    page="tool";current=PROMO_TOOL;slots=[];result=null;const epoch=viewEpoch;let photo=null,loading=false,poster=null,copy=null,seq=0;
    const heading=el("div",null,"tool-heading");heading.append(button("‹ "+PROMO_TOOL.category,()=>change(()=>categoryView(PROMO_TOOL.category)),"tool-back"),el("h1",PROMO_TOOL.title),el("p","Buat desain dari foto asli tanpa AI gambar, lalu buat tiga pesan WA dari fakta yang sama."));
    const layout=el("div",null,"layout"),form=el("section",null,"card input-panel"),output=el("section",null,"card roi-output"),status=el("p",null,"status");status.setAttribute("role","status");
    const fields={},file=el("input");file.type="file";file.accept="image/jpeg,image/png,image/webp";file.id="promo-file";
    const label=el("label","Foto produk asli");label.htmlFor=file.id;
    const picker=el("select");picker.id="promo-asset";const blank=el("option","Atau pilih hasil dari aset sesi");blank.value="";picker.append(blank);
    for(const a of store.list().filter(x=>x.kind==="image")){const o=el("option",(getFeature(a.featureId)?.title||a.featureId)+" · "+a.id);o.value=a.id;picker.append(o);}
    const pickerLabel=el("label","Aset sesi (opsional)");pickerLabel.htmlFor=picker.id;
    const preview=el("div",null,"promo-photo-preview");form.append(el("h2","1. Pilih foto"),label,file,pickerLabel,picker,preview,el("small","JPG, PNG, WebP maksimal 8 MB. Seluruh foto ditampilkan tanpa crop; ukuran dapat diperkecil."),el("h2","2. Isi fakta promosi"));
    for(const [k,title] of [["name","Nama produk"],["price","Harga atau penawaran persis"],["cta","Ajakan bertindak (opsional)"],["facts","Fakta produk untuk pesan WA (opsional)"],["audience","Target pembeli (wajib untuk WA)"],["contact","Cara pesan dan syarat (opsional)"]]){
      const l=el("label",title),f=el(["facts","contact"].includes(k)?"textarea":"input");f.id="promo-"+k;l.htmlFor=f.id;f.maxLength=PROMO_LIMITS[k];f.autocomplete="off";fields[k]=f;form.append(l,f);
    }
    for(const [k,title,choices] of [["ratio","Ukuran poster",[["1:1","Feed 1:1 — 1080 × 1080"],["9:16","Story 9:16 — 1080 × 1920"]]],["theme","Tema",[["warm","Hangat"],["light","Terang"],["dark","Kontras gelap"]]],["tone","Nada pesan WA",[["Natural","Natural"],["Profesional","Profesional"],["Persuasif ringan","Persuasif ringan"]]]]){
      const l=el("label",title),f=el("select");f.id="promo-"+k;l.htmlFor=f.id;for(const [v,t] of choices){const o=el("option",t);o.value=v;f.append(o);}fields[k]=f;form.append(l,f);
    }
    const posterArea=el("section"),copyArea=el("section");output.append(el("h2","3. Hasil promosi"),posterArea,copyArea);
    const render=button("Buat poster lokal",async()=>run("poster"),"primary"),write=button("Buat 3 pesan WA",async()=>run("copy"));
    const reset=button("Bersihkan data",()=>{++seq;photo=poster=copy=null;file.value=picker.value="";for(const [k,f] of Object.entries(fields)){if(f.tagName==="SELECT")f.selectedIndex=0;else f.value="";}preview.replaceChildren();status.textContent="Data dibersihkan.";draw();refresh();});
    const controls=[file,picker,...Object.values(fields),reset];
    const values=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
    function refresh(){for(const c of controls)c.disabled=active||loading;let valid=false,wa=false;try{promoPlan(values());valid=true;promoCopyValues(values());wa=true;}catch{}render.disabled=active||loading||!photo||!valid;write.disabled=active||loading||!wa||!client.available().textToText;setNav();}
    function draw(){
      posterArea.replaceChildren(el("h3","Poster"));copyArea.replaceChildren(el("h3","Pesan WhatsApp"));
      if(poster){const p=image(poster);p.alt="Poster promosi lokal";p.className="promo-result";const actions=el("div",null,"actions");actions.append(button("Unduh poster PNG",()=>download({...poster,id:"poster-promo"}),"primary"));if(!poster.saved)actions.append(button("Simpan ke aset sesi",()=>{if(!poster||poster.saved)return;try{store.add(poster,PROMO_TOOL.id,photo?.id?[photo.id]:[]);poster={...poster,saved:true};draw();renderNavigation();}catch(e){status.textContent=friendlyError(e);}}));posterArea.append(p,el("small","Foto asli diperkecil jika perlu; nama, harga dan CTA dirender secara lokal."),actions);}
      else posterArea.append(el("p","Poster belum dibuat.","empty"));
      if(copy){const {valid,parts}=copy;copyArea.append(el("small",valid?"Format tiga opsi sesuai. Periksa fakta, harga dan kontak sebelum menggunakan.":"Format AI belum memenuhi kontrak. Periksa hasil; jalankan ulang secara manual bila diperlukan."));if(valid){for(const part of parts){const text=el("textarea");text.value=part.body;text.readOnly=true;text.rows=5;text.setAttribute("aria-label",part.heading);const note=el("small");note.setAttribute("role","status");copyArea.append(el("h4",part.heading),text,button("Salin "+part.heading.toLowerCase(),async()=>{try{const m=await copyResult(text);note.textContent=m==="manual"?"Teks dipilih. Salin manual.":"Teks disalin.";}catch{note.textContent="Salin teks secara manual.";}}),note);}}else{const raw=el("textarea");raw.value=copy.raw;raw.readOnly=true;raw.rows=8;raw.setAttribute("aria-label","Hasil AI yang perlu diperiksa");copyArea.append(raw);}}
      else copyArea.append(el("p","Pesan belum dibuat. Langkah ini opsional dan memakai kuota AI.","empty"));
    }
    function invalidate(){poster=copy=null;draw();refresh();}
    for(const f of Object.values(fields))f.addEventListener("input",invalidate);
    async function accept(source,fromStore){const n=++seq;photo=null;preview.replaceChildren();invalidate();if(!source)return;loading=true;refresh();try{const a=await prepareWorkingPhoto(fromStore?source:await readImage(source));if(disposed||epoch!==viewEpoch||n!==seq)return;photo=a;const p=image(a);p.alt="Foto sumber";p.className="promo-result";preview.append(p);status.textContent="Foto siap."; }catch(e){if(epoch===viewEpoch&&n===seq)status.textContent=friendlyError(e);}finally{if(epoch===viewEpoch&&n===seq){loading=false;refresh();}}}
    file.addEventListener("change",()=>{picker.value="";void accept(file.files?.[0],false);});picker.addEventListener("change",()=>{file.value="";void accept(store.get(picker.value),true);});
    async function run(kind){if(active||loading||disposed)return;const v=values();closeConfirmation();active=true;refresh();status.textContent=kind==="poster"?"Merender poster secara lokal…":"Mengirim fakta teks ke Gemini (tanpa foto)…";try{
      if(kind==="poster"){poster=null;draw();const p=await renderPromoPoster(photo,v,{signal});if(disposed||signal?.aborted||epoch!==viewEpoch)return;poster=p;status.textContent="Poster selesai tanpa permintaan AI.";}
      else{copy=null;draw();const cv=promoCopyValues(v),out=await client.execute(getFeature("wa-promo-copy"),cv,[]);if(disposed||signal?.aborted||epoch!==viewEpoch)return;copy={...promoMessages(out.text,cv),raw:out.text};status.textContent=copy.valid?"Tiga opsi tersedia. Periksa fakta sebelum menyalin.":"Format belum sesuai; tidak ada retry otomatis.";}
      draw();
    }catch(e){if(!disposed&&epoch===viewEpoch)status.textContent=e?.message==="PROMO_INPUT"?"Lengkapi nama, harga, dan pengaturan poster.":e?.message==="PROMO_AUDIENCE"?"Isi target pembeli.":friendlyError(e);}finally{active=false;if(!disposed&&epoch===viewEpoch)refresh();}}
    const actions=el("div",null,"actions");actions.append(render,write,reset);form.append(actions,status,el("small","Foto tidak dikirim ke AI. Hanya fakta teks dikirim saat Anda menekan Buat 3 pesan WA. Tidak ada pengiriman pesan otomatis."));
    layout.append(form,output);view.replaceChildren(heading,layout);draw();refresh();
  }
  function qrisWorkspace(){
    page="tool";current=QRIS_TOOL;slots=[];result=null;const epoch=viewEpoch;let source=null,poster=null,loading=false;
    const heading=el("div",null,"tool-heading");heading.append(button("‹ "+QRIS_TOOL.category,()=>change(()=>categoryView(QRIS_TOOL.category)),"tool-back"),el("h1",QRIS_TOOL.title),el("p","Gunakan gambar QRIS asli dari penyedia pembayaran usaha Anda. Alat ini tidak membuat QRIS atau memverifikasi rekening."));
    const layout=el("div",null,"layout"),form=el("section",null,"card input-panel"),output=el("section",null,"card roi-output"),status=el("p",null,"status");status.setAttribute("role","status");
    const file=el("input");file.id="qris-file";file.type="file";file.accept="image/png,image/jpeg,image/webp";
    const merchant=el("input");merchant.id="qris-merchant";merchant.maxLength=70;merchant.autocomplete="off";
    const format=el("select");format.id="qris-format";for(const [v,t] of [["A6","A6 — 105 × 148 mm"],["A5","A5 — 148 × 210 mm"]]){const o=el("option",t);o.value=v;format.append(o);}
    const check=el("input");check.id="qris-confirm";check.type="checkbox";const checkLabel=el("label","Saya memastikan gambar QRIS asli, utuh, milik usaha saya dan nama penerima sesuai.");checkLabel.htmlFor=check.id;
    const verified=el("input");verified.id="qris-scan-confirm";verified.type="checkbox";const verifiedLabel=el("label","Saya telah memindai pratinjau dan memeriksa nama penerima tanpa melakukan pembayaran.");verifiedLabel.htmlFor=verified.id;
    const preview=el("div");const data=()=>({format:format.value,merchant:merchant.value,confirmed:check.checked});
    const labelFor=(f,t)=>{const l=el("label",t);l.htmlFor=f.id;return l;};
    const save=button("Unduh QRIS PNG",()=>{if(poster&&verified.checked&&!active&&!loading)download({...poster,id:"qris-"+format.value});},"primary");
    function draw(){output.replaceChildren(el("h2","2. Pratinjau dan uji scan"));if(poster){const p=image(poster);p.className="promo-result";p.alt="Poster QRIS dari gambar sumber";output.append(p,el("small","Piksel gambar sumber cocok dengan ekspor PNG; ini bukan verifikasi QRIS atau nama rekening."),verified,verifiedLabel,save,el("small","Jika pratinjau gagal dipindai, jangan gunakan poster. Cetak PNG dengan ukuran kertas yang dipilih dan uji scan ulang dari hasil cetak sebelum dipasang."));}else output.append(el("p","Poster belum dibuat.","empty"));save.disabled=!poster||!verified.checked||active||loading;}
    function refresh(){for(const f of [file,merchant,format,check,reset])f.disabled=active||loading;let valid=false;try{if(source){qrisPlan(data(),source.width,source.height);valid=true;}}catch{}render.disabled=active||loading||!valid;save.disabled=!poster||!verified.checked||active||loading;setNav();}
    function invalidate(){poster=null;verified.checked=false;draw();refresh();}
    const render=button("Buat poster QRIS lokal",async()=>{if(active||loading||disposed||!source)return;active=true;invalidate();status.textContent="Memeriksa dan menyusun gambar QRIS secara lokal…";try{const p=await renderQrisPoster(source,data(),{signal});if(disposed||epoch!==viewEpoch||signal?.aborted)return;poster=p;status.textContent="Poster siap diuji scan. Tidak ada panggilan AI.";draw();}catch(e){if(!disposed&&epoch===viewEpoch)status.textContent=e?.message==="QRIS_TRANSPARENT"?"Gambar memiliki transparansi. Gunakan gambar resmi berlatar buram.":e?.message==="QRIS_PIXEL_MISMATCH"?"Piksel berubah saat ekspor. Poster ditolak.":friendlyError(e);}finally{active=false;if(!disposed&&epoch===viewEpoch)refresh();}},"primary");
    const reset=button("Bersihkan data",()=>{source=null;file.value=merchant.value="";check.checked=false;preview.replaceChildren();status.textContent="Data dibersihkan.";invalidate();});
    file.addEventListener("change",async()=>{source=null;check.checked=false;preview.replaceChildren();invalidate();if(!file.files?.[0])return;loading=true;refresh();try{const a=await readImage(file.files[0]);if(disposed||epoch!==viewEpoch)return;source=a;const p=image(a);p.className="promo-result";p.alt="Gambar QRIS sumber";preview.append(p);status.textContent="Gambar siap. Periksa nama penerima dan konfirmasi.";}catch(e){if(epoch===viewEpoch)status.textContent=friendlyError(e);}finally{loading=false;if(!disposed&&epoch===viewEpoch)refresh();}});
    for(const f of [merchant,format])f.addEventListener("input",()=>{check.checked=false;invalidate();});
    check.addEventListener("change",()=>{invalidate();if(source&&check.checked){try{qrisPlan(data(),source.width,source.height);}catch{status.textContent="Ukuran gambar tidak sesuai area cetak tanpa resampling. Pilih A5 atau gunakan file resmi lain (minimal 320 × 320 piksel).";}}});
    verified.addEventListener("change",()=>{save.disabled=!poster||!verified.checked||active||loading;});
    form.append(el("h2","1. Gambar QRIS resmi"),labelFor(file,"Unggah gambar QRIS asli"),file,preview,el("small","JPG, PNG, WebP maksimal 8 MB. Tidak ada crop, resize atau pengubahan kode. Foto harus utuh dan berlatar buram."),labelFor(merchant,"Nama usaha tambahan (opsional)"),merchant,labelFor(format,"Ukuran kertas"),format,check,checkLabel,render,reset,status,el("small","Data hanya diproses di ruang kerja ini, tidak dikirim ke AI atau disimpan ke aset sesi. Unduhan memuat QR pembayaran: simpan dengan aman."));
    layout.append(form,output);view.replaceChildren(heading,layout);draw();refresh();
  }
  function chatHome(){
    page="home";current=null;slots=[];result=null;
    const panel=el("section",null,"chat-home"), intro=el("div",null,"chat-intro");
    const big=el("img",null,"chat-logo");big.src=mark.src;big.alt="";
    intro.append(big,el("small","RUANG KERJA DIGITAL","eyebrow"),el("h1","Apa yang ingin Anda kerjakan?"),el("p","Mulai percakapan atau pilih alat untuk foto, promosi, dan pekerjaan usaha."),button("Jelajahi alat kerja",()=>change(()=>categoryView("all")),"welcome-tools"));
    const bar=el("div",null,"chat-bar");const fresh=button("＋ Chat baru",()=>{if(active)return;const reset=()=>{conversation.clear();chatHome();};if(conversation.list().length)confirmAction("Mulai percakapan baru? Percakapan lama akan dihapus, hasil alat tetap tersimpan.","Mulai chat baru",reset);else reset();},"chat-new");bar.append(el("strong","Asisten AI"),fresh);
    const messages=el("div",null,"chat-messages");messages.setAttribute("role","log");messages.setAttribute("aria-label","Percakapan");messages.setAttribute("aria-live","polite");
    const form=el("form",null,"chat-composer");const field=el("textarea");field.rows=1;field.maxLength=CHAT_MAX_INPUT;field.placeholder="Tulis pesan…";field.setAttribute("aria-label","Pesan untuk asisten AI");
    const status=el("p",null,"chat-status");status.setAttribute("role","status");
    const send=el("button","↑","chat-send");send.type="submit";send.setAttribute("aria-label","Kirim pesan");send.title="Kirim pesan";
    const foot=el("div",null,"chat-compose-actions");foot.append(send);
    const inputRow=el("div",null,"chat-input-row");inputRow.append(field,foot);
    const info=el("details",null,"chat-info");info.append(el("summary","Tentang asisten & privasi"),el("p","Percakapan tersimpan sementara di halaman ini, bukan di akun Gmail. Asisten memakai konteks terbaru yang muat dalam batas prompt; percakapan lama dapat tidak ikut terkirim. Tidak memiliki akses langsung ke web, Gmail, Drive atau tindakan eksternal. Pesan dikirim ke Gemini saat Anda menekan Kirim. Hindari informasi sensitif."));
    form.append(inputRow,status,info);
    panel.append(bar,intro,messages,form);view.replaceChildren(panel);
    let started=conversation.list().length>0;
    function draw(pending="",latest=false){
      const turns=conversation.list();intro.hidden=started;messages.hidden=!started;messages.replaceChildren();
      for(const turn of turns){
        const u=el("article",null,"chat-user");u.append(el("strong","Anda"),el("p",turn.user,"chat-body"));
        const a=el("article",null,"chat-assistant");a.append(el("strong","Linggau AI"),renderChatBody(turn.assistant));
        const feedback=el("small");feedback.setAttribute("role","status");
        a.append(button("Salin jawaban",async()=>{let tmp=a.querySelector("textarea");if(!tmp){tmp=el("textarea");tmp.value=turn.assistant;tmp.readOnly=true;tmp.setAttribute("aria-label","Jawaban untuk disalin");a.append(tmp);}try{const mode=await copyResult(tmp);feedback.textContent=mode==="manual"?"Teks dipilih. Gunakan menu Salin.":"Teks disalin.";if(mode!=="manual")tmp.remove();}catch{feedback.textContent="Pilih teks secara manual.";}}, "chat-copy"),feedback);
        messages.append(u,a);
      }
      if(pending){
        const u=el("article",null,"chat-user");u.append(el("strong","Anda"),el("p",pending,"chat-body"));messages.append(u);
        messages.scrollTop=messages.scrollHeight;
      }else if(latest){
        // Keep the beginning of a long new answer visible, rather than jumping to its end.
        const answer=messages.lastElementChild;
        if(answer)messages.scrollTop+=answer.getBoundingClientRect().top-messages.getBoundingClientRect().top;
      }
    }
    function resizeComposer(){field.style.height="auto";field.style.height=Math.max(44,Math.min(112,field.scrollHeight))+"px";}
    function refreshChat(){send.disabled=active||!field.value.trim()||!client.available().textToText;field.disabled=active;fresh.disabled=active;send.textContent=active?"…":"↑";send.setAttribute("aria-label",active?"Pesan sedang diproses":"Kirim pesan");send.title=active?"Pesan sedang diproses":"Kirim pesan";send.setAttribute("aria-busy",String(active));resizeComposer();setNav();}
    field.addEventListener("input",refreshChat);
    form.addEventListener("submit",async e=>{
      e.preventDefault();if(active||!field.value.trim()||!client.available().textToText)return;
      const input=field.value.trim();let prompt;try{prompt=conversation.prompt(input);}catch(e){status.textContent=friendlyError(e);return;}closeConfirmation();active=true;started=true;info.open=false;draw(input);status.textContent="Memproses pesan…";refreshChat();
      try{const res=await client.chat(prompt);if(disposed||signal?.aborted)return;conversation.append(input,res.text);field.value="";draw("",true);status.textContent="";ready.textContent="Siap digunakan";}
      catch(e){if(!disposed){draw();status.textContent=friendlyError(e);ready.textContent="Proses belum berhasil";}}
      finally{active=false;if(!disposed){refreshChat();if(!compact.matches)field.focus({preventScroll:true});}}
    });
    draw();refreshChat();
  }
  function reuse(asset){
    if(asset.kind!=="image")return;
    const card=el("div",null,"card");card.append(el("h3","Pakai ulang hasil"));
    for(const f of findFeatures().filter(x=>x.slots.length))for(let i=0;i<f.slots.length;i++)card.append(button(f.title+" · "+f.slots[i],()=>change(()=>workspace(f,asset,i))));
    view.append(card);
  }
  function resultCard(asset,target){
    target.replaceChildren(el("h3","Hasil · "+(getFeature(asset.featureId)?.title||asset.featureId)));
    if(asset.kind==="image"){target.append(image(asset),button("Unduh gambar",()=>{try{download(asset);}catch{tell("Unduhan belum tersedia di browser ini. Coba buka kembali hasil dan unduh ulang.");}},"primary"));if(asset.width&&asset.height)target.append(el("small",asset.width+" × "+asset.height+" px · "+asset.mimeType));}
    else{
      const field=el("textarea",null,"text-result");field.value=asset.text;field.readOnly=true;field.rows=14;field.setAttribute("aria-label","Teks hasil AI");
      const feedback=el("p",null,"copy-feedback");feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
      const actions=el("div",null,"actions");
      const copyButton=button("Salin teks",async()=>{
        copyButton.disabled=true;
        try{
          const mode=await copyResult(field);
          feedback.textContent=mode==="manual"?"Teks sudah dipilih. Tekan Ctrl+C atau gunakan menu Salin di HP.":"Teks berhasil disalin.";
        }catch{feedback.textContent="Salin otomatis tidak tersedia. Gunakan Pilih semua atau Unduh TXT.";}
        finally{copyButton.disabled=false;}
      },"primary");
      actions.append(copyButton,button("Pilih semua",()=>{field.focus();field.select();field.setSelectionRange(0,field.value.length);feedback.textContent="Teks dipilih. Tekan Ctrl+C atau gunakan menu Salin di HP.";}),
        button("Unduh TXT",()=>{try{downloadText(asset);}catch{feedback.textContent="Unduhan dibatasi browser. Gunakan Pilih semua untuk menyalin teks.";}}));
      target.append(field,actions,feedback);
    }
    const checks=asset.quality?.checks||[],warnings=checks.filter(c=>c.state==="warn");
    if(asset.quality?.review?.length){const manual=el("details",null,"quality-panel");manual.append(el("summary","Panduan pemeriksaan hasil"));for(const item of asset.quality.review)manual.append(el("p","• "+item));manual.append(el("small","Kriteria penilaian pengguna; bukan jaminan kualitas atau fakta."));target.append(manual);}
    if(checks.length){
      const notice=el("details",null,"quality-panel result-warning");notice.open=warnings.length>0;notice.append(el("summary",warnings.length?"Perlu diperiksa ("+warnings.length+")":"Pemeriksaan format · "+checks.length+" lulus"));
      for(const c of checks)notice.append(el("p",(c.state==="pass"?"Lulus: ":"Periksa: ")+c.label,c.state==="pass"?"quality-pass":"quality-warn"));
      notice.append(el("small",asset.kind==="image"?"Pemeriksaan otomatis terbatas pada dimensi dan rasio. Identitas, detail dan kualitas visual tetap memerlukan penilaian manusia.":"Pemeriksaan otomatis terbatas pada struktur dan aturan yang dapat dihitung. Fakta, akurasi isi dan kelayakan tetap memerlukan peninjauan."));
      if(warnings.length)notice.append(el("small","Tinjau dan sesuaikan sebelum digunakan. Tidak ada pengulangan AI otomatis."));
      target.append(notice);
    }
    if(asset.kind==="image"){
      const sel=el("select");sel.setAttribute("aria-label","Fitur tujuan");const placeholder=el("option","Pakai ulang ke fitur…");placeholder.value="";sel.append(placeholder);
      for(const f of findFeatures().filter(x=>x.slots.length))f.slots.forEach((s,i)=>{const op=el("option",f.title+" — "+s);op.value=f.id+":"+i;sel.append(op);});
      target.append(sel,button("Pakai ulang",()=>{if(!sel.value)return;const [id,i]=sel.value.split(":");change(()=>workspace(getFeature(id),asset,Number(i)));}));
    }
  }
  function history(){
    page="history";current=null;slots=[];result=null;view.replaceChildren(el("h1","Aset sesi"),el("p","Pakai kembali foto hasil AI pada alat lain atau unduh. Maksimal 10 aset; hilang saat halaman dimuat ulang. Tidak disimpan ke Gmail atau database."));
    const erase=button("Bersihkan sesi",()=>clear.click(),"session-erase");view.append(erase);
    const grid=el("div",null,"grid");view.append(grid);
    for(const a of store.list()){const c=el("article",null,"card");resultCard(a,c);c.append(el("small","Asal aset: "+(a.parents.join(", ")||"input baru")),button("Hapus hasil",()=>change(()=>{store.remove(a.id);history();})));grid.append(c);}
    if(!store.list().length){const empty=el("div",null,"empty history-empty");empty.append(el("h2","Belum ada hasil"),el("p","Hasil dari alat yang Anda gunakan akan tersedia di sesi ini."),button("Pilih alat",()=>change(()=>categoryView("all")),"primary"));grid.append(empty);}
  }
  function workspace(f,initial=null,initialIndex=0){
    page="tool";current=f;slots=f.slots.map(()=>null);result=null;
    const epoch=viewEpoch;let loading=0,maskRevision=0,resultContext=null,pendingReview=null;const revisions=f.slots.map(()=>0);const values={};const inputs=[];const radios=new Map();const fieldGroups=new Map();
    const localSharpen=f.id==="sharpen",precisionSupported=supportsPrecision(f.id),primaryIds=primaryFieldIds(f);let precision=precisionSupported,points=[],maskSource=undefined,maskCanvas=null,maskImage=null,maskControls=[],useAlpha=false,transparent=false,alphaAvailable=false,drawMode=false,visionMask=null,visionBusy=false,brushMode=0,shadow=false,subjectKind=["background","formal-photo"].includes(f.id)?"person":"object",autoDetect=null,regionControl=null,cancelRegion=null,quickPick=null,modeControl=null,lastDetectionCode="",productBeta=false,betaLabel=null,betaBox=null;
    const heading=el("div",null,"tool-heading");const back=button("‹ "+f.category,()=>change(()=>categoryView(f.category)),"tool-back");heading.append(back,el("h1",f.title),el("p",f.description));view.replaceChildren(heading);
    const layout=el("div",null,"layout"), form=el("section",null,"card input-panel"), output=el("section",null,"card output-panel");
    form.id="studio-input";output.id="studio-output";
    const tabs=el("div",null,"workspace-tabs");const editTab=button("Pengaturan",()=>showPane("input"),"pane-tab");const resultTab=button("Hasil",()=>showPane("output"),"pane-tab");
    editTab.setAttribute("aria-controls",form.id);resultTab.setAttribute("aria-controls",output.id);tabs.append(editTab,resultTab);view.append(tabs);
    function showPane(pane){layout.dataset.pane=pane;editTab.setAttribute("aria-pressed",String(pane==="input"));resultTab.setAttribute("aria-pressed",String(pane==="output"));}
    showPane("input");
    form.append(el("h2",f.slots.length?"1. Masukkan foto":"1. Isi kebutuhan Anda"));
    const requiredArea=el("div",null,"required-fields"),mainArea=el("div",null,"main-fields"),advanced=el("details",null,"advanced-settings");advanced.append(el("summary","Pengaturan lanjutan"));if(!f.slots.length)form.append(requiredArea);
    
    const status=el("p","", "status");status.setAttribute("role","status");
    const blocker=el("p",null,"process-blocker");blocker.setAttribute("role","status");blocker.id="process-blocker";
    const run=button("Proses AI",process,"primary"), retry=button("Coba Lagi",process);retry.hidden=true;run.setAttribute("aria-describedby",blocker.id);
    const contextMode=()=>({precision,transparent,shadow,subjectKind,productBeta,maskRevision});
    function invalidateChangedResult(){
      if(!resultContext||sameResultContext(resultContext,values,slots,contextMode()))return;
      if(pendingReview?.state()==="pending")pendingReview.reject();
      pendingReview=null;resultContext=null;result=null;
      output.replaceChildren(el("h2","Pengaturan berubah"),el("p","Buat hasil baru agar sesuai dengan foto dan pilihan saat ini. Hasil yang sudah disimpan tetap tersedia di Aset sesi.","empty"));
      status.textContent="Pengaturan berubah. Proses kembali.";ready.textContent="Siap digunakan";
    }
    function refresh(){
      if(!active)invalidateChangedResult();
      const disabled=active||loading>0||visionBusy;
      let available=client.available()[{"image-to-image":"imageToImage","text-to-image":"textToImage","text-to-text":"textToText"}[f.engine]];
      if(localSharpen)available=true;
      let reason="";
      if(loading>0)reason="Sedang membaca foto…";
      else if(visionBusy)reason="Sedang mendeteksi objek. Tunggu hasil deteksi.";
      else if(slots.some(x=>!x))reason="Unggah foto referensi terlebih dahulu.";
      if(precision){
        available=false;
        if(!reason){
          if(!maskImage)reason="Foto sedang disiapkan.";
          else if(slots[0]?.width*slots[0]?.height>4000000||slots[0]?.width>4096||slots[0]?.height>4096)reason="Foto terlalu besar. Pilih foto maksimal 4 megapiksel.";
          else{try{const route=processingRoute(f,true,{...values,transparent});available=!route.needsAI||client.available().textToImage;if(!available)reason="Mesin pembuat latar tidak tersedia. Pilih putih, beige, atau PNG transparan.";}catch(e){reason=String(e.message).includes("BACKGROUND_UNCHANGED")?"Pilih latar baru atau PNG transparan.":"Periksa pengaturan latar.";} }
        }
      }
      if(!reason&&f.fields.some(p=>p.required&&(!precision||(!transparent&&p.id==="sceneBrief"))&&!String(values[p.id]||"").trim()))reason="Lengkapi kolom wajib.";
      if(!reason&&!available&&!active)reason="Koneksi AI belum tersedia. Buka ulang aplikasi.";
      if(!reason&&!active&&available){try{preflightPrompt(f,precision,{...values,transparent},slots);}catch(e){reason=friendlyError(e);}}
      blocker.textContent=active?"":reason;blocker.hidden=!blocker.textContent;
      form.classList.toggle("precision-active",precision);
      run.disabled=disabled||!!reason||!available;retry.disabled=run.disabled;
      inputs.forEach(x=>x.disabled=disabled);maskControls.forEach(x=>x.disabled=disabled);if(regionControl){regionControl.hidden=subjectKind!=="object";for(const control of maskControls.filter(x=>["Tambah produk lain","Urungkan tambah produk"].includes(x.textContent)))if(!visionMask||subjectKind!=="object")control.hidden=true;}
      if(betaLabel)betaLabel.hidden=!precision||subjectKind!=="object";
      if(maskCanvas)maskCanvas.style.pointerEvents=disabled?"none":"auto";
      for(const [id,group] of fieldGroups)group.hidden=(precision&&(transparent||!["background","customBackground","sceneBrief","presets"].includes(id)))||(precision&&id==="presets"&&!!String(values.customBackground||"").trim())||(localSharpen&&id==="notes");
      run.textContent=active?"Sedang memproses…":f.engine==="text-to-text"?"Buat teks":f.engine==="text-to-image"?"Buat gambar":"Proses foto";setNav();
    }
    const modeArea=el("section",null,"mode-area");
    const precisionPanel=el("section",null,"precision-panel");
    const maskArea=el("div",null,"mask-area");const correction=el("details",null,"precision-correction");correction.append(el("summary","Bantuan pemilihan objek"),maskArea);
    if(precisionSupported){
      const modeLabel=el("label","Cara mengedit");modeLabel.htmlFor="precision-mode";
      const mode=el("select");modeControl=mode;mode.id="precision-mode";for(const [v,t] of [["strict","Ganti latar, pertahankan objek asli"],["ai","Buat ulang dengan AI (detail dapat berubah)"]]){const o=el("option",t);o.value=v;mode.append(o);}
      const modeInfo=el("small","Foto tidak dikirim ke Gemini dalam mode ini. Latar khusus mungkin membutuhkan AI.");
      const explanation=el("small","Pilih latar dan klik Proses foto. Jika objek sulit dipisahkan, kami akan menawarkan pilihan bantuan.");
      const subjectLabel=el("label","Isi foto");subjectLabel.htmlFor="subject-kind";const subject=el("select");subject.id="subject-kind";for(const [value,label] of [["person","Orang / potret"],["object","Produk / makanan / benda"]]){const opt=el("option",label);opt.value=value;subject.append(opt);}subject.value=subjectKind;subject.addEventListener("change",()=>{subjectKind=subject.value;productBeta=false;if(betaBox)betaBox.checked=false;cancelRegion?.();visionMask=null;points=[];status.textContent="Jenis foto diubah. Deteksi akan dijalankan saat proses.";drawMask();refresh();});inputs.push(subject);
      const transparentLabel=el("label",null,"precision-option"),transparentBox=el("input");transparentBox.type="checkbox";transparentLabel.append(transparentBox,el("span","Hapus latar (PNG transparan)"));transparentBox.addEventListener("change",()=>{transparent=transparentBox.checked;refresh();});inputs.push(transparentBox);
      const shadowLabel=el("label",null,"precision-option"),shadowBox=el("input");shadowBox.type="checkbox";shadowLabel.append(shadowBox,el("span","Tambahkan bayangan di bawah objek"));shadowBox.addEventListener("change",()=>{shadow=shadowBox.checked;refresh();});inputs.push(shadowBox);
      transparentBox.addEventListener("change",()=>{shadowLabel.hidden=transparent;});
      betaLabel=el("label",null,"precision-option");betaBox=el("input");betaBox.type="checkbox";betaBox.id="product-complex-beta";betaLabel.append(betaBox,el("span","Eksperimen: deteksi otomatis latar rumit (beta)"));betaBox.addEventListener("change",()=>{productBeta=betaBox.checked;visionMask=null;points=[];cancelRegion?.();drawMask();refresh();});inputs.push(betaBox);
      precisionPanel.append(explanation,transparentLabel);advanced.append(subjectLabel,subject,shadowLabel,betaLabel,el("small","Eksperimen belum lulus uji kualitas foto kompleks. Dua model bisa memilih objek yang sama-sama salah. Untuk pekerjaan harian, pilih titik atau batasi area produk, lalu periksa hasil."),correction);
      mode.addEventListener("change",()=>{precision=mode.value==="strict";productBeta=false;if(betaBox)betaBox.checked=false;cancelRegion?.();precisionPanel.hidden=!precision;shadowLabel.hidden=!precision||transparent;correction.hidden=!precision;modeInfo.textContent=precision?"Foto tidak dikirim ke Gemini dalam mode ini. Latar khusus mungkin membutuhkan AI.":"Foto dikirim ke Gemini. Wajah, kemasan, tulisan dan detail dapat berubah.";renderPresetOptions();refresh();});
      modeArea.append(modeLabel,mode,modeInfo);inputs.push(mode);
    }
    function drawMask(){
      if(!maskCanvas||!maskImage)return;const ctx=maskCanvas.getContext("2d");if(!ctx)return;
      const w=maskCanvas.width,h=maskCanvas.height;ctx.clearRect(0,0,w,h);ctx.drawImage(maskImage,0,0,w,h);
      if(visionMask){const overlay=document.createElement("canvas");overlay.width=visionMask.width;overlay.height=visionMask.height;const oc=overlay.getContext("2d"),data=oc.createImageData(overlay.width,overlay.height);for(let i=0;i<visionMask.alpha.length;i++){data.data[i*4]=180;data.data[i*4+1]=240;data.data[i*4+2]=40;data.data[i*4+3]=Math.round(visionMask.alpha[i]*.35);}oc.putImageData(data,0,0);ctx.drawImage(overlay,0,0,w,h);return;}
      if(useAlpha){return;}
      if(points.length){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));if(points.length>=3){ctx.closePath();ctx.fillStyle="rgba(200,241,53,.24)";ctx.fill();}ctx.lineWidth=2;ctx.strokeStyle="#c8f135";ctx.stroke();for(const [x,y] of points){ctx.beginPath();ctx.arc(x*w,y*h,3,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.strokeStyle="#111827";ctx.stroke();}}
    }
    function syncMask(){
      if(!precisionSupported||maskSource===slots[0])return;
      maskSource=slots[0];autoDetect=null;regionControl=null;cancelRegion=null;quickPick=null;lastDetectionCode="";productBeta=false;if(betaBox)betaBox.checked=false;correction.open=false;points=[];visionMask=null;brushMode=0;useAlpha=false;alphaAvailable=false;drawMode=false;maskImage=null;maskCanvas=null;maskControls=[];maskArea.replaceChildren();
      if(!maskSource){maskArea.append(el("small","Unggah foto untuk menandai objek."));return;}
      const source=maskSource,canvas=el("canvas",null,"mask-canvas"),img=new Image();maskCanvas=canvas;
      canvas.setAttribute("aria-label","Ketuk titik mengelilingi objek yang ingin dipertahankan");
      const count=el("small","Siap deteksi objek");count.setAttribute("role","status");count.setAttribute("aria-live","polite");
      const detect=button("Deteksi objek (AI lokal)",()=>detectAt({x:.5,y:.5}),"primary");
      let pickPoint=false,regionPicking=false,regionFirst=null,regionAdd=false,previousSelection=null,manualMode=false;cancelRegion=()=>{regionPicking=false;regionFirst=null;pickPoint=false;regionAdd=false;manualMode=false;drawMode=false;previousSelection=null;};quickPick=()=>{if(active||visionBusy)return;advanced.open=true;correction.open=true;regionPicking=false;regionFirst=null;pickPoint=true;manualMode=false;drawMode=false;points=[];setBrush(0);drawMask();count.textContent="Klik sekali di tengah objek yang ingin dipertahankan.";canvas.scrollIntoView({block:"center"});};const pick=button("Pilih titik objek",quickPick,"primary");
       const region=button("Batasi area produk",()=>{if(active||visionBusy||subjectKind!=="object")return;pickPoint=false;drawMode=false;setBrush(0);regionPicking=true;regionFirst=null;regionAdd=false;count.textContent="Ketuk satu sudut area produk, lalu sudut yang berseberangan. Beri sedikit ruang di sekitarnya.";});regionControl=region;
      const addRegion=button("Tambah produk lain",()=>{if(active||visionBusy||subjectKind!=="object"||!visionMask)return;pickPoint=false;drawMode=false;setBrush(0);regionPicking=true;regionFirst=null;regionAdd=true;count.textContent="Tandai dua sudut produk berikutnya. Produk sebelumnya tetap dipertahankan.";});addRegion.hidden=true;
      const undoRegion=button("Urungkan tambah produk",()=>{if(active||visionBusy||!previousSelection)return;visionMask=previousSelection;previousSelection=null;regionPicking=false;regionFirst=null;regionAdd=false;setBrush(0);update();status.textContent="Penambahan produk dibatalkan.";});undoRegion.hidden=true;
      const plus=button("Tambah bagian objek",()=>setBrush(1)),minus=button("Hapus sisa latar",()=>setBrush(-1));plus.hidden=minus.hidden=true;
      function setBrush(m){if(m){regionPicking=false;regionFirst=null;pickPoint=false;}brushMode=m;canvas.style.touchAction=m?"none":"manipulation";plus.setAttribute("aria-pressed",String(m===1));minus.setAttribute("aria-pressed",String(m===-1));}
      async function detectAt(point,automatic=false,targetRegion=null,appendRegion=false){
        if((active&&!automatic)||visionBusy||!maskImage||epoch!==viewEpoch)return false;
        lastDetectionCode="";manualMode=false;regionPicking=false;regionFirst=null;pickPoint=false;regionAdd=false;visionBusy=true;count.textContent="Memuat model dan mendeteksi objek…";status.textContent="Memisahkan objek dari latar…";refresh();
        try{
          const input=document.createElement("canvas");input.width=canvas.width;input.height=canvas.height;input.getContext("2d").drawImage(maskImage,0,0,input.width,input.height);
          let m;
          try{
            if(subjectKind==="person"){
              const {segmentPortrait}=await import("./core/portrait-engine.js");
              m=await segmentPortrait(input,{onStage:message=>{if(epoch===viewEpoch&&maskSource===source)status.textContent=message;}});
            }else{
              if(targetRegion){const {segmentProductRegion}=await import("./core/product-region.js");m=await segmentProductRegion(input,...targetRegion);}
              else{const {segmentProduct}=await import("./core/product-engine.js");m=await segmentProduct(input,{point:automatic?null:point,allowComplexAuto:productBeta,onStage:message=>{if(epoch===viewEpoch&&maskSource===source)status.textContent=message;}});}
            }
          }finally{input.width=input.height=1;}
          validateSelectionArea(m,subjectKind);
          if(epoch!==viewEpoch||maskSource!==source)return false;
          if(appendRegion){const {mergeProductMasks}=await import("./core/product-region.js");if(epoch!==viewEpoch||maskSource!==source)return false;const merged=mergeProductMasks(visionMask,m);previousSelection=visionMask;visionMask=merged;}else{previousSelection=null;visionMask=m;}
          useAlpha=false;points=[];drawMode=false;setBrush(0);update();status.textContent=appendRegion?"Produk ditambahkan. Periksa semua produk.":"Objek terdeteksi.";return true;
        }catch(e){
          if(epoch===viewEpoch&&maskSource===source){
            const code=String(e?.message||"");lastDetectionCode=code;
            const explanation=code.includes("VISION_TIMEOUT")?"Waktu pemuatan model habis.":code.includes("VISION_BUSY")?"Model masih memuat.":code.includes("PRODUCT_COMPLEX_BETA")?"Latar produk belum cocok untuk deteksi otomatis biasa. Pilih titik atau batasi area produk.":code.includes("OBJECT_SEED_UNCERTAIN")?"Objek utama belum dapat dipilih otomatis. Buka koreksi dan ketuk objek satu kali.":code.includes("OBJECT_POINT_NOT_SELECTED")?"Objek yang dipilih tidak terdeteksi pada titik tersebut. Ketuk bagian tengah produk atau batasi areanya.":code.includes("MASK_CLEANUP_UNCERTAIN")?"Objek utama belum dapat dipastikan. Ketuk produk yang ingin dipertahankan atau batasi areanya.":code.includes("OBJECT_REGION_SMALL")?"Area terlalu kecil. Tandai dua sudut yang lebih berjauhan.":code.includes("MASK_TOO_SMALL")?"Bagian yang ditemukan terlalu kecil.":code.includes("VISION_MASK_UNAVAILABLE")?"Alat belum mengembalikan area objek yang bisa digunakan.":code.includes("MASK_AREA_INVALID")?"Objek belum dapat dipisahkan dari latar dengan jelas.":code.includes("PORTRAIT_MASK_INVALID")?"Alat potret belum mengembalikan hasil yang lengkap.":code.includes("MASK_INVALID")?"Data pemisahan objek tidak valid.":code.includes("VISION_LIBRARY_LOAD")?"Alat pemisah objek belum bisa dimuat.":code.includes("VISION_MODEL_LOAD")?"Alat pemisah objek belum siap.":code.includes("VISION_MATTE_FAILED")?"Perapian tepi foto belum berhasil pada perangkat ini.":code.includes("VISION_INFERENCE_FAILED")?"Pemisahan objek gagal pada perangkat ini.":"Deteksi tidak tersedia pada sesi ini.";
            const message=explanation+(visionMask?" Pilihan objek sebelumnya tetap tersedia.":" Coba lagi atau buka koreksi objek.");
            count.textContent=message;status.textContent=message;console.warn("LINGGAU_VISION_FAILED",/^[A-Z][A-Z0-9_]{2,79}$/.test(code)?code:"VISION_UNEXPECTED");if(!automatic){advanced.open=true;correction.open=true;}
          }
          return false;
        }finally{visionBusy=false;if(epoch===viewEpoch)refresh();}
      }
      autoDetect=()=>detectAt({x:.5,y:.5},true);
      const alphaToggle=button("Pakai transparansi foto",()=>{if(active||!alphaAvailable)return;visionMask=null;previousSelection=null;regionPicking=false;regionFirst=null;pickPoint=false;drawMode=false;setBrush(0);useAlpha=true;points=[];update();});alphaToggle.hidden=true;
      const manualToggle=button("Tandai manual",()=>{if(active||visionBusy)return;visionMask=null;previousSelection=null;regionPicking=false;regionFirst=null;pickPoint=false;drawMode=false;manualMode=true;setBrush(0);useAlpha=false;points=[];update();count.textContent="Klik titik berurutan mengikuti tepi seluruh objek, atau pilih Gambar garis.";});
      const trace=button("Gambar garis",()=>{if(active||!manualMode)return;regionPicking=false;regionFirst=null;pickPoint=false;drawMode=!drawMode;canvas.style.touchAction=drawMode?"none":"manipulation";trace.textContent=drawMode?"Mode garis aktif":"Gambar garis";trace.setAttribute("aria-pressed",String(drawMode));});trace.setAttribute("aria-pressed","false");
      const update=()=>{++maskRevision;count.textContent=visionMask?"Objek terdeteksi · periksa dan koreksi":useAlpha?"Transparansi foto aktif":points.length?points.length+" titik · "+(validPolygon(points)?"siap diproses":"kelilingi seluruh objek"):"Siap deteksi otomatis";alphaToggle.hidden=!alphaAvailable||useAlpha;manualToggle.hidden=manualMode;trace.hidden=!manualMode||useAlpha||!!visionMask;undo.hidden=!manualMode||useAlpha||!!visionMask;reset.hidden=!manualMode||useAlpha||!!visionMask;plus.hidden=minus.hidden=!visionMask;addRegion.hidden=!visionMask||subjectKind!=="object";undoRegion.hidden=!visionMask||!previousSelection||subjectKind!=="object";drawMask();refresh();};
      img.onload=()=>{if(epoch!==viewEpoch||maskSource!==source||maskCanvas!==canvas)return;const s=Math.min(1,600/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*s));canvas.height=Math.max(1,Math.round(img.naturalHeight*s));maskImage=img;const context=canvas.getContext("2d");if(context){context.drawImage(img,0,0,canvas.width,canvas.height);try{const d=context.getImageData(0,0,canvas.width,canvas.height).data;let clear=false,opaque=false;for(let i=3;i<d.length;i+=4){if(d[i]===0)clear=true;if(d[i]===255)opaque=true;}alphaAvailable=clear&&opaque;useAlpha=alphaAvailable;}catch{alphaAvailable=false;}}update();};
      img.onerror=()=>{if(maskSource===source)count.textContent="Foto tidak dapat dibuka.";};
      img.src="data:"+source.mimeType+";base64,"+source.base64;
      function position(e){const r=canvas.getBoundingClientRect();if(!canvas.clientWidth||!canvas.clientHeight)return null;return [Math.max(0,Math.min(1,(e.clientX-r.left-canvas.clientLeft)/canvas.clientWidth)),Math.max(0,Math.min(1,(e.clientY-r.top-canvas.clientTop)/canvas.clientHeight))];}
      function addPoint(e){if(active||loading||useAlpha||!maskImage||points.length>=300)return;const p=position(e);if(!p)return;const last=points.at(-1);if(last&&Math.hypot(p[0]-last[0],p[1]-last[1])<.004)return;points.push(p);if(!drawing)update();else drawMask();}
      let drawing=false;
      canvas.addEventListener("click",e=>{if(visionBusy||active)return;if(regionPicking){if(subjectKind!=="object"){regionPicking=false;regionFirst=null;return;}const p=position(e);if(!p)return;const corner={x:p[0],y:p[1]};if(!regionFirst){regionFirst=corner;count.textContent="Ketuk sudut yang berseberangan.";return;}const first=regionFirst,append=regionAdd;regionPicking=false;regionFirst=null;regionAdd=false;void detectAt(null,false,[first,corner],append);return;}if(pickPoint){const p=position(e);if(p)void detectAt({x:p[0],y:p[1]}).then(ok=>{if(!ok&&epoch===viewEpoch&&maskSource===source){pickPoint=true;count.textContent="Objek belum ditemukan. Klik sekali lagi di tengah objek.";}});return;}if(visionMask)return;if(manualMode&&!drawMode)addPoint(e);});
      canvas.addEventListener("pointerdown",e=>{if(visionMask&&brushMode&&!active&&!visionBusy){e.preventDefault();previousSelection=null;drawing=true;canvas.setPointerCapture?.(e.pointerId);const p=position(e);if(p){brushMask(visionMask,p[0],p[1],brushMode===1);drawMask();}return;}if(!drawMode||active||useAlpha||visionBusy||pickPoint||regionPicking)return;e.preventDefault();points=[];drawing=true;canvas.setPointerCapture?.(e.pointerId);addPoint(e);});
      canvas.addEventListener("pointermove",e=>{if(drawing&&visionMask&&brushMode){const p=position(e);if(p){brushMask(visionMask,p[0],p[1],brushMode===1);drawMask();}}else if(drawing&&drawMode)addPoint(e);});
      canvas.addEventListener("pointerup",()=>{if(drawing){drawing=false;update();}});
      canvas.addEventListener("pointercancel",()=>{if(drawing){if(!visionMask)points=[];drawing=false;update();}});
      const undo=button("Urungkan titik",()=>{if(active)return;useAlpha=false;points.pop();update();}),reset=button("Ulangi tanda",()=>{if(active)return;useAlpha=false;points=[];update();});
      maskControls=[detect,pick,region,addRegion,undoRegion,plus,minus,undo,reset,trace,alphaToggle,manualToggle];const actions=el("div",null,"actions");actions.append(pick,detect,region,addRegion,undoRegion,plus,minus,alphaToggle);const manualTools=el("details",null,"manual-contour");manualTools.append(el("summary","Penandaan manual (lanjutan)"),manualToggle,trace,undo,reset);
      maskArea.append(el("small","Pilih objek dengan satu klik. Gunakan alat lanjutan hanya bila diperlukan."),canvas,count,actions,manualTools,el("small","Deteksi dapat memuat model MediaPipe dan model pencari objek dari internet. Foto diproses lokal; pustaka dapat mengirim metrik penggunaan. Tanpa kuota Gemini."));
    }
    f.slots.forEach((name,i)=>{
      const id="photo-"+i, label=el("label",name);label.htmlFor=id;
      const file=el("input");file.type="file";file.accept="image/jpeg,image/png,image/webp";file.id=id;
      const preview=el("div",null,"source-preview"), picker=el("select");picker.setAttribute("aria-label","Gunakan aset sesi untuk "+name);
      const none=el("option","Pilih hasil sesi…");none.value="";picker.append(none);
      for(const a of store.list().filter(x=>x.kind==="image")){const o=el("option",(getFeature(a.featureId)?.title||a.featureId)+" · "+a.id);o.value=a.id;picker.append(o);}
      const drop=el("div",null,"drop-zone");const browse=button("Pilih foto",()=>file.click(),"upload-button");drop.append(el("span","↑","upload-symbol"),browse,el("small","atau seret foto ke sini"));file.className="native-file";file.tabIndex=-1;
      const remove=button("Hapus foto",()=>{if(active||loading)return;++revisions[i];slots[i]=null;file.value="";picker.value="";draw();refresh();},"subtle");
      function draw(){preview.replaceChildren();drop.hidden=!!slots[i];remove.hidden=!slots[i];if(slots[i]){const a=slots[i];preview.append(image(a),el("small",(a.id?"Hasil sesi":"Foto perangkat")+" · "+a.width+" × "+a.height+" px"));if(a.resized)preview.append(el("small","Foto kerja diperkecil dari "+a.originalWidth+" × "+a.originalHeight+" px agar ringan. Foto asli tetap utuh.","quality-warn"));preview.append(remove);}if(i===0)syncMask();}
      async function acceptPhoto(next,fromStore=false){if(active||loading)return;const rev=++revisions[i];slots[i]=null;if(!fromStore)picker.value="";draw();loading++;refresh();try{const a=await prepareWorkingPhoto(fromStore?next:await readImage(next));if(!disposed&&epoch===viewEpoch&&rev===revisions[i]){slots[i]=a;status.textContent=a.resized?"Foto siap. Resolusi foto kerja disesuaikan agar ringan.":"Foto siap.";}}catch(e){if(epoch===viewEpoch&&rev===revisions[i]){file.value="";picker.value="";status.textContent=friendlyError(e);}}finally{loading--;if(!disposed&&epoch===viewEpoch){draw();refresh();}}}
      file.addEventListener("change",()=>{if(file.files?.[0])acceptPhoto(file.files[0]);});
      drop.addEventListener("dragover",e=>{e.preventDefault();if(!active&&!loading)drop.classList.add("dragging");});drop.addEventListener("dragleave",()=>drop.classList.remove("dragging"));drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("dragging");if(!active&&!loading&&e.dataTransfer?.files?.[0]){file.value="";acceptPhoto(e.dataTransfer.files[0]);}});
      picker.addEventListener("change",()=>{if(active||loading)return;const a=store.get(picker.value);file.value="";if(a){void acceptPhoto(a,true);return;}++revisions[i];slots[i]=null;draw();refresh();});
      const upload=el("div",null,"upload-zone");upload.append(label,file,drop,el("small","JPG, PNG, WebP · maks. 8 MB per foto. Foto besar disesuaikan otomatis."));if(f.id==="virtual-try-on")upload.append(el("small",i===0?"Gunakan foto tubuh dengan area pakaian terlihat jelas. Foto wajah saja hanya dapat mengedit pakaian yang terlihat; jangan gunakan untuk try-on seluruh badan.":"Gunakan foto pakaian yang jelas, idealnya tanpa model lain. Hanya pakaian dari foto ini yang ditransfer."));picker.hidden=picker.options.length<=1;upload.append(picker,preview);inputs.push(file,picker,browse,remove);form.append(upload);draw();if(initial&&initialIndex===i){picker.value=initial.id;queueMicrotask(()=>{if(!disposed&&epoch===viewEpoch)void acceptPhoto(initial,true);});}
    });
    form.append(el("h2","2. Pilih konsep","section-heading"));
    if(precisionSupported)form.append(modeArea,precisionPanel);
    if(localSharpen)form.append(el("small","Detail foto diperjelas tanpa menggambar ulang wajah atau objek."));
    if(["poster","thumbnail"].includes(f.id))form.append(el("small","AI membuat visual sesuai konsep dan palet; judul dan CTA ditulis lokal dengan panel kontras tetap. Periksa visual sebelum digunakan."));
    const presetLabel=el("label","Konsep siap pakai");presetLabel.htmlFor="studio-preset";
    const presetPicker=el("select");presetPicker.id="studio-preset";presetPicker.setAttribute("aria-label","Preset kerja");
    function renderPresetOptions(){presetPicker.replaceChildren();const manual=el("option","Pilih konsep (opsional)");manual.value="";presetPicker.append(manual);routePresets(f,precision).forEach((p,i)=>{const op=el("option",p.label);op.value=String(i);presetPicker.append(op);});presetLabel.textContent=precision?"Pilih latar cepat":"Konsep siap pakai";}
    renderPresetOptions();
    presetPicker.addEventListener("change",()=>{if(active||!presetPicker.value)return;Object.assign(values,applyRoutePreset(f,values,Number(presetPicker.value),precision));for(const [id,items] of radios)for(const radio of items)radio.checked=values[id]===radio.value;refresh();});
    const presetGroup=el("div");presetGroup.append(presetLabel,presetPicker);form.append(presetGroup,mainArea);inputs.push(presetPicker);fieldGroups.set("presets",presetGroup);
    for(const field of f.fields){
      const destination=precisionSupported&&["background","customBackground","sceneBrief"].includes(field.id)?mainArea:!f.slots.length&&(field.required||(["poster","thumbnail"].includes(f.id)&&field.id==="cta"))?requiredArea:primaryIds.has(field.id)?mainArea:advanced;
      const id="param-"+field.id, label=el("label",field.label+(field.required?" *":""));label.htmlFor=id;
      values[field.id]=field.default||"";
      if(field.options){
        const fieldset=el("fieldset",null,"param-group");const legend=el("legend",field.label);fieldset.append(legend);
        const choices=el("div",null,field.id==="ratio"?"choice-grid ratio-grid":"choice-grid");
        field.options.forEach((val,i)=>{
          const choice=el("label",null,"choice");const input=el("input");input.type="radio";input.name=id;input.value=val;input.id=id+"-"+i;input.checked=val===values[field.id];
          const caption=el("span",val==="auto"?"Otomatis":val,"choice-caption");
          if(field.id==="ratio"&&val!=="auto"){const shape=el("span",null,"ratio-shape");const [w,h]=val.split(":").map(Number);shape.style.width=String(22*w/Math.max(w,h))+"px";shape.style.height=String(22*h/Math.max(w,h))+"px";caption.prepend(shape);}
          if(!radios.has(field.id))radios.set(field.id,[]);radios.get(field.id).push(input);
          input.addEventListener("change",()=>{if(input.checked){values[field.id]=input.value;refresh();presetPicker.value="";}});
          choice.append(input,caption);choices.append(choice);inputs.push(input);
        });fieldset.append(choices);fieldGroups.set(field.id,fieldset);destination.append(fieldset);
      }else{
        const input=el("textarea");input.id=id;input.rows=field.required?4:2;input.maxLength=field.max||1200;input.value=values[field.id];input.required=!!field.required;
        input.addEventListener("input",()=>{values[field.id]=input.value;if(field.id==="customBackground")presetPicker.value="";refresh();});inputs.push(input);const group=el("div");group.append(label,input);fieldGroups.set(field.id,group);destination.append(group);
      }
    }
    const info=el("details",null,"tool-info");info.append(el("summary","Privasi & informasi"),el("p",localSharpen?"Foto diproses di browser, tanpa dikirim ke Gemini.":precisionSupported?"Mode presisi memproses foto asli di browser; hanya deskripsi latar yang dikirim ke Gemini jika diperlukan. Mode generatif mengirim foto ke Gemini dan dapat mengubah wajah.":"Input dikirim ke Gemini saat diproses. Preservasi visual adalah upaya model, bukan penguncian piksel."));form.append(advanced,el("h2","3. Buat hasil","section-heading"),info,status,blocker);
    const actions=el("div",null,"actions");actions.append(run,retry);form.append(actions);output.append(el("h2","Hasil kerja"),el("p","Hasil akan muncul di sini setelah pemrosesan selesai.","empty result-placeholder"));layout.append(form,output);view.append(layout);refresh();
    function showDetectionHelp(){
      output.replaceChildren(el("h2","Foto ini perlu bantuan"),el("p","Latar foto cukup ramai. Kami belum dapat memisahkan objek dengan aman. Foto asli tidak berubah."));
      const actions=el("div",null,"simple-recovery");
      if(quickPick)actions.append(button("Pilih objek dengan satu klik",()=>{if(active||!precision||epoch!==viewEpoch)return;showPane("input");quickPick();},"primary"),el("small","Klik sekali di tengah produk atau makanan. Tidak perlu menggambar garis."));
      if(subjectKind==="object"&&regionControl)actions.append(button("Batasi area produk",()=>{if(active||visionBusy||!precision||epoch!==viewEpoch)return;showPane("input");advanced.open=true;correction.open=true;regionControl.click();maskCanvas?.scrollIntoView({block:"center"});}),el("small","Ketuk dua sudut yang mengelilingi produk jika ada beberapa benda."));
      if(subjectKind==="object"&&!productBeta&&lastDetectionCode.includes("PRODUCT_COMPLEX_BETA")){
        actions.append(button("Lihat pengaturan eksperimen",()=>{if(active||visionBusy||!precision||epoch!==viewEpoch)return;showPane("input");advanced.open=true;betaLabel?.scrollIntoView({block:"center"});}),el("small","Beta tidak diaktifkan otomatis. Belum lulus uji kualitas foto kompleks."));
      }
      actions.append(button("Gunakan foto lain",()=>{if(active||epoch!==viewEpoch)return;showPane("input");const upload=form.querySelector(".upload-zone");upload?.scrollIntoView({block:"center"});const file=form.querySelector('input[type="file"]');file?.click();}));
      if(modeControl)actions.append(button("Buat ulang dengan AI",()=>{if(active||epoch!==viewEpoch)return;modeControl.value="ai";modeControl.dispatchEvent(new Event("change"));showPane("input");output.replaceChildren(el("h2","Mode AI dipilih"),el("p","Foto akan dikirim ke Gemini hanya setelah Anda menekan Proses foto. Detail dapat berubah."));run.scrollIntoView({block:"center"});}),el("small","Alternatif kreatif: AI dapat mengubah bentuk, tulisan, dan detail. Bukan preservasi piksel."));
      output.append(actions);showPane("output");if(compact.matches)tabs.scrollIntoView({block:"start"});
    }
    async function process(){
      if(active||loading||visionBusy||run.disabled||slots.some(x=>!x))return;
      let phase="Persiapan";const startedAt=performance.now();closeConfirmation();active=true;retry.hidden=true;result=null;resultContext=null;if(pendingReview?.state()==="pending")pendingReview.reject();pendingReview=null;output.replaceChildren(el("p","Memproses…","empty"));status.textContent=localSharpen||precision?"Memproses foto…":"Mengirim satu permintaan AI…";refresh();
      try{
        let res;
        const route=processingRoute(f,precision,{...values,transparent});
        if(route.kind==="local-sharpen")res=await sharpenLocal(slots[0],values);
        else if(route.kind==="preserve"){validateDimensions(slots[0].width,slots[0].height);const plan=route.plan;phase="Pemisahan objek";let valid=false;try{valid=visionMask?!!validateMask(visionMask):useAlpha?alphaAvailable:validPolygon(points);}catch{}if(!valid){if(!autoDetect||!await autoDetect()){showDetectionHelp();retry.hidden=true;return;}}phase="Menyiapkan foto";status.textContent="Menyiapkan latar dan mempertahankan objek…";const prepared=await prepareCutout(slots[0],points,useAlpha,visionMask);phase="Membuat latar";const generated=route.needsAI?await client.backdrop(plan.prompt):null;phase="Menyimpan foto";res=await composeCutout(prepared,plan,generated,shadow&&!transparent);console.info("LINGGAU_COMPOSITE_OK",res.width,res.height,res.protectedPixels);}
        else if(route.kind==="text-overlay"){phase="Membuat visual dan menyusun teks";const {renderTextOverlay}=await import("./core/text-overlay.js");res=await renderTextOverlay(f,{...values},client,{signal});}
        else {phase="Membuat hasil";res=await client.execute(f,{...values},slots);}
        if(disposed||signal?.aborted||epoch!==viewEpoch)return;
        phase="Memeriksa hasil";let verified=res;if(res.kind==="image"){const dimensions=await decodeImage(res);verified={...res,width:dimensions.width,height:dimensions.height};}
        if(disposed||signal?.aborted||epoch!==viewEpoch)return;
        verified={...verified,quality:assessOutput(f,precision?{...values,ratio:"auto"}:values,verified,slots)};
        const jobSources=[...slots], parents=jobSources.filter(x=>x.id).map(x=>x.id);
        resultContext=captureResultContext(values,jobSources,contextMode());
        const adjust=()=>{if(active)return;showPane("input");const target=[...form.querySelectorAll("input:not([type=file]),select,textarea")].find(x=>x.offsetParent!==null&&!x.disabled);if(target){target.scrollIntoView({block:"nearest"});target.focus({preventScroll:true});}status.textContent="Sesuaikan pengaturan sebelum memproses ulang.";};
        const finish=accepted=>{
          result=store.add(accepted,f.id,parents);resultCard(result,output);
          if(jobSources.length){const compare=el("details",null,"quality-panel");compare.append(el("summary","Bandingkan foto sumber"));jobSources.forEach((source,i)=>{compare.append(el("small",f.slots[i]),image(source));});output.append(compare);}
          output.append(button("Sesuaikan & buat ulang",adjust));
          status.textContent=(verified.quality.checks.some(c=>c.state==="warn")?"Perlu diperiksa":"Selesai")+elapsedLabel(Number.isFinite(res.elapsedMs)?res.elapsedMs:performance.now()-startedAt);
          ready.textContent=accepted.processing==="text-overlay"?"Desain selesai":accepted.processing?"Pemrosesan foto selesai":"Mesin AI · permintaan terakhir berhasil";renderNavigation();
        };
        showPane("output");if(compact.matches)tabs.scrollIntoView({block:"start"});
        if(needsReferenceReview(f)){
          const review=createReferenceReview(f,verified,jobSources);pendingReview=review;
          output.replaceChildren(el("h2","Periksa hasil"),el("p","Pastikan subjek, wajah (jika ada), dan detail asli tetap sesuai. Hasil belum disimpan."));
          const comparison=el("div",null,"reference-compare");
          const original=el("figure");original.append(el("figcaption",jobSources[0].resized?"Foto kerja (diperkecil)":"Foto asli"),image(jobSources[0]));
          const candidate=el("figure");candidate.append(el("figcaption",verified.processing?"Hasil edit":"Hasil AI"),image(verified));comparison.append(original,candidate);output.append(comparison);
          if(verified.processing==="precision")output.append(el("small","Periksa apakah seluruh objek asli tetap terlihat, termasuk wajah, rambut dan pakaian. Jika bagian hilang, pilih Tidak sesuai."));
          if(jobSources.some(s=>s.resized))output.append(el("small","Pemeriksaan piksel berlaku pada resolusi foto kerja, bukan resolusi asli perangkat."));
          if(jobSources.length>1){const reference=el("details",null,"quality-panel");reference.append(el("summary","Referensi tambahan"));jobSources.slice(1).forEach((s,i)=>reference.append(el("small",f.slots[i+1]),image(s)));output.append(reference);}
          const criteria=el("section",null,"quality-panel");criteria.append(el("strong","Periksa sesuai tujuan alat"));
          for(const criterion of verified.quality.review)criteria.append(el("p","• "+criterion));
          criteria.append(el("small","Pemeriksaan ini dilakukan oleh Anda, bukan verifikasi otomatis AI."));
          output.append(criteria);
          const warnings=verified.quality.checks.filter(c=>c.state==="warn");
          for(const warning of warnings)output.append(el("small",warning.label,"quality-warn"));
          const actions=el("div",null,"actions");
          actions.append(button("Sesuai, gunakan",()=>{if(active||epoch!==viewEpoch||review.state()!=="pending")return;if(!sameResultContext(resultContext,values,slots,contextMode())){invalidateChangedResult();return;}try{finish(review.accept());pendingReview=null;}catch(e){output.replaceChildren(el("p",friendlyError(e)));}},"primary"),
          button("Tidak sesuai",()=>{if(active||epoch!==viewEpoch||review.state()!=="pending")return;review.reject();pendingReview=null;resultContext=null;result=null;output.replaceChildren(el("h2","Hasil ditolak"),el("p","Foto sumber tetap utuh. Hasil tidak disimpan atau dipakai ulang."),button(precision?"Perbaiki objek":"Kembali ke pengaturan",()=>{adjust();if(precision)correction.scrollIntoView({block:"nearest"});}));status.textContent="Hasil ditolak oleh pengguna.";if(precision){advanced.open=true;correction.open=true;drawMask();}ready.textContent="Hasil tidak disetujui";}));
          output.append(actions);status.textContent="Menunggu pemeriksaan hasil.";ready.textContent="Periksa hasil";
        }else finish(verified);
      }catch(e){const message=friendlyError(e);const code=String(e?.message||"");console.warn("LINGGAU_PROCESS_FAILED",phase,/^[A-Z][A-Z0-9_]{2,79}$/.test(code)?code:"UNEXPECTED_ERROR");output.replaceChildren(el("p",phase+": "+message,"empty"));status.textContent=phase+": "+message;ready.textContent="Proses belum berhasil";retry.hidden=false;showPane("input");}
      finally{active=false;refresh();}
    }
  }
  chatHome();renderNavigation();
  return {unmount(){if(disposed)return;disposed=true;++viewEpoch;store.clear();conversation.clear();slots=[];result=null;current=null;root.replaceChildren();}};
}

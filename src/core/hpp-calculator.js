// Deterministic batch costing. No provider, storage, or network.
export const HPP_TOOL=Object.freeze({id:"hpp-calculator",title:"Kalkulator HPP, Margin & BEP Usaha",category:"Copywriting, Strategi & Bisnis",description:"Hitung biaya resep per batch, susut, harga pokok per porsi dan target impas usaha."});
export function matchesHpp(query="",category="all"){
 return (category==="all"||category===HPP_TOOL.category)&&[HPP_TOOL.title,HPP_TOOL.description,"modal makanan kuliner keuntungan kalkulator"].join(" ").toLocaleLowerCase("id").includes(query.trim().toLocaleLowerCase("id"));
}
function integer(value,min,max){
 if(typeof value==="string"){if(!/^\d{1,12}$/.test(value.trim()))throw Error("HPP_INVALID_INPUT");value=Number(value.trim());}
 if(!Number.isSafeInteger(value)||value<min||value>max)throw Error("HPP_INVALID_INPUT");
 return value;
}
export function calculateHpp({ingredients,production,planned,yieldQty,packaging,price,fixed,target,days}){
 ingredients=integer(ingredients,0,1e9);production=integer(production,0,1e9);planned=integer(planned,1,100000);yieldQty=integer(yieldQty,1,planned);packaging=integer(packaging,0,1e9);price=integer(price,1,1e9);fixed=integer(fixed,0,1e9);target=integer(target,0,1000000);days=integer(days,1,31);
 const batch=ingredients+production,loss=planned-yieldQty,lossPct=loss/planned*100;
 const variableNumerator=batch+packaging*yieldQty;
 const marginNumerator=price*yieldQty-variableNumerator;
 const hpp=variableNumerator/yieldQty,margin=marginNumerator/yieldQty;
 const bep=marginNumerator>0?Number((BigInt(fixed)*BigInt(yieldQty)+BigInt(marginNumerator)-1n)/BigInt(marginNumerator)):null;
 const bepRevenue=bep===null?null:bep*price;
 if(bepRevenue!==null&&!Number.isSafeInteger(bepRevenue))throw Error("HPP_RESULT_RANGE");
 const bepDaily=bep===null?null:Math.ceil(bep/days),targetDaily=Math.ceil(target/days);
 return Object.freeze({batch,loss,lossPct,hpp,margin,marginPct:margin/price*100,bep,bepRevenue,targetRevenue:target*price,targetProfit:target*margin-fixed,days,bepDaily,bepDailyRevenue:bepDaily===null?null:bepDaily*price,targetDaily,targetDailyRevenue:targetDaily*price});
}
const money=v=>v===null?"—":new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:2}).format(v);
const decimal=v=>new Intl.NumberFormat("id-ID",{maximumFractionDigits:2}).format(v);
export function hppReport(r){
 return [["Biaya produksi per batch",money(r.batch)],["Susut hasil",decimal(r.loss)+" porsi ("+decimal(r.lossPct)+"%)"],["HPP variabel per porsi",money(r.hpp)],["Margin kontribusi per porsi",money(r.margin)],["Margin kontribusi",decimal(r.marginPct)+"%"],["Porsi minimum impas per bulan",r.bep===null?"Tidak tercapai dengan margin ini":decimal(r.bep)],["Omzet impas per bulan",money(r.bepRevenue)],["Omzet target bulanan",money(r.targetRevenue)],["Estimasi laba bulanan",money(r.targetProfit)],["Hari operasional per bulan",decimal(r.days)],["Porsi minimum impas per hari buka",r.bepDaily===null?"Tidak tercapai dengan margin ini":decimal(r.bepDaily)],["Omzet impas per hari buka",money(r.bepDailyRevenue)],["Target porsi per hari buka",decimal(r.targetDaily)],["Target omzet per hari buka",money(r.targetDailyRevenue)]];
}

// Preferences only: store known tool IDs, never prompts, photos or user data.
export const FAVORITES_KEY="linggau-studio:favorites:v1";
export function createFavorites(ids,storage){
 const allowed=new Set(ids),selected=new Set();
 let durable=false;
 try{
  const raw=storage?.getItem(FAVORITES_KEY);
  if(typeof raw==="string"&&raw.length<=8192){const saved=JSON.parse(raw);if(Array.isArray(saved))for(const id of saved)if(allowed.has(id))selected.add(id);}
  durable=!!storage;
 }catch{}
 return Object.freeze({
  has:id=>selected.has(id),list:()=>[...selected],get durable(){return durable;},
  toggle(id){
   if(!allowed.has(id))throw Error("FAVORITE_TOOL_INVALID");
   if(selected.has(id))selected.delete(id);else selected.add(id);
   try{if(storage){storage.setItem(FAVORITES_KEY,JSON.stringify([...selected]));durable=true;}}catch{durable=false;}
   return selected.has(id);
  }
 });
}
export const searchTokens=query=>String(query??"").normalize("NFKC").trim().toLocaleLowerCase("id").split(/\s+/).filter(Boolean).slice(0,12);

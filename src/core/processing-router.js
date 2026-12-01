import {supportsPrecision,backdropPlan} from "./local-image.js";
import {supportsTextOverlay,overlayPlan} from "./text-overlay.js";
import {compileFeaturePrompt,assertPromptBudget} from "./ai-client.js";
export function processingRoute(feature,keepOriginal,values={}){
 if(supportsTextOverlay(feature.id))return {kind:"text-overlay",needsAI:true};
 if(feature.id==="sharpen")return {kind:"local-sharpen",needsAI:false};
 if(supportsPrecision(feature.id)&&keepOriginal){
  const plan=backdropPlan(values);
  return {kind:"preserve",needsAI:!plan.color&&!plan.transparent,plan};
 }
 return {kind:"generate",needsAI:true};
}
// Same actual prompt path used at execution; never truncate user input.
export function preflightPrompt(feature,keepOriginal,values={},sources=[]){
 const route=processingRoute(feature,keepOriginal,values);
 if(!route.needsAI)return {kind:route.kind,length:0};
 const prompt=route.kind==="preserve"?assertPromptBudget(route.plan.prompt):route.kind==="text-overlay"?assertPromptBudget(overlayPlan(feature,values).prompt):compileFeaturePrompt(feature,values,sources);
 return {kind:route.kind,length:prompt.length};
}
// Main controls remain concise; all other supported parameters remain editable.
export function primaryFieldIds(feature){
 const result=new Set(feature.fields.filter(p=>p.required).map(p=>p.id));
 if(feature.fields.some(p=>p.id==="ratio"))result.add("ratio");
 const main=feature.fields.find(p=>p.options&&p.id!=="ratio");
 if(main)result.add(main.id);
 return result;
}

// Shared actual local product pipeline. User point overrides automatic selection.
import {segmentObject} from "./vision.js";
import {findObjectSeed,refineMask} from "./mask-refinement.js";
import {validateMask,expandMask} from "./vision-mask.js";
import {segmentSalient} from "./product-saliency.js";
import {interiorSeed} from "./product-seed.js";
import {refineProductEdges} from "./product-edge.js";
import {flatCatalogMask} from "./product-flat-catalog.js";
function align(mask,w,h){
 validateMask(mask);
 if(mask.width===w&&mask.height===h)return mask;
 const rgba=expandMask(mask,w,h),alpha=new Uint8ClampedArray(w*h);
 for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
 return validateMask({...mask,width:w,height:h,alpha});
}
// Contrast is only a candidate if independently supported by the semantic mask.
// Do not choose based on annotated benchmark truth or retry inference after failure.
export function chooseProductSeed(prior,contrast){
 const semantic=interiorSeed(prior),{width:w,height:h,alpha}=prior;
 if(!contrast||![contrast.x,contrast.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return {point:semantic,method:"semantic"};
 const x=Math.min(w-1,Math.floor(contrast.x*w)),y=Math.min(h-1,Math.floor(contrast.y*h));
 if(x<1||y<1||x>=w-1||y>=h-1)return {point:semantic,method:"semantic"};
 for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++)if(alpha[yy*w+xx]<240)return {point:semantic,method:"semantic"};
 return {point:contrast,method:"contrast-confirmed"};
}
// Agreement is a similarity measure, not a calibrated probability of correctness.
export function selectAgreedMatte(prior,interactive){
 validateMask(prior);validateMask(interactive);
 if(prior.width!==interactive.width||prior.height!==interactive.height)throw Error("MASK_INVALID");
 let a=0,b=0,both=0;for(let i=0;i<prior.alpha.length;i++){const x=prior.alpha[i]>=128,y=interactive.alpha[i]>=128;if(x)a++;if(y)b++;if(x&&y)both++;}
 const agreement=both/(a+b-both);
 // The existing independent agreement guard must already have passed.
 // Only choose the original semantic matte if strongly corroborated.
 return agreement>=.90?{mask:prior,method:"semantic-agreed",agreement}:{mask:interactive,method:"interactive-refined",agreement};
}
export async function segmentProduct(canvas,{point=null,segment=segmentObject,saliency=segmentSalient,onStage=()=>{},allowComplexAuto=true}={}){
 const w=canvas?.width,h=canvas?.height;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>360000)throw Error("MASK_INVALID");
 const rgb=canvas.getContext("2d").getImageData(0,0,w,h).data;
 const flat=flatCatalogMask(rgb,w,h,point,{allowSingle:true});if(flat){onStage(point?"Memilih produk yang ditandai…":"Memisahkan produk dari latar polos…");return flat;}
 if(!point&&!allowComplexAuto)throw Error("PRODUCT_COMPLEX_BETA");
 // Non-flat automatic beta must have a semantic foreground proposal.
 // A color contrast seed can point to props instead of the desired product.
 let seed=point,prior=null,seedMethod="explicit";
 if(!seed){
  onStage("Mencari objek utama…");
  prior=align(await saliency(canvas),w,h);const choice=chooseProductSeed(prior,findObjectSeed(rgb,w,h));seed=choice.point;seedMethod=choice.method;
 }
 if(!seed||![seed.x,seed.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error("MASK_INVALID");
 const index=Math.min(h-1,Math.floor(seed.y*h))*w+Math.min(w-1,Math.floor(seed.x*w));
 onStage("Memisahkan objek dari latar…");
 const m=align(await segment(canvas,seed),w,h);
 const refined=refineProductEdges(refineMask(m,rgb),rgb);
 // Do not accept a model response that excludes the point the user chose.
 if(m.alpha[index]<128||refined.alpha[index]<128)throw Error(point?"OBJECT_POINT_NOT_SELECTED":"MASK_CLEANUP_UNCERTAIN");
 if(prior){
  // Validate agreement both before and after cleanup, without claiming
  // that two models agreeing is proof of the user's intended object.
  for(const candidate of [m,refined]){
   let a=0,b=0,both=0;
   for(let i=0;i<candidate.alpha.length;i++){const x=prior.alpha[i]>=128,y=candidate.alpha[i]>=128;if(x)a++;if(y)b++;if(x&&y)both++;}
   if(!a||!b||both/(a+b-both)<.65||both/a<.72||both/b<.72)throw Error("MASK_CLEANUP_UNCERTAIN");
  }
 }
 if(prior){const chosen=selectAgreedMatte(prior,refined);return {...chosen.mask,engine:chosen.method==="semantic-agreed"?"product-saliency-agreed":"product-saliency-seeded",seedMethod,matteMethod:chosen.method,agreement:chosen.agreement};}
 return {...refined,engine:"product-interactive",seedMethod,matteMethod:"explicit-point"};
}

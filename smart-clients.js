(function(global){
"use strict";
const KEY="ironClanClientsV1",LEGACY="ironClanSmartPlanV1";
const clone=v=>JSON.parse(JSON.stringify(v));
function read(storage){
 const raw=storage.getItem(KEY);
 if(raw===null)return null;
 const data=JSON.parse(raw);
 if(!data||data.version!==1||!Array.isArray(data.clients)||data.clients.some(c=>!c.id||!c.plan||!Array.isArray(c.history)))throw Error("No se pudo leer el directorio. Los datos originales no se han modificado.");
 return data;
}
function write(storage,data){storage.setItem(KEY,JSON.stringify(data));return clone(data);}
function newId(){return global.crypto?.randomUUID?.()||"client-"+Date.now()+"-"+Math.random().toString(36).slice(2);}
function init(storage,valid,now=new Date().toISOString()){
 let data=read(storage);if(data)return data;
 data={version:1,clients:[]};
 const raw=storage.getItem(LEGACY);
 if(raw){
   // Keep the previous key intact as a fallback; migration only takes place once.
   let legacy;try{legacy=JSON.parse(raw);}catch(e){throw Error("La ficha anterior no se pudo leer. Se conserva sin cambios.");}
   if(!valid(legacy))throw Error("La ficha anterior requiere revisión. Se conserva sin cambios.");
   data.clients.push({id:newId(),plan:clone(legacy),createdAt:legacy.created||now,updatedAt:now,history:[]});
 }
 return write(storage,data);
}
function save(storage,id,plan,now=new Date().toISOString()){
 const data=read(storage);if(!data)throw Error("Directorio no inicializado.");
 if(id!==null&&id!==undefined){
   const record=data.clients.find(c=>c.id===id);if(!record)throw Error("Ese cliente ya no está guardado. Crea una nueva ficha.");
   if(JSON.stringify(record.plan)!==JSON.stringify(plan)){
     record.history.unshift({id:newId(),savedAt:record.updatedAt,plan:clone(record.plan)});
     record.plan=clone(plan);record.updatedAt=now;
   }
   write(storage,data);return clone(record);
 }
 const record={id:newId(),createdAt:now,updatedAt:now,plan:clone(plan),history:[]};data.clients.push(record);write(storage,data);return clone(record);
}
function remove(storage,id){
 const data=read(storage);if(!data)throw Error("Directorio no inicializado.");
 const next=data.clients.filter(c=>c.id!==id);if(next.length===data.clients.length)throw Error("No se encontró el cliente.");
 data.clients=next;return write(storage,data);
}
function dates(plan){
 const addDays=(date,n)=>{const value=new Date(date);if(!Number.isFinite(value.getTime()))return null;value.setDate(value.getDate()+n);return value.toISOString();};
 const start=plan.created||null,review=plan.nutritionReviewed||start;
 return {trainingStart:start,trainingEnd:start?addDays(start,plan.profile.weeks*7):null,nutritionStart:review,nutritionReview:review?addDays(review,30):null};
}
global.IronClanClients={KEY,LEGACY,read,init,save,remove,dates,clone};
})(typeof window==="undefined"?globalThis:window);

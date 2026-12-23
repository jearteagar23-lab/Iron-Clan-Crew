(function(global){
"use strict";
const CATALOG=global.IronClanCatalog||[];
const byId=Object.fromEntries(CATALOG.map(e=>[e.id,e]));
const DAYS=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const GOALS={ganar:"Ganar masa muscular",recomposicion:"Perder grasa y ganar músculo",perder:"Perder grasa",mantener:"Mantenimiento",rendimiento:"Rendimiento"};
const LEVELS={inicial:"Principiante",medio:"Intermedio",avanzado:"Avanzado"};
const T={
 fullA:["PI-03","PE-03","ES-04","PI-06","HT-03","AB-03"],
 fullB:["PI-02","ES-06","PE-04","PI-24","BI-03","AB-05"],
 fullC:["PI-07","PE-03","ES-01","PI-06","TR-07","AB-06"],
 upperA:["PE-03","ES-04","PE-04","ES-06","HT-03","TR-07"],
 upperB:["ES-01","PE-04","ES-08","HT-05","BI-03","TR-02"],
 lowerA:["PI-02","PI-03","PI-05","PI-06","PI-26","AB-03"],
 lowerB:["PI-07","PI-24","PI-06","PI-23","PI-25","AB-05"],
 push:["PE-03","PE-04","PE-07","HT-03","HT-05","TR-07"],
 pull:["ES-06","ES-04","ES-01","HT-01","BI-01","BI-08"],
 arms:["HT-05","HT-03","HT-01","BI-03","TR-07","AB-05"],
 legs:["PI-02","PI-03","PI-06","PI-24","PI-26","AB-03"],
 cardio:["CA-01","CA-02","CA-03","CA-05","AB-03"]
};
const SPLITS={1:["fullA"],2:["fullA","fullB"],3:["fullA","fullB","fullC"],4:["lowerA","upperA","lowerB","upperB"],5:["lowerA","push","pull","lowerB","arms"],6:["push","pull","lowerA","upperA","upperB","lowerB"]};
const NAMES={fullA:"Cuerpo completo A",fullB:"Cuerpo completo B",fullC:"Cuerpo completo C",upperA:"Tren superior A",upperB:"Tren superior B",lowerA:"Piernas · énfasis cuádriceps",lowerB:"Piernas · énfasis glúteos y femorales",push:"Pecho, hombros y tríceps",pull:"Espalda y bíceps",arms:"Hombros, brazos y core",legs:"Piernas",cardio:"Cardio libre y core"};
function validate(p){
 if(!p.name.trim()||!(p.age>=18&&p.age<=90)||!(p.weight>=35&&p.weight<=250)||!(p.height>=130&&p.height<=220))return "Revisa nombre, edad adulta, peso y estatura.";
 if(!p.days.length||p.days.length>6)return "Selecciona entre 1 y 6 días, reservando al menos uno de descanso.";
 if(!/^\d{2}:\d{2}$/.test(p.time)||!(p.minutes>=30&&p.minutes<=120)||timeMin(p.time)+p.minutes>=1410)return "Selecciona un horario válido; la sesión debe terminar antes de las 23:30.";
 if(p.risk!=="no")return "No se genera automáticamente un plan para lesiones, embarazo, alergias o condiciones clínicas no evaluadas. Coordina la revisión profesional.";
 return "";
}
function makePlan(p){
 let error=validate(p);if(error)throw Error(error);
 let split=[...SPLITS[p.days.length]];
 if(p.days.length>=4&&p.goal==="rendimiento")split[split.length-1]="cardio";
 let schedule=DAYS.map((name,i)=>({day:i,name,title:"Descanso",exercises:[]}));
 p.days.forEach((day,idx)=>{
   let key=split[idx], ids=T[key];
   let limit=p.minutes<=40?4:p.minutes<=60?5:6;
   if(p.level==="inicial")limit=Math.min(limit,5);
   let exercises=ids.slice(0,limit).map((id,j)=>{
     const timed=byId[id].grupo_cartilla==="Cardio libre"||["AB-05","AB-06"].includes(id);
     const cardio=byId[id].grupo_cartilla==="Cardio libre";
     let sets=cardio?1:(p.level==="inicial"?2:(p.level==="avanzado"&&p.minutes>=75&&j<2?4:3));
     return {id,variant:byId[id].variantes[0]||"",sets,reps:cardio?"5 min":timed?"20-30 s":p.level==="inicial"?"10-12":j<2?"8-12":"10-15",rir:timed?"-":p.level==="inicial"?"3-4":"2-3",rest:cardio?"60 s":j<2?"120 s":"60-90 s"};
   });
   schedule[day]={day,name:DAYS[day],title:NAMES[key],exercises};
 });
 return {profile:p,schedule,created:new Date().toISOString(),version:1};
}
function timeMin(s){let [h,m]=s.split(":").map(Number);return h*60+m;}
function timeText(m){m=Math.max(0,Math.min(1439,Math.round(m)));return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function loadClass(day,p){
 if(!day.exercises.length)return "Recuperación";
 let total=day.exercises.reduce((s,e)=>s+Number(e.sets),0), leg=day.exercises.filter(e=>byId[e.id]?.grupo_cartilla==="Pierna").reduce((s,e)=>s+Number(e.sets),0);
 if(p.minutes>=75||total>=18||leg>=10)return "Alta";
 if(p.minutes<=40&&total<=10)return "Ligera";
 return "Moderada";
}
function mealTimes(day,p){
 let regular=[{at:450,label:"Desayuno",kind:"regular"},{at:750,label:"Almuerzo",kind:"regular"},{at:1170,label:"Cena",kind:"regular"}];
 if(!day.exercises.length)return [...regular.slice(0,2),{at:960,label:"Merienda opcional",kind:"snack"},regular[2]];
 let start=timeMin(p.time),end=start+p.minutes,pre=Math.max(0,start-(start<420?40:90)),post=Math.min(1439,end+30);
 let meals=regular.filter(m=>m.at<start-25||m.at>end+20);
 function place(at,label,kind){
  let nearby=meals.find(m=>Math.abs(m.at-at)<=80&&m.kind==="regular"&&(kind==="pre"?m.at<start-25:m.at>end));
  if(nearby){nearby.label+=" / "+label;nearby.kind=kind;return;}
  meals.push({at,label,kind});
 }
 place(pre,"Preentrenamiento","pre");place(post,"Postentrenamiento","post");
 // Add an afternoon or morning snack if a schedule has fewer than four eating opportunities.
 if(meals.length<4){let sorted=[...meals].sort((a,b)=>a.at-b.at), gaps=sorted.slice(1).map((m,i)=>({gap:m.at-sorted[i].at,mid:Math.round((m.at+sorted[i].at)/2)})).sort((a,b)=>b.gap-a.gap);
  let gap=gaps.find(g=>g.gap>=180&&(g.mid<start-45||g.mid>end+45));
  if(gap)meals.push({at:gap.mid,label:"Colación opcional",kind:"snack"});
 }
 return meals.sort((a,b)=>a.at-b.at);
}
function norm(s){return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");}
function foodAllowed(text,exclude){return !exclude.some(x=>norm(text).includes(x));}
const FOODS={
 breakfast:[
 ["Huevos y yogur griego natural", "pan integral", "papaya", "palta"],
 ["Queso fresco y huevos", "quinua cocida", "mandarina", "palta"],
 ["Pavita cocida", "camote cocido", "fruta de temporada", "frutos secos"],
 ["Pollo cocido desmenuzado","pan integral","manzana","palta"]
 ],
 pre:[
 ["Yogur griego natural","pan integral","plátano",""],
 ["Pavita cocida","papa sancochada","mandarina",""],
 ["Pollo cocido","arroz cocido","fruta de temporada",""],
 ["Pescado cocido","camote cocido","manzana",""]
 ],
 post:[
 ["Pollo cocido","arroz cocido","verduras","palta"],
 ["Pescado cocido","papa sancochada","verduras cocidas","aceite de oliva"],
 ["Carne magra cocida","quinua cocida","ensalada","aceite de oliva"],
 ["Pavita cocida","camote cocido","fruta de temporada","palta"]
 ],
 regular:[
 ["Pollo cocido","arroz cocido","ensalada","palta"],
 ["Pescado cocido","papa sancochada","verduras","aceite de oliva"],
 ["Carne magra cocida","quinua cocida","verduras","palta"],
 ["Pavita cocida","camote cocido","ensalada","aceite de oliva"]
 ],
 snack:[
 ["Yogur griego natural","pan integral","fruta de temporada","frutos secos"],
 ["Pavita cocida","pan integral","mandarina","palta"],
 ["Queso fresco y huevos","papa sancochada","manzana",""],
 ["Pollo cocido","camote cocido","fruta de temporada",""]
 ]
};
function round5(x){return Math.max(5,Math.round(x/5)*5);}
function portionOptions(meal,day,p){
 const type=meal.kind==="regular"&&meal.label==="Desayuno"?"breakfast":meal.kind;
 const choices=FOODS[type]||FOODS.regular, high=loadClass(day,p)==="Alta";
 // Portions illustrate balanced food groups, not an energy restriction or calibrated prescription.
 const target=Math.max(20,Math.min(35,p.weight*.32));
 const baseCarb=(high&&["pre","post"].includes(meal.kind)?210:175)+(p.goal==="ganar"?25:0);
 const exclude=p.food.split(/[,;]+/).map(x=>norm(x.trim())).filter(Boolean);
 return choices.map(([protein,carb,produce,fat])=>{
   let pr=protein.includes("Huevos")||protein.includes("huevos")?"2 huevos + 120 g de "+(protein.includes("yogur")?"yogur griego natural":"queso fresco"):protein.includes("Yogur")?round5(target/10*100)+" g de "+protein:round5(target/27*100)+" g de "+protein;
   let ca=carb.includes("pan")?round5(baseCarb*.38):carb.includes("quinua")?round5(baseCarb*1.2):baseCarb;
   let f=fat?(fat.includes("aceite")?"10 g de ":fat.includes("palta")?"50 g de ":"20 g de ")+fat:"";
   return [pr,ca+" g de "+carb,produce?(produce.includes("verdura")||produce==="ensalada"?"150 g de ":"1 porción de ")+produce:"",f].filter(Boolean).join(" + ");
 }).filter(s=>foodAllowed(s,exclude)).slice(0,3);
}
function nutrition(plan,day){
 let p=plan.profile;
 return {demand:loadClass(day,p),meals:mealTimes(day,p).map(m=>({...m,options:portionOptions(m,day,p)}))};
}
function groups(day){return [...new Set(day.exercises.map(e=>byId[e.id]?.grupo_cartilla).filter(Boolean))].join(" · ")||"Descanso";}
function validateExercise(e){return Boolean(byId[e.id])&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=6&&e.reps.trim()&&e.reps.length<=24&&e.rir.length<=12&&e.rest.trim()&&e.rest.length<=20;}
const Core={makePlan,nutrition,mealTimes,validate,validateExercise,loadClass,groups,byId,DAYS,pdfFor};
global.IronClanSmartCore=Core;
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id), form=$("sp-form");
if(!form)return;
const output=$("sp-day-view"), clientsAPI=global.IronClanClients;
let plan=null, selectedDay=0, dirty=false, currentId=null, baseline=null, openedHistory=false;
const create=(tag,text,cls)=>{let el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const append=(el,...children)=>{children.forEach(c=>el.append(c));return el;};
const val=id=>$(id)?.value??"", num=id=>Number(val(id));
function readProfile(){return {name:val("sp-name").trim(),age:num("sp-age"),sex:val("sp-sex"),weight:num("sp-weight"),height:num("sp-height"),activity:num("sp-activity"),goal:val("sp-goal"),level:val("sp-level"),weeks:num("sp-weeks"),days:[...form.querySelectorAll("fieldset input:checked")].map(e=>Number(e.value)).sort((a,b)=>a-b),time:val("sp-time"),minutes:num("sp-minutes"),food:val("sp-food"),risk:val("sp-risk"),fat:val("sp-fat"),muscle:val("sp-muscle"),visceral:val("sp-visceral"),date:val("sp-date"),musclekg:val("sp-musclekg"),fatkg:val("sp-fatkg"),lean:val("sp-lean"),bmr:val("sp-bmr"),bmi:val("sp-bmi"),nutri:val("sp-nutri")};}
function populate(p){let map={name:"name",age:"age",sex:"sex",weight:"weight",height:"height",activity:"activity",goal:"goal",level:"level",weeks:"weeks",time:"time",minutes:"minutes",food:"food",risk:"risk",fat:"fat",muscle:"muscle",visceral:"visceral",date:"date",musclekg:"musclekg",fatkg:"fatkg",lean:"lean",bmr:"bmr",bmi:"bmi",nutri:"nutri"};Object.entries(map).forEach(([k,v])=>{if(p[k]!=null&&$("sp-"+v))$("sp-"+v).value=p[k];});if(p.days)form.querySelectorAll("fieldset input").forEach(e=>e.checked=p.days.includes(Number(e.value)));}
function note(msg){$("sp-status").textContent=msg;}
function setDirty(){if(plan){dirty=true;$("sp-export").classList.add("hidden");$("sp-actions").classList.add("hidden");note("");$("sp-summary").textContent="El perfil cambió. Genera los planes para actualizar la propuesta.";output.replaceChildren();}}
form.addEventListener("input",setDirty);
$("sp-import").addEventListener("click",()=>{try{let p=JSON.parse(localStorage.getItem("ironClanProfileV1")||"null");if(!p)throw Error();populate({age:p.edad,sex:p.sexo,weight:p.peso,height:p.altura,activity:[1.375,1.55,1.725].reduce((a,b)=>Math.abs(b-p.actividad)<Math.abs(a-p.actividad)?b:a),goal:p.objetivo});setDirty();$("sp-error").classList.add("hidden");}catch(e){$("sp-error").textContent="Primero registra y calcula tu perfil en Macros."; $("sp-error").classList.remove("hidden");}});
$("sp-refresh-nutrition").onclick=()=>{
 if(!plan)return;
 const p=readProfile(),error=validate(p);
 if(error||p.name!==plan.profile.name||p.days.join(",")!==plan.profile.days.join(",")||p.weeks!==plan.profile.weeks){
  $("sp-error").textContent=error||"Para cambiar cliente, días o vigencia, genera un plan nuevo. La revisión nutricional conserva la rutina existente.";$("sp-error").classList.remove("hidden");return;
 }
 if(p.level!==plan.profile.level||p.goal!==plan.profile.goal||p.minutes!==plan.profile.minutes){
   $("sp-error").textContent="Cambió el nivel, objetivo o duración. Revisa si la rutina sigue siendo adecuada antes de generar una nueva planificación.";$("sp-error").classList.remove("hidden");return;
 }
 plan.profile=p;plan.nutritionReviewed=new Date().toISOString();dirty=false;$("sp-error").classList.add("hidden");render();note("Nutrición actualizada sin alterar ejercicios, series, RIR ni descansos.");
};
form.addEventListener("submit",e=>{e.preventDefault();let p=readProfile();try{
 const generated=makePlan(p);
 // A different name starts a separate client; never overwrite another person's ficha.
 if(currentId&&plan&&p.name!==plan.profile.name){currentId=null;baseline=null;openedHistory=false;}
 plan=generated;dirty=false;selectedDay=p.days[0];$("sp-error").classList.add("hidden");render();
 }catch(err){$("sp-error").textContent=err.message;$("sp-error").classList.remove("hidden");}});
function compositionText(p){return [["Grasa corporal",p.fat,"%"],["Masa muscular",p.muscle,"%"],["Grasa visceral",p.visceral,""],["Músculo esquelético",p.musclekg," kg"],["Masa grasa",p.fatkg," kg"],["Masa libre de grasa",p.lean," kg"],["Metabolismo basal",p.bmr," kcal/día"],["IMC reportado",p.bmi,""],["Evaluación",p.date,""]].filter(([,v])=>v!==undefined&&v!==null&&String(v).trim()!=="").map(([label,v,unit])=>label+": "+v+unit).join(" · ");}
function render(){
 let p=plan.profile, sum=$("sp-summary");sum.replaceChildren();$("sp-refresh-nutrition").classList.remove("hidden");
 $("sp-client-context").textContent=openedHistory?"Versión anterior abierta. Si guardas, se conserva el historial.":currentId?"Ficha existente · guarda para registrar cambios.":"Nueva ficha · guarda para añadirla a Mis clientes.";
 append(sum,create("p",p.name+" · "+p.age+" años · "+p.weight+" kg · "+p.height+" cm", "note"));
 if(compositionText(p))sum.append(create("p",compositionText(p)+" (datos reportados)","note"));
 let stats=create("div",null,"smart-summary");
 [["Objetivo",GOALS[p.goal]],["Rutina",p.weeks+" semanas"],["Entrenamiento",p.days.length+" días/semana"],["Nutrición","Revisión a 30 días"]].forEach(([a,b])=>append(stats,append(create("div",null,"stat"),create("small",a),create("strong",b))));
 sum.append(stats);
 sum.append(create("p","Porciones ilustrativas adaptadas a la sesión, sin prescripción de calorías o recortes. Ajustar cantidades y suficiencia diaria con nutricionista; datos de composición corporal no obligatorios.","smart-risk"));
 if(p.nutri)sum.append(create("p","Indicaciones aportadas: "+p.nutri+" (revisión profesional necesaria; no se interpretan automáticamente).","note"));
 let day=$("sp-day");day.replaceChildren();plan.schedule.forEach(d=>{let op=create("option",d.name+" — "+d.title);op.value=d.day;day.append(op);});day.value=selectedDay;
 $("sp-actions").classList.remove("hidden");$("sp-export").classList.remove("hidden");note("Edita los ejercicios antes de exportar. Los cambios sincronizan la guía del día.");
 renderDay();
}
$("sp-day").addEventListener("change",()=>{selectedDay=Number(val("sp-day"));renderDay();});
function labeledInput(lbl,value,type,fn,max){
 let box=create("div"),l=create("label",lbl),input=create("input");input.type=type;input.value=value;if(type==="number"){input.min=1;input.max=6;}else input.maxLength=max||24;input.setAttribute("aria-label",lbl);
 input.addEventListener("change",()=>{if(type==="number"){input.value=Math.max(1,Math.min(6,Math.round(Number(input.value)||1)));fn(Number(input.value));}else{input.value=input.value.trim()||value;fn(input.value);}});
 return append(box,l,input);
}
function renderDay(){
 const day=plan.schedule[selectedDay];output.replaceChildren();
 append(output,create("h3",day.name+" · "+day.title,"smart-subheading"),create("p",groups(day),"note"));
 if(day.exercises.length){
   day.exercises.forEach((ex,index)=>{
    let card=create("div",null,"smart-ex"), top=create("div",null,"smart-ex-top");
    let up=create("button","↑","smart-small"),down=create("button","↓","smart-small"),remove=create("button","Quitar","smart-small");
    [up,down,remove].forEach(b=>b.type="button");up.setAttribute("aria-label","Subir ejercicio "+(index+1));down.setAttribute("aria-label","Bajar ejercicio "+(index+1));
    up.disabled=index===0;down.disabled=index===day.exercises.length-1;remove.disabled=day.exercises.length<=1;
    up.onclick=()=>{[day.exercises[index-1],day.exercises[index]]=[ex,day.exercises[index-1]];renderDay();};down.onclick=()=>{[day.exercises[index+1],day.exercises[index]]=[ex,day.exercises[index+1]];renderDay();};
    remove.onclick=()=>{day.exercises.splice(index,1);renderDay();};
    append(top,create("strong","Ejercicio "+(index+1)),append(create("div"),up,down,remove));card.append(top);
    let sel=create("select");sel.setAttribute("aria-label","Ejercicio "+(index+1));
    [...new Set(CATALOG.map(e=>e.grupo_cartilla))].forEach(g=>{let optg=create("optgroup");optg.label=g;CATALOG.filter(e=>e.grupo_cartilla===g).forEach(e=>{let op=create("option",e.nombre);op.value=e.id;optg.append(op);});sel.append(optg);});
    sel.value=ex.id;sel.onchange=()=>{ex.id=sel.value;ex.variant=byId[ex.id].variantes[0]||"";let cat=byId[ex.id];if(cat.grupo_cartilla==="Cardio libre"){ex.sets=1;ex.reps="5 min";ex.rir="-";ex.rest="60 s";}else if(["AB-05","AB-06"].includes(ex.id)){ex.reps="20-30 s";ex.rir="-";}else if(ex.rir==="-"){ex.reps="10-12";ex.rir="3";}renderDay();};card.append(sel);
    if(byId[ex.id].variantes.length){let v=create("select");v.setAttribute("aria-label","Variante");byId[ex.id].variantes.forEach(t=>{let op=create("option",t);v.append(op);});v.value=ex.variant;v.onchange=()=>{ex.variant=v.value;};card.append(v);}
    let fields=create("div",null,"smart-fields");append(fields,labeledInput("Series",ex.sets,"number",v=>{ex.sets=v;renderNutrition(day);}),labeledInput("Reps / tiempo",ex.reps,"text",v=>ex.reps=v,24),labeledInput("RIR",ex.rir,"text",v=>ex.rir=v,12),labeledInput("Descanso",ex.rest,"text",v=>ex.rest=v,20));card.append(fields);output.append(card);
   });
   let add=create("button","AÑADIR EJERCICIO DEL CATÁLOGO","secondary");add.type="button";add.disabled=day.exercises.length>=8;add.onclick=()=>{day.exercises.push({id:"AB-03",variant:"",sets:2,reps:"10-12",rir:"3",rest:"60 s"});renderDay();};output.append(add);
   output.append(create("p","Progresión: técnica estable, aumenta repeticiones o carga gradualmente cuando alcances el rango con el RIR previsto. Revisa la recuperación y reduce volumen si es necesario.","note"));
 }else output.append(create("p","Día de descanso. Mantén alimentación suficiente y recuperación.","note"));
 let nutritionBox=create("div");nutritionBox.id="sp-meals";output.append(nutritionBox);renderNutrition(day);
}
function renderNutrition(day){
 const box=$("sp-meals");if(!box)return;
 const guide=nutrition(plan,day);box.replaceChildren();
 append(box,create("h3","Guía nutricional del día","smart-subheading"),create("p","Demanda estimada: "+guide.demand+" · "+guide.meals.length+" momentos propuestos. Horarios orientativos, no obligatorios.","note"));
 for(let meal of guide.meals){
   let el=create("div",null,"smart-meal"), tags=create("div",null,"smart-tags");["Proteína","Carbohidratos",...(["regular","post","snack"].includes(meal.kind)?["Vegetales / fruta","Grasas"]:[])].forEach(t=>tags.append(create("span",t,"smart-tag")));
   append(el,create("h4",timeText(meal.at)+" · "+meal.label),tags);
   meal.options.forEach((opt,i)=>el.append(create("p","Opción "+(i+1)+": "+opt)));
   if(meal.options.length<3)el.append(create("p",meal.options.length?"No hay tres opciones compatibles; solicita sustituciones profesionales.":"No hay opciones compatibles. Solicita una alternativa al nutricionista.","smart-risk"));
   box.append(el);
 }
 box.append(create("p","Elige una opción por momento. Pesos cocidos o alimento listo para comer. Son ejemplos parciales que no garantizan cubrir toda la energía necesaria; adapta porciones, colaciones e hidratación según apetito, carga y evaluación del nutricionista.","note"));
}
function validPlan(value){
 try{return !!(value&&value.version===1&&!validate(value.profile)&&Array.isArray(value.schedule)&&value.schedule.length===7&&value.schedule.every(d=>Array.isArray(d.exercises)&&d.exercises.every(validateExercise)));}catch(e){return false;}
}
function dateLabel(value){if(!value)return "No registrada";let d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString("es-PE",{day:"2-digit",month:"2-digit",year:"numeric"}):"No registrada";}
function goSection(section){document.querySelector('.nav button[data-section="'+section+'"]').click();}
function unsaved(){return dirty||!!(plan&&JSON.stringify(plan)!==baseline);}
function canLeave(){return !unsaved()||global.confirm("Tienes cambios sin guardar. ¿Abrir otra ficha y descartar esos cambios?");}
function openRecord(record,version=null,initial=false){
 const chosen=version?version.plan:record.plan;
 if(!validPlan(chosen)){ $("clients-status").textContent="Esta versión necesita revisión antes de abrirla.";return;}
 if(!initial&&!canLeave())return;
 global.IronClanBio?.reset();currentId=record.id;plan=clientsAPI.clone(chosen);baseline=JSON.stringify(record.plan);openedHistory=!!version;dirty=false;selectedDay=plan.profile.days[0];
 populate({fat:"",muscle:"",visceral:"",date:"",musclekg:"",fatkg:"",lean:"",bmr:"",bmi:"",nutri:"",...plan.profile});$("sp-error").classList.add("hidden");render();
 if(!initial){goSection("smartplan");note(version?"Versión anterior abierta; todavía no se ha modificado la ficha vigente.":"Ficha recuperada de Mis clientes.");}
}
function newClient(){
 if(!canLeave())return;
 plan=null;currentId=null;baseline=null;openedHistory=false;dirty=false;selectedDay=0;form.reset();global.IronClanBio?.reset();
 $("sp-client-context").textContent="Nueva ficha, todavía no guardada."; $("sp-refresh-nutrition").classList.add("hidden");
 $("sp-error").classList.add("hidden");$("sp-summary").replaceChildren();output.replaceChildren();$("sp-actions").classList.add("hidden");$("sp-export").classList.add("hidden");note("");goSection("smartplan");
}
function renderDirectory(){
 const list=$("clients-list"),status=$("clients-status");list.replaceChildren();
 let data;try{data=clientsAPI.read(localStorage);if(!data)throw Error("Directorio no inicializado.");}
 catch(e){$("clients-count").textContent="Mis clientes";status.textContent=e.message;list.append(create("div","No se ha podido abrir el directorio. Los archivos anteriores se conservan.","client-empty"));return;}
 const records=[...data.clients].sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)));
 $("clients-count").textContent=records.length+" "+(records.length===1?"cliente guardado":"clientes guardados");
 let search=norm($("clients-search").value.trim()),matches=records.filter(r=>norm(r.plan.profile.name).includes(search));
 if(!matches.length){list.append(create("div",records.length?"No hay clientes que coincidan con la búsqueda.":"Aún no tienes clientes guardados. Crea una ficha en Smart Plan y pulsa Guardar cliente.","client-empty"));return;}
 for(const record of matches){
  let p=record.plan.profile,dates=clientsAPI.dates(record.plan),card=create("article",null,"client-item"),meta=create("div",null,"client-meta");
  append(card,create("h3",p.name),create("p",p.age+" años · "+p.weight+" kg · "+p.height+" cm","note"));
  if(compositionText(p))card.append(create("p",compositionText(p),"note"));
  [GOALS[p.goal]||p.goal,p.days.length+" días/semana",p.weeks+" semanas",LEVELS[p.level]||p.level].forEach(t=>meta.append(create("span",t)));card.append(meta);
  let schedule=create("div",null,"client-dates");
  append(schedule,append(create("div"),create("strong","Rutina vigente"),create("span",dateLabel(dates.trainingStart)+" — "+dateLabel(dates.trainingEnd))),append(create("div"),create("strong","Revisión nutricional"),create("span",dateLabel(dates.nutritionReview)+(dates.nutritionReview&&new Date(dates.nutritionReview)<=new Date()?" · Pendiente":""))));card.append(schedule);
  let actions=create("div",null,"client-actions"),open=create("button","ABRIR FICHA","primary"),del=create("button","Eliminar ficha","smart-small client-delete");
  open.type=del.type="button";open.onclick=()=>openRecord(record);
  del.onclick=()=>{
   if(!global.confirm("¿Eliminar de este dispositivo a "+record.plan.profile.name+" y su historial? Esta acción no se puede deshacer."))return;
   try{clientsAPI.remove(localStorage,record.id);if(currentId===record.id){currentId=null;baseline=null;openedHistory=false;$("sp-client-context").textContent="Ficha eliminada del directorio. Si guardas esta vista, se creará una nueva ficha.";}renderDirectory();status.textContent="Ficha eliminada del directorio local.";}catch(e){status.textContent="No se pudo eliminar: "+e.message;}
  };
  append(actions,open,del);card.append(actions);
  let history=create("details",null,"client-history");history.append(create("summary","Historial ("+record.history.length+" "+(record.history.length===1?"versión anterior":"versiones anteriores")+")"));
  if(!record.history.length)history.append(create("p","Las versiones anteriores se guardarán automáticamente cuando actualices esta ficha.","note"));
  record.history.forEach((v,i)=>{let row=create("div",null,"history-row"),btn=create("button","ABRIR VERSIÓN","smart-small");btn.type="button";btn.onclick=()=>openRecord(record,v);append(row,create("span",dateLabel(v.savedAt)+" · "+(GOALS[v.plan.profile.goal]||v.plan.profile.goal)+" · "+v.plan.profile.weight+" kg"),btn);history.append(row);});card.append(history);
  if(global.IronClanBio?.comparison) {const comparison=global.IronClanBio.comparison(record);if(comparison)card.append(comparison);}
  list.append(card);
 }
}
$("sp-save").onclick=()=>{
 if(!plan||dirty)return;
 if(!validPlan(plan)){note("Revisa la ficha y los ejercicios antes de guardar.");return;}
 try{let record=clientsAPI.save(localStorage,currentId,plan);currentId=record.id;baseline=JSON.stringify(record.plan);openedHistory=false;$("sp-client-context").textContent="Ficha guardada · "+record.plan.profile.name;renderDirectory();note("Cliente guardado. Puedes recuperarlo en Mis clientes.");}
 catch(e){note("No se pudo guardar. No se modificaron tus fichas anteriores. "+e.message);}
};
$("clients-new").onclick=newClient;$("sp-new").onclick=newClient;
$("sp-directory").onclick=()=>{renderDirectory();goSection("clientes");};
$("sp-view-clients").onclick=()=>{renderDirectory();goSection("clientes");};
$("clients-search").addEventListener("input",renderDirectory);
document.querySelector('.nav button[data-section="clientes"]').addEventListener("click",renderDirectory);
document.querySelectorAll('[data-open="clientes"]').forEach(el=>el.addEventListener("click",renderDirectory));
try{let data=clientsAPI.init(localStorage,validPlan);renderDirectory();if(data.clients.length===1){openRecord(data.clients[0],null,true);}}
catch(e){$("clients-status").textContent=e.message;renderDirectory();}
function clean(s){return String(s??"").normalize("NFC").replace(/[^\x20-\x7E\xA0-\xFF–—’‘“”]/gu," ").replace(/\s+/g," ").trim();}
async function pdfFor(plan,kind){
 if(!global.PDFLib)throw Error("PDF no disponible; recarga la app.");
 const lib=global.PDFLib,pdf=await lib.PDFDocument.create(),font=await pdf.embedFont(lib.StandardFonts.Helvetica),bold=await pdf.embedFont(lib.StandardFonts.HelveticaBold);
 const W=841.89,H=595.28, black=lib.rgb(.05,.05,.05),lime=lib.rgb(.66,1,.16),white=lib.rgb(1,1,1),ink=lib.rgb(.13,.15,.13),grey=lib.rgb(.34,.36,.34),stripe=lib.rgb(.94,.96,.93);
 function wrap(text,width,size,face=font){let lines=[],line="";for(let word of clean(text).split(" ")){while(face.widthOfTextAtSize(word,size)>width){let n=1;while(n<word.length&&face.widthOfTextAtSize(word.slice(0,n+1),size)<=width)n++;if(line){lines.push(line);line="";}lines.push(word.slice(0,n));word=word.slice(n);}let trial=line?line+" "+word:word;if(face.widthOfTextAtSize(trial,size)<=width)line=trial;else{lines.push(line);line=word;}}if(line)lines.push(line);return lines;}
 let ds=kind==="training"?plan.schedule.filter(d=>d.exercises.length):plan.schedule;
 for(let idx=0;idx<ds.length;idx++){
  let day=ds[idx],p=plan.profile,page=pdf.addPage([W,H]);
  function rect(x,top,w,h,color){page.drawRectangle({x,y:H-top-h,width:w,height:h,color});}
  function text(s,x,top,size=11,color=ink,face=font){page.drawText(clean(s),{x,y:H-top-size,size,color,font:face});}
  function multi(s,x,top,width,size=10,color=ink,face=font,leading=size+3){let lines=wrap(s,width,size,face);lines.forEach((l,i)=>text(l,x,top+i*leading,size,color,face));return lines.length*leading;}
  rect(0,0,W,91,black);rect(0,91,W,4,lime);text("IRON CLAN CREW  |  SMART PLAN",30,14,13,lime,bold);
  text(kind==="training"?"Rutina de entrenamiento":"Guía nutricional educativa",30,37,24,white,bold);
  text(day.name+" · "+(kind==="training"?day.title:loadClass(day,p)),31,68,12,white);
  text("CLIENTE",30,108,9,grey,bold);multi(p.name,30,123,380,14,ink,bold,17);
  text("OBJETIVO",430,108,9,grey,bold);multi(GOALS[p.goal]+" · "+(kind==="training"?p.weeks+" semanas":"Revisión a 30 días"),430,123,380,12,ink,bold,15);
  text(p.age+" años | "+p.weight+" kg | "+p.height+" cm | "+LEVELS[p.level],30,163,10,grey);
  if(kind==="training"){
   const widths=[42,365,69,116,86,102],labels=["ORDEN","EJERCICIO / VARIANTE","SERIES","REPS / TIEMPO","RIR","DESCANSO"];
   let xx=30,top=188;rect(30,top,W-60,25,black);labels.forEach((a,i)=>{text(a,xx+5,top+7,8.5,lime,bold);xx+=widths[i];});top+=25;
   for(let i=0;i<day.exercises.length;i++){let e=day.exercises[i],name=byId[e.id].nombre+(e.variant?" · "+e.variant:""),rows=wrap(name,widths[1]-10,9.3),rh=Math.max(28,rows.length*12+10);if(top+rh>505)throw Error("Demasiados ejercicios para la página; reduce la cantidad.");rect(30,top,W-60,rh,i%2?white:stripe);let vals=[i+1,name,e.sets,e.reps,e.rir,e.rest];let xx=30;vals.forEach((v,j)=>{multi(v,xx+5,top+5,widths[j]-10,j===1?9.3:9,ink,font,12);xx+=widths[j];});top+=rh;}
   multi("Progresión: mantén técnica y RIR; aumenta carga o repeticiones gradualmente. Ajusta por recuperación y supervisión del entrenador.",30,515,W-60,9,grey);
  }else{
   let guide=nutrition(plan,day),top=188,widths=[155,208,208,W-60-155-416],labels=["HORARIO / COMIDA","OPCIÓN 1","OPCIÓN 2","OPCIÓN 3"],xx=30;
   rect(30,top,W-60,25,black);labels.forEach((a,i)=>{text(a,xx+6,top+7,9,lime,bold);xx+=widths[i];});top+=25;
   for(let i=0;i<guide.meals.length;i++){
    let m=guide.meals[i],cells=[timeText(m.at)+" · "+m.label,...[0,1,2].map(j=>m.options[j]||"Consultar sustitución profesional")];
    let lines=cells.map((s,j)=>wrap(s,widths[j]-12,9.2,j===0?bold:font)),rh=Math.max(40,Math.max(...lines.map(x=>x.length))*12+10);
    if(top+rh>510)throw Error("Guía demasiado larga para la página.");
    rect(30,top,W-60,rh,i%2?white:stripe);let xx=30;lines.forEach((ls,j)=>{ls.forEach((l,k)=>text(l,xx+6,top+5+k*12,9.2,ink,j===0?bold:font));xx+=widths[j];});top+=rh;
   }
   multi("Elige una opción por comida. Porciones ilustrativas; no representan una prescripción ni garantizan cubrir energía diaria. Revisa suficiencia, sustituciones, hidratación e indicaciones con nutricionista. Pesos cocidos o listos para comer.",30,515,W-60,9,grey,font,12);
  }
  rect(0,H-30,W,30,black);text("IRON CLAN METHOD · Material educativo para adultos sanos",30,H-21,9,lime,bold);text((idx+1)+" / "+ds.length,W-64,H-21,9,white);
 }
 pdf.setTitle("Iron Clan Smart Plan - "+kind);pdf.setAuthor("Iron Clan Crew");return pdf.save();
}
async function download(kind,button){
 if(!plan||dirty)return;button.disabled=true;note("Preparando PDF...");
 try{
   if(plan.schedule.some(d=>!d.exercises.every(validateExercise)))throw Error("Revisa las series, repeticiones y descansos.");
   let bytes=await pdfFor(plan,kind),url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})),a=create("a");
   let slug=norm(plan.profile.name).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40);
   a.href=url;a.download="Iron-Clan-"+(kind==="training"?"Rutina":"Nutricion")+"-"+slug+".pdf";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);note("PDF generado. En iPhone puedes usar Compartir para guardarlo.");
 }catch(err){note("No se pudo generar PDF: "+err.message);}finally{button.disabled=false;}
}
$("sp-training-pdf").onclick=function(){download("training",this);};
$("sp-nutrition-pdf").onclick=function(){download("nutrition",this);};
})(typeof window==="undefined"?globalThis:window);

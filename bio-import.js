(function(global){
"use strict";
const specs=[
 ["name","Nombre","text"],["age","Edad","number",18,90],["sex","Sexo","select"],["height","Estatura (cm)","number",130,220],["weight","Peso (kg)","number",35,250],
 ["date","Fecha de evaluación","date"],["fat","Grasa corporal (%)","number",1,75],["visceral","Grasa visceral (nivel)","number",0,100],
 ["muscle","Masa muscular (%)","number",1,75],["musclekg","Masa muscular esquelética (kg)","number",0,200],["fatkg","Masa grasa (kg)","number",0,200],["lean","Masa libre de grasa (kg)","number",0,250],["bmr","Metabolismo basal (kcal/día)","number",500,5000],["bmi","IMC","number",5,100]
];
const norm=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const valid=(key,v)=>{if(v===""||v==null)return false;const [, ,type,min,max]=specs.find(s=>s[0]===key);if(type==="number")return Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;if(type==="date")return /^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v));if(type==="select")return ["h","m"].includes(v);return !!String(v).trim()&&String(v).length<=80;};
function parse(raw){
 const original=String(raw).split(/\r?\n/).map(s=>s.trim()).filter(Boolean),lines=original.map(norm),out={};
 const put=(k,v)=>{if(valid(k,v)&&out[k]===undefined)out[k]=String(v);};
 const nums=s=>[...s.matchAll(/(?<![\d.,])\d+(?:[.,]\d+)?(?![\d.,])/g)].map(m=>Number(m[0].replace(",",".")));
 function metric(key,re,{unit="",next=true}={}){
   for(let i=0;i<lines.length;i++){
     const row=lines[i],m=re.exec(row);if(!m)continue;
     // Do not infer values from ranges, graph scales or values belonging to other labels.
     let tail=row.slice(m.index+m[0].length).trim();
     if(unit&&tail.includes(unit))tail=tail.replace(unit,"").trim();
     tail=tail.replace(/^[\s:()=%]+/,"");
     let n=nums(tail);
     if(n.length===1){put(key,n[0]);if(out[key]!==undefined)return;}
     if(n.length>1&&/\(\s*\d+(?:[.,]\d+)?\s*[-–~]\s*\d/.test(tail)&&/^\d/.test(tail)){put(key,n[0]);if(out[key]!==undefined)return;}
     if(next&&n.length===0&&/^[\s:()a-z%/²]+$|^$/.test(tail)&&/^\s*\d+(?:[.,]\d+)?\s*(?:kg|%|kcal|cm)?\s*$/.test(lines[i+1]||"")){put(key,nums(lines[i+1])[0]);if(out[key]!==undefined)return;}
   }
 }
 const full=lines.join("\n");
 const iso=full.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/),local=full.match(/\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/);
 if(iso)put("date",iso[1]+"-"+iso[2].padStart(2,"0")+"-"+iso[3].padStart(2,"0"));else if(local)put("date",local[3]+"-"+local[2].padStart(2,"0")+"-"+local[1].padStart(2,"0"));
 for(let i=0;i<lines.length;i++){
   const row=lines[i];
   // Fitmao and similar layouts: Nombre / Altura / Años / Género on a single header row.
   if(/nombre/.test(row)&&/(altura|estatura)/.test(row)&&/(edad|anos)/.test(row)){
     const data=original[i+1]||"",m=data.match(/^(.+?)\s*(\d{3}(?:[.,]\d+)?)\s*cm\s+(\d{2})\s+(femenino|masculino|mujer|hombre)/i);
     if(m){put("name",m[1].replace(/[\s:]+$/,""));put("height",m[2].replace(",","."));put("age",m[3]);put("sex",/femenino|mujer/i.test(m[4])?"m":"h");}
   }
   const name=original[i].match(/^(?:nombre(?:s)?(?: y apellidos)?|paciente|cliente)\s*:\s*([^\d]+)$/i);if(name)put("name",name[1].trim());
 }
 if(/\bfemenino\b|\bmujer\b/.test(full)&&!/\bmasculino\b|\bhombre\b/.test(full))put("sex","m");
 if(/\bmasculino\b|\bhombre\b/.test(full)&&!/\bfemenino\b|\bmujer\b/.test(full))put("sex","h");
 metric("age",/^(?:edad|anos)\b/);
 metric("height",/^(?:estatura|altura|talla)\b/,{unit:"cm"});
 metric("weight",/^(?:peso corporal|peso\s*(?:\(\s*kg\s*\)|:))\b|^peso\s*:/,{unit:"kg"});
 metric("fat",/^(?:pbf|porcentaje (?:de )?grasa corporal|grasa corporal\s*(?:\(%\)|%))/);
 metric("visceral",/^(?:nivel de grasa visceral|grasa visceral(?:\s*\(nivel\))?|indice de grasa visceral)\b/);
 metric("muscle",/^(?:masa muscular\s*(?:\(%\)|%)|porcentaje de masa muscular)/);
 metric("musclekg",/^(?:smm|masa muscular esqueletica)\b/,{unit:"kg"});
 metric("fatkg",/^(?:cantidad de grasa|masa grasa|masa de grasa)\b/,{unit:"kg"});
 metric("lean",/^(?:peso sin grasa|masa libre de grasa|masa magra|ffm)\b/,{unit:"kg"});
 metric("bmr",/^(?:tasa metabolica basal|metabolismo basal|bmr)\b/,{unit:"kcal"});
 metric("bmi",/^(?:imc|bmi|indice de masa corporal)\b/,{unit:"kg/m2"});
 return out;
}
const $=id=>document.getElementById(id);
function el(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;}
function comparison(record){
 const byDate=new Map();
 const versions=[...record.history.map(h=>h.plan.profile).reverse(),record.plan.profile];
 for(const p of versions){if(p.date)byDate.set(p.date,p);}
 const list=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));if(list.length<2)return null;
 const box=el("details");box.className="smart-details";box.append(el("summary","Evolución corporal · "+list.length+" evaluaciones"));
 const scroll=el("div");scroll.style.overflowX="auto";
 const table=el("table");table.style.cssText="width:100%;border-collapse:collapse;font-size:13px";const head=el("tr");
 ["Fecha","Peso kg","Grasa %","Visceral","Músculo kg","Músculo %"].forEach(s=>{const c=el("th",s);c.style.padding="6px";head.append(c);});table.append(head);
 const keys=["weight","fat","visceral","musclekg","muscle"];
 for(const p of list){const row=el("tr");[p.date,...keys.map(k=>p[k])].forEach(v=>{const td=el("td",v==null||v===""?"—":v);td.style.cssText="padding:6px;border-top:1px solid var(--line);text-align:center";row.append(td);});table.append(row);}
 scroll.append(table);box.append(scroll);
 const charts=el("div");charts.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin-top:10px";
 for(const [i,key] of keys.entries()){
   const points=list.map((p,j)=>({j,v:Number(p[key]),valid:valid(key,p[key])})).filter(p=>p.valid);if(points.length<2)continue;
   const card=el("div");card.className="stat";card.style.padding="8px";card.append(el("small",["Peso (kg)","Grasa (%)","Visceral","Músculo (kg)","Músculo (%)"][i]));
   const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 160 60");svg.setAttribute("role","img");svg.setAttribute("aria-label","Evolución desde "+points[0].v+" hasta "+points.at(-1).v);svg.style.width="100%";
   let lo=Math.min(...points.map(p=>p.v)),hi=Math.max(...points.map(p=>p.v));if(lo===hi){lo-=1;hi+=1;}
   const xy=p=>[8+144*p.j/(list.length-1),52-44*(p.v-lo)/(hi-lo)];
   const line=document.createElementNS(ns,"polyline");line.setAttribute("points",points.map(p=>xy(p).join(",")).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","var(--lime)");line.setAttribute("stroke-width","2.5");svg.append(line);
   for(const p of points){const dot=document.createElementNS(ns,"circle"),[x,y]=xy(p);dot.setAttribute("cx",x);dot.setAttribute("cy",y);dot.setAttribute("r","3");dot.setAttribute("fill","var(--lime)");svg.append(dot);}
   card.append(svg,el("small",points[0].v+" → "+points.at(-1).v));charts.append(card);
 }if(charts.childNodes.length)box.append(charts);
 const first=list[0],last=list[list.length-1],delta=keys.map((k,i)=>{if(!valid(k,first[k])||!valid(k,last[k]))return "";let n=(Number(last[k])-Number(first[k])).toFixed(1);return ["Peso","Grasa","Visceral","Músculo kg","Músculo %"][i]+": "+(Number(n)>0?"+":"")+n+[" kg"," pp"," niveles"," kg"," pp"][i];}).filter(Boolean);
 if(delta.length){const p=el("p","Cambio desde la primera evaluación: "+delta.join(" · "));p.className="note";box.append(p);}
 return box;
}
let cancel=0,previewURL="",loading=null;
function reset(){
 cancel++;if(typeof document==="undefined"||!$("bio-file"))return;
 $("bio-file").value="";$("bio-text").value="";$("bio-status").textContent="";$("bio-review").classList.add("hidden");
 $("bio-preview").replaceChildren();if(previewURL)URL.revokeObjectURL(previewURL);previewURL="";
 $("bio-confirm").checked=false;$("bio-apply").disabled=true;$("bio-scan").disabled=false;
}
global.IronClanBio={parse,comparison,reset};
if(typeof document==="undefined")return;
const review=$("bio-review");if(!review)return;
const container=$("bio-fields");
for(const [key,label,type,min,max] of specs){const div=el("div"),lab=el("label",label);lab.htmlFor="bio-"+key;let inp=el(type==="select"?"select":"input");inp.id="bio-"+key;
 if(type==="select"){[["","Sin identificar"],["h","Hombre"],["m","Mujer"]].forEach(([v,t])=>{const o=el("option",t);o.value=v;inp.append(o);});}else{inp.type=type;if(type==="number"){inp.min=min;inp.max=max;inp.step=key==="age"?"1":"0.1";}if(type==="text")inp.maxLength=80;}
 div.append(lab,inp);container.append(div);
}
container.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px";
function fill(values){for(const [key] of specs)$("bio-"+key).value=values[key]??"";$("bio-confirm").checked=false;$("bio-apply").disabled=true;}
function status(s){$("bio-status").textContent=s;}
function loadOCR(){
 if(global.Tesseract)return Promise.resolve(global.Tesseract);
 if(!loading)loading=new Promise((resolve,reject)=>{const script=el("script");script.src="https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";script.onload=()=>resolve(global.Tesseract);script.onerror=()=>{script.remove();loading=null;reject(Error("No se pudo cargar el motor OCR."));};document.head.append(script);});
 return loading;
}
async function recognize(source,token){
 const T=await loadOCR();if(token!==cancel)return "";
 const worker=await T.createWorker("spa+eng",1,{logger:m=>{if(token===cancel&&m.status==="recognizing text")status("Reconociendo texto… "+Math.round(m.progress*100)+"%");}});
 try{await worker.setParameters({tessedit_pageseg_mode:"3"});const main=(await worker.recognize(source)).data.text;if(Object.keys(parse(main)).length>=7)return main;await worker.setParameters({tessedit_pageseg_mode:"11"});const sparse=(await worker.recognize(source)).data.text;return main+"\n"+sparse;}finally{await worker.terminate();}
}
async function imageCanvas(file){
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();const scale=Math.min(3,2400/Math.max(img.naturalWidth,img.naturalHeight));const c=el("canvas");c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c;}finally{URL.revokeObjectURL(url);}
}
async function pdfText(file,token){
 const base="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/";
 const lib=await import(base+"pdf.min.mjs");lib.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs";
 const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
 try{let chunks=[];for(let i=1;i<=Math.min(pdf.numPages,3);i++){
   if(token!==cancel)break;status("Leyendo página "+i+" de "+Math.min(pdf.numPages,3)+"…");
   const page=await pdf.getPage(i),content=await page.getTextContent(),rows=new Map();
   for(const item of content.items){if(!item.str?.trim())continue;let y=Math.round(item.transform[5]/3)*3;if(!rows.has(y))rows.set(y,[]);rows.get(y).push(item);}
   let text=[...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,items])=>items.sort((a,b)=>a.transform[4]-b.transform[4]).map(t=>t.str).join(" ")).join("\n");
   if(text.trim().length<150){const size=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2.5,2400/Math.max(size.width,size.height))}),c=el("canvas");c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);await page.render({canvasContext:c.getContext("2d"),viewport}).promise;text=await recognize(c,token);}
   chunks.push(text);
 }return chunks.join("\n");}finally{await pdf.destroy();}
}
$("bio-file").addEventListener("change",()=>{cancel++;$("bio-scan").disabled=false;review.classList.add("hidden");$("bio-confirm").checked=false;$("bio-apply").disabled=true;});
$("bio-scan").onclick=async()=>{
 const file=$("bio-file").files[0];if(!file){status("Selecciona una foto, captura o PDF.");return;}
 if(file.size>20*1024*1024){status("Selecciona un archivo de hasta 20 MB.");return;}
 const pdf=file.type==="application/pdf"||/\.pdf$/i.test(file.name);if(!pdf&&!file.type.startsWith("image/")){status("Formato no admitido. Usa JPG, PNG o PDF.");return;}
 const token=++cancel;$("bio-scan").disabled=true;review.classList.add("hidden");fill({});$("bio-text").value="";
 const preview=$("bio-preview");preview.replaceChildren();if(previewURL)URL.revokeObjectURL(previewURL);previewURL="";
 if(!pdf){previewURL=URL.createObjectURL(file);const img=el("img");img.src=previewURL;img.alt="Vista previa del informe seleccionado";img.style.cssText="max-width:100%;max-height:320px;object-fit:contain;display:block;margin:auto";preview.append(img);}
 status("Preparando lector local…");
 try{const raw=pdf?await pdfText(file,token):await recognize(await imageCanvas(file),token);if(token!==cancel)return;$("bio-text").value=raw;const result=parse(raw);fill(result);review.classList.remove("hidden");status(Object.keys(result).length+" campos detectados. Revisa y corrige los datos antes de aplicar."+(pdf?" Se procesan hasta tres páginas.":""));}
 catch(e){if(token===cancel){fill({});review.classList.remove("hidden");status("No se pudo leer automáticamente. Puedes ingresar los datos en la revisión o probar una captura más nítida con conexión.");}}
 finally{if(token===cancel)$("bio-scan").disabled=false;}
};
$("bio-parse").onclick=()=>{const data=parse($("bio-text").value);fill(data);status(Object.keys(data).length+" campos detectados. Revisa los valores.");};
$("bio-confirm").onchange=()=>{$("bio-apply").disabled=!$("bio-confirm").checked;};
container.addEventListener("input",()=>{$("bio-confirm").checked=false;$("bio-apply").disabled=true;});
$("bio-apply").onclick=()=>{
 if(!$("bio-confirm").checked)return;
 const data={};for(const [key] of specs){const v=$("bio-"+key).value.trim();if(v&&!valid(key,v)){status("Revisa el campo "+specs.find(s=>s[0]===key)[1]+".");return;}data[key]=v;}
 if(!Object.values(data).some(Boolean)){status("Completa al menos un dato.");return;}
 const old=$("sp-name").value.trim();
 if(old&&data.name&&norm(old)!==norm(data.name)){status("El nombre no coincide con la ficha. Abre el cliente correcto o crea uno nuevo y vuelve a importar.");return;}
 if(!old){for(const key of ["name","age","sex","height","weight"])$("sp-"+key).value=data[key]||"";}
 else{for(const key of ["age","sex","height","weight"])if(data[key])$("sp-"+key).value=data[key];}
 // Replace the assessment as a whole. Missing readings are not silently carried forward.
 for(const key of ["date","fat","visceral","muscle","musclekg","fatkg","lean","bmr","bmi"])$("sp-"+key).value=data[key];
 $("sp-risk").value="";
 $("sp-form").dispatchEvent(new Event("input",{bubbles:true}));
 status("Evaluación aplicada. Verifica objetivo, días, nivel y salud; genera y guarda los planes para conservarla.");
 $("bio-confirm").checked=false;$("bio-apply").disabled=true;review.classList.add("hidden");$("bio-text").value="";$("bio-file").value="";$("bio-preview").replaceChildren();if(previewURL)URL.revokeObjectURL(previewURL);previewURL="";
};
})(typeof window==="undefined"?globalThis:window);

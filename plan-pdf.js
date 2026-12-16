(function(global){
  "use strict";
  // Dedicated, text-based A4 landscape PDF. No page capture or external requests.
  function clean(value){
    return String(value==null?"":value).normalize("NFC")
      .replace(/[\r\n\t]+/g," ").replace(/[^\x20-\x7E\xA0-\xFF–—’‘“”]/gu," ")
      .replace(/\s+/g," ").trim();
  }
  function filename(client){
    var slug=clean(client).normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50);
    return "Iron-Clan-Plan"+(slug?"-"+slug:"")+".pdf";
  }
  function wrap(value,font,size,width){
    var lines=[],line="";
    clean(value).split(" ").filter(Boolean).forEach(function(word){
      while(font.widthOfTextAtSize(word,size)>width){
        if(line){lines.push(line);line="";}
        var count=1;
        while(count<word.length&&font.widthOfTextAtSize(word.slice(0,count+1),size)<=width)count++;
        lines.push(word.slice(0,count));word=word.slice(count);
      }
      if(!word)return;
      var trial=line?line+" "+word:word;
      if(line&&font.widthOfTextAtSize(trial,size)>width){lines.push(line);line=word;}else line=trial;
    });
    if(line)lines.push(line);
    return lines;
  }
  function fit(value,font,size,width){
    var s=clean(value);
    if(font.widthOfTextAtSize(s,size)<=width)return s;
    while(s.length&&font.widthOfTextAtSize(s+"...",size)>width)s=s.slice(0,-1);
    return s.trim()+"...";
  }
  function formatDate(date){
    return new Intl.DateTimeFormat("es-PE",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date);
  }
  async function build(plan,settings){
    if(!plan||!Array.isArray(plan.meals)||!plan.meals.length||plan.meals.length>6)throw new Error("Plan incompleto");
    var lib=global.PDFLib;
    if(!lib)throw new Error("Generador no disponible");
    settings=settings||{};
    var pdf=await lib.PDFDocument.create(),page=pdf.addPage([841.89,595.28]);
    var regular=await pdf.embedFont(lib.StandardFonts.Helvetica),bold=await pdf.embedFont(lib.StandardFonts.HelveticaBold);
    var rgb=lib.rgb,black=rgb(.05,.05,.05),lime=rgb(.66,1,.16),white=rgb(1,1,1);
    var dark=rgb(.11,.13,.11),muted=rgb(.30,.34,.29),stroke=rgb(.78,.82,.75),stripe=rgb(.95,.97,.94);
    var W=page.getWidth(),H=page.getHeight(),left=32,right=W-left,width=right-left;
    var custom=settings.mode==="custom", client=clean(settings.client)||"Sin nombre";
    pdf.setTitle("Iron Clan Crew | Plan de alimentación");
    pdf.setAuthor("Iron Clan Crew");
    function rect(x,top,w,h,color){
      page.drawRectangle({x:x,y:H-top-h,width:w,height:h,color:color});
    }
    function line(x,top,x2,top2,color){
      page.drawLine({start:{x:x,y:H-top},end:{x:x2,y:H-top2},thickness:.6,color:color});
    }
    function txt(value,x,top,size,color,font){
      page.drawText(clean(value),{x:x,y:H-top-size,size:size,color:color,font:font||regular});
    }
    function lines(values,x,top,size,leading,color){
      values.forEach(function(value,i){txt(value,x,top+i*leading,size,color);});
    }
    rect(0,0,W,82,black);rect(0,82,W,4,lime);
    txt("IRON CLAN CREW",left,15,11,lime,bold);
    txt("Plan de alimentación",left,31,28,white,bold);
    txt("GUÍA PARA CLIENTES",right-123,24,10,lime,bold);
    txt(formatDate(settings.date||new Date()),right-123,43,13,white,bold);
    txt("CLIENTE",left,100,8.5,muted,bold);
    txt(fit(client,bold,14,width*.52-10),left,113,14,dark,bold);
    txt("OBJETIVO",left+width*.54,100,8.5,muted,bold);
    txt(fit(plan.goal,bold,14,width*.46),left+width*.54,113,14,dark,bold);
    var metrics=[["Calorías objetivo",plan.kcal+" kcal"],["Proteína",plan.p+" g"],["Carbohidratos",plan.c+" g"],["Grasas",plan.f+" g"]];
    metrics.forEach(function(m,i){
      var w=(width-24)/4,x=left+i*(w+8);
      rect(x,140,w,41,stripe);rect(x,140,3,41,lime);
      txt(m[0],x+11,146,9,muted,bold);txt(m[1],x+11,158,15,dark,bold);
    });
    txt("Reparto por comidas",left,198,15,dark,bold);
    txt(custom?"Combinaciones seleccionadas en la app.":"Elige una sola opción por comida.",left,217,9,muted);
    var top=236, header=25, col0=151, n=custom?1:3, cell=(width-col0)/n;
    var columns=["Comida y meta"].concat(custom?["Combinación seleccionada"]:["Opción 1","Opción 2","Opción 3"]);
    var size=10, leading=12.5, maxBottom=H-55;
    function measure(){
      return plan.meals.map(function(m){
        var items=custom?[m.custom||"Sin combinación seleccionada"]:m.options;
        var detail=items.map(function(x){return wrap(x,regular,size,cell-20);});
        return {m:m,detail:detail,min:Math.max(44,15+leading*Math.max.apply(null,detail.map(function(d){return d.length;})))};
      });
    }
    var rows=measure();
    while(top+header+rows.reduce(function(sum,r){return sum+r.min;},0)>maxBottom&&size>8){
      size-=.5;leading-=.6;rows=measure();
    }
    var minSum=rows.reduce(function(sum,r){return sum+r.min;},0);
    if(top+header+minSum>maxBottom)throw new Error("El plan excede una hoja");
    var extra=(maxBottom-top-header-minSum)/rows.length;
    rect(left,top,width,header,black);
    columns.forEach(function(c,i){txt(c,i===0?left+10:left+col0+(i-1)*cell+10,top+7,10,lime,bold);});
    var y=top+header, rowBorders=[];
    rows.forEach(function(row,i){
      var m=row.m,h=row.min+extra;
      rect(left,y,width,h,i%2?white:stripe);
      txt(m.label,left+10,y+7,11,dark,bold);
      txt(m.pct+"% · "+m.kcal+" kcal",left+10,y+20,9,muted);
      txt("P "+m.p+" g  C "+m.c+" g  G "+m.f+" g",left+10,y+32,8.5,muted);
      row.detail.forEach(function(d,j){
        lines(d,left+col0+j*cell+10,y+8,size,leading,dark);
      });
      y+=h;
      rowBorders.push(y);
    });
    rowBorders.forEach(function(border){line(left,border,right,border,stroke);});
    line(left,top+header,left,y,stroke);line(right,top+header,right,y,stroke);
    for(var i=0;i<n;i++){var sep=left+col0+i*cell;line(sep,top+header,sep,y,stroke);}
    txt("P = proteína  ·  C = carbohidratos  ·  G = grasas",left,y+10,8.5,muted,bold);
    txt("Porciones aproximadas. Pesa los alimentos según la preparación indicada; las opciones no equivalen exactamente a las metas.",left,y+24,8.5,muted);
    txt("Guía orientativa. No sustituye una evaluación nutricional individual.",left,y+37,8.5,muted);
    txt("1 / 1",right-19,y+37,8.5,muted,bold);
    return pdf.save();
  }
  global.IronClanPlanPDF={build:build,filename:filename};
})(typeof window==="undefined"?globalThis:window);

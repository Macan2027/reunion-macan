// Version PDF de la réunion : création (PDF à remplir) et relecture des réponses.
// Le PDF produit ne contient que des caractères ASCII, ce qui permet de l'enregistrer tel quel dans Dropbox.
(function(root){
const {PICTOS,LOGO,THEMES,RUBRIQUES,STATUTS,ETAPES,REPORT,ETATS_ACTION,PRESENCES,hm}=root.CFG;
const W=842,HT=595,X0=36,X1=806,BAS=557;
const CP={"€":128,"‚":130,"ƒ":131,"„":132,"…":133,"†":134,"‡":135,"ˆ":136,"‰":137,"Š":138,"‹":139,"Œ":140,"Ž":142,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"˜":152,"™":153,"š":154,"›":155,"œ":156,"ž":158,"Ÿ":159};
const REMPL={"→":"->","←":"<-","≈":"~","≤":"<=","≥":">=","−":"-","\u202f":"\u00a0","\u2009":" ","\t":" ","☐":"-","✓":"ok","✔":"ok"};
const net=s=>Array.from(String(s??"").replace(/\r\n?/g,"\n").normalize("NFC")).map(c=>{c=REMPL[c]??c;return Array.from(c).map(d=>{const n=d.codePointAt(0);return d==="\n"||(n>=32&&n<127)||(n>=160&&n<256)||CP[d]?d:"?"}).join("")}).join("");
const octets=s=>Array.from(net(s)).map(c=>CP[c]??c.charCodeAt(0));
const hexa=s=>"<"+octets(s).map(n=>n.toString(16).padStart(2,"0")).join("")+">";
const insec=s=>s.replace(/ ([?:;!»])/g,"\u00a0$1").replace(/« /g,"«\u00a0");
const couper=(s,font,z,w)=>{const out=[];for(const par of s.split("\n")){let cur="";for(let m of par.split(" ")){
  while(font.widthOfTextAtSize(m,z)>w&&m.length>1){let k=m.length;while(k>1&&font.widthOfTextAtSize(m.slice(0,k),z)>w)k--;if(cur){out.push(cur);cur=""}out.push(m.slice(0,k));m=m.slice(k)}
  const t=cur?cur+" "+m:m;if(cur&&font.widthOfTextAtSize(t,z)>w){out.push(cur);cur=m}else cur=t}out.push(cur)}return out};
const a85=b=>{let o=[],l=0,s="";const put=x=>{s+=x;if(s.length>=90){o.push(s);s=""}};
  for(let i=0;i<b.length;i+=4){const n=Math.min(4,b.length-i);let v=0;for(let k=0;k<4;k++)v=v*256+(k<n?b[i+k]:0);
    if(v===0&&n===4){put("z");continue}const d=[];for(let k=0;k<5;k++){d.unshift(String.fromCharCode(33+v%85));v=Math.floor(v/85)}put(d.slice(0,n+1).join(""))}
  o.push(s+"~>");return o.join("\n")};

/** Crée le PDF. etat = {reunion,projets,points,actions,personnes,terrains,confid} ; opts = {type,edition,photos,polices} */
async function generer({PDFLib,fontkit,etat,opts}){
  const {PDFDocument,StandardFonts,rgb,PDFName,PDFHexString,PDFString,PDFRawStream,LineCapStyle}=PDFLib;
  const hex=h=>rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);
  const NOIR=hex("#282828"),BL=hex("#F0F0EB"),LINE=hex("#D4D3CC"),MUT=hex("#6B6A64"),SAB=hex("#D5B290"),PAP=hex("#F7F7F4"),SAND=hex("#FBF4EB"),WH=rgb(1,1,1),TER=hex("#B75441");
  const doc=await PDFDocument.create();doc.registerFontkit(fontkit);const ctx=doc.context;
  const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const F={C:await doc.embedFont(b64(opts.polices.titre),{subset:false}),P:await doc.embedFont(b64(opts.polices.texte),{subset:false}),B:await doc.embedFont(b64(opts.polices.gras),{subset:false})};
  const He=await doc.embedFont(StandardFonts.Helvetica),Hb=await doc.embedFont(StandardFonts.HelveticaBold);
  const IM={};for(const[k,v]of Object.entries(opts.photos||{}))IM[k]=await doc.embedJpg(v);
  const {reunion,projets={},points=[],actions=[],personnes=[],terrains=[]}=etat,CF=!!etat.confid;const vierge=opts.type==="reunion"||opts.type==="questionnaire";
  const QU=opts.type==="questionnaire",qui=opts.perso||{};const titreDoc={questionnaire:"Questionnaire",reunion:"Version de réunion",final:"Compte rendu",sauvegarde:"Copie de la saisie en ligne"}[opts.type]+(CF?" confidentiel"+(opts.type==="reunion"?"le":""):"");
  const RUB=CF?[...RUBRIQUES.filter(r=>r.confid),...RUBRIQUES.filter(r=>!r.confid&&points.some(p=>p.projet===r.id))]:QU&&qui.confid?[...RUBRIQUES.filter(r=>r.confid),...RUBRIQUES.filter(r=>!r.confid)]:RUBRIQUES.filter(r=>!r.confid);
  const dateFr=s=>/^\d{4}-\d\d-\d\d$/.test(s||"")?s.split("-").reverse().join("/"):(s||"");
  const fr=dateFr(reunion.date),num=String(reunion.numero||1).padStart(2,"0");
  doc.setTitle(`${titreDoc} n°${num} du ${fr} - Macan`,{showInWindowTitleBar:true});doc.setAuthor("Macan Development (Africa)");doc.setLanguage("fr-FR");
  let pg;const champs=[],base={};let pages=[];
  const nouv=()=>{pg=doc.addPage([W,HT]);pages.push(pg)};
  const T=(x,y,s,{f="P",z=8,c=NOIR,a="l",cs=0}={})=>{s=String(s);const w=F[f].widthOfTextAtSize(s,z)+cs*s.length;if(a==="r")x-=w;if(a==="c")x-=w/2;pg.drawText(s,{x,y:HT-y,size:z,font:F[f],color:c});return w};
  const Tw=(x,y,s,w,o={})=>{const z=o.z||8;couper(insec(s),F[o.f||"P"],z,w).forEach((l,i)=>T(x,y+i*z*1.38,l,o))};
  const R=(x,y,w,h,c)=>pg.drawRectangle({x,y:HT-y-h,width:w,height:h,color:c});
  const Box=(x,y,w,h,c)=>pg.drawRectangle({x,y:HT-y-h,width:w,height:h,color:c,borderColor:LINE,borderWidth:.6});
  const L=(x0,y0,x1,y1,c=LINE,w=.6)=>pg.drawLine({start:{x:x0,y:HT-y0},end:{x:x1,y:HT-y1},thickness:w,color:c});
  const Pic=(k,x,y,t,c=NOIR,e=1.8)=>{for(const d of PICTOS[k]||[])pg.drawSvgPath(d,{x,y:HT-y,scale:t/24,borderColor:c,borderWidth:e,borderLineCap:LineCapStyle.Round})};
  const Logo=(x,y,w,c=NOIR)=>pg.drawSvgPath(LOGO,{x,y:HT-y,scale:w/969.4,color:c});
  const Img=(k,x,y,w,h)=>{if(IM[k])pg.drawImage(IM[k],{x,y:HT-y-h,width:w,height:h});else R(x,y,w,h,hex("#4D4E3E"))};
  const note=(n,v)=>{if(v)base[n]=normer(v)};
  const Ch=(n,x,y,w,h,v="",{m=0,z=8,g=0,q=0,bg=WH,cadre=1,tip="",ro=0,col="0.157 0.157 0.157"}={})=>{v=insec(net(v??""));if(cadre)Box(x,y,w,h,bg);champs.push({k:"tx",pg,n,r:[x+1,HT-y-h+1,x+w-1,HT-y-1],v,m,z,g,q,tip:tip||n,ro,col});note(n,v)};
  const Li=(n,x,y,w,h,v,opt,{z=7.8,bg=WH,tip="",ed=0}={})=>{Box(x,y,w,h,bg);v=net(v||"");opt=["",...opt.filter(Boolean).map(net)];if(v&&!opt.includes(v))opt.push(v);const a=x+w-10,b=y+h/2-1.6;
    pg.drawSvgPath("M0 0L5 0L2.5 3.5Z",{x:a,y:HT-b,color:MUT});champs.push({k:"ch",pg,n,r:[x+1,HT-y-h+1,x+w-12,HT-y-1],v,o:opt,z,g:0,q:0,tip:tip||n,ed,col:"0.157 0.157 0.157"});note(n,v)};
  const Ca=(n,x,y,s,v,tip)=>{pg.drawRectangle({x,y:HT-y-s,width:s,height:s,color:WH,borderColor:NOIR,borderWidth:.8});champs.push({k:"cb",pg,n,r:[x,HT-y-s,x+s,HT-y],v:!!v,tip});if(v)base[n]="Oui"};
  const Et=(n,xs,y,v)=>{const ici=ETAPES.indexOf(v);xs.forEach((x,k)=>{if(k)L(xs[k-1]+5.5,y,x-5.5,y,k<=ici?NOIR:LINE,1.2);pg.drawCircle({x,y:HT-y,size:5.5,color:k<ici?SAB:WH,borderColor:NOIR,borderWidth:.9})});
    champs.push({k:"rd",pg,n,rs:xs.map(x=>[x-5.5,HT-y-5.5,x+5.5,HT-y+5.5]),v:ici+1,tip:"Avancement : une seule étape"});if(ici>=0)base[n]=ETAPES[ici]};
  const pied=()=>{L(X0,566,X1,566);T(X0,579,QU?`Macan · Questionnaire de ${qui.nom} · réunion du ${fr}`:`Macan · ${titreDoc} n°${num} du ${fr}${CF?" · direction seulement":""}`,{z:7,c:CF?TER:MUT});Logo(X1-46,570,46)};
  const noms=personnes.map(p=>p.nom).filter(Boolean);
  // ---- couverture
  nouv();Img("couv",0,0,W,330);R(0,330,W,HT-330,NOIR);Logo(X0,34,104,BL);
  if(CF)Pic("lock",X1-40,356,40,SAB,1.2);T(X0,388,QU?"Vos points pour la réunion":CF?"Points confidentiels":"Réunion de début de semaine",{f:"C",z:38,c:BL});T(X0,411,QU?`${qui.nom} · à remplir et à renvoyer avant la réunion`:{reunion:"Version de réunion, à remplir et à renvoyer",final:"Compte rendu",sauvegarde:"Copie de la saisie en ligne"}[opts.type]+(CF?" · réservé à Alban, Gwenole et Stéphanie":" · toutes les sociétés Macan"),{z:10,c:SAB});
  if(QU){let x=X0;for(const[lab,v,w,ic]of[["Réunion du lundi",fr,120,"date"],["Lieu",reunion.lieu,190,"lieu"]]){Pic(ic,x,432,10,SAB);T(x+14,440,lab,{z:7.5,c:SAB});T(x,461,v||"–",{z:10,c:BL});x+=w+20}
    Pic("clock",x,432,10,SAB);T(x+14,440,"Votre horaire",{z:7.5,c:SAB});Ch(`pe__${qui.id}__horaire`,x,446,110,22,qui.horaire,{z:10,bg:BL,tip:"Votre horaire"});x+=132;Pic("check",x,432,10,SAB);T(x+14,440,"Votre présence",{z:7.5,c:SAB});Li(`pe__${qui.id}__presence`,x,446,130,22,qui.presence,PRESENCES,{z:10,bg:BL,tip:"Votre présence"})}
  else{let x=X0;for(const[lab,n,v,w,ic]of[["Compte rendu n°","re__numero",num,70,"file"],["Réunion du lundi","re__date",fr,100,"date"],["Horaire","re__horaire",reunion.horaire,100,"clock"],["Lieu","re__lieu",reunion.lieu,168,"lieu"],["Rédigé par","re__redacteur",reunion.redacteur,120,"notes"],["Prochaine réunion","re__prochaine",dateFr(reunion.prochaine),100,"suivante"]]){Pic(ic,x,432,10,SAB);T(x+14,440,lab,{z:7.5,c:SAB});if(CF)T(x,460,v||"–",{z:10,c:BL});else Ch(n,x,446,w,22,v,{z:10,bg:BL,tip:lab,ro:n==="re__numero"||n==="re__date"?1:0});x+=w+22.4}}
  L(X0,500,X1,500,hex("#4a4a48"));
  const aide=QU?[["saisir","Remplir","Notez vos points dans la bonne société. Laissez vide ce qui ne vous concerne pas."],["lock","Confidentiel","Cochez la case sous le cadenas : seuls Alban, Gwenole et Stéphanie verront ce point."],["reprendre","Renvoyer","Enregistrez le PDF et renvoyez-le à Gwenole par e-mail. Aucun compte n'est nécessaire."]]:vierge?[["saisir","Remplir","Les cases sable attendent les réponses du jour. Les autres restent modifiables."],["reprendre","Renvoyer",CF?"Déposez ce PDF rempli dans la page en ligne. Ne le laissez pas dans un dossier partagé.":"Déposez ce PDF rempli dans la page en ligne : tout se met à jour."],["suivante","Reporter","Pour chaque point, choisissez Oui ou Non : est-il reporté à la réunion suivante ?"]]:[["file",titreDoc,CF?"Document réservé à la direction. Ne pas le diffuser.":opts.type==="final"?"Sans remarque sous 48 heures, le compte rendu est considéré comme validé.":"Copie automatique de la page en ligne. La page en ligne fait foi."]];
  aide.forEach(([ic,a,b],i)=>{Pic(ic,X0,512+i*17,11,SAB);T(X0+17,521+i*17,a,{f:"B",z:8,c:BL});T(X0+74+(QU?16:opts.type==="sauvegarde"?70:CF&&!vierge?80:20),521+i*17,b,{z:8,c:BL})});
  Ch("edition",X1-150,575,150,12,opts.edition||"",{z:6.5,cadre:0,ro:1,q:2,col:"0.42 0.416 0.392",tip:"Référence de cette édition"});
  // ---- participants
  if(!CF&&!QU){nouv();Pic("par",X0,30,22);T(X0+30,50,"Participants et horaires",{f:"C",z:25});T(X0,68,"Chacun vient une seule fois et repart dès que ses sujets sont traités.",{z:8.5,c:MUT});
  {const GX=X0+346,GL=338,gx=t=>GX+(t-570)/135*GL,pl=[...personnes.slice(0,9)];while(pl.length<8)pl.push(null);const rh=26,top=106,bot=top+rh*pl.length;
   R(X0,top-18,X1-X0,18,NOIR);[[8,"Participant"],[140,"Fonction"],[274,"Horaire"],[694,"Présence"]].forEach(([x,s])=>T(X0+x,top-6.4,s,{f:"B",z:7.3,c:BL}));
   const sl=[[570,580,""],[580,600,"Araba"],[600,630,"Angelina"],[630,660,"La Chapelle"],[660,675,"Siège"],[675,695,"MOD, mère"],[695,705,"lock"]];
   sl.forEach(([a,b,l],i)=>{if(i%2)R(gx(a),top,gx(b)-gx(a),bot-top,BL);if(l==="lock")Pic("lock",(gx(a)+gx(b))/2-5,top-14,10,SAB);else if(l)T((gx(a)+gx(b))/2,top-6.5,l,{f:"B",z:7,c:BL,a:"c"})});[570,600,630,660,675,695].forEach(t=>T(gx(t),top-22,hm(t),{z:6.5,c:MUT,a:"c"}));
   const mn=s=>{const m=/(\d{1,2})\s*[h:]\s*(\d{0,2})/.exec(s||"");return m?+m[1]*60+(+m[2]||0):null};let y=top;
   pl.forEach((p,i)=>{const k=p?"pe__"+p.id:"pn__"+(i+1);Ch(k+"__nom",X0,y+4,130,18,p?.nom,{tip:"Participant",bg:p?WH:SAND});Ch(k+"__fonction",X0+134,y+4,130,18,p?.fonction,{tip:"Fonction",bg:p?WH:SAND});Ch(k+"__horaire",X0+268,y+4,72,18,p?[p.debut,p.fin].filter(Boolean).join(" – "):"",{tip:"Horaire",bg:p?WH:SAND});
     const a=mn(p?.debut),b=mn(p?.fin);if(a!=null&&b!=null&&b>a)R(gx(Math.max(570,a))+1.5,y+8.5,Math.max(2,gx(Math.min(705,b))-gx(Math.max(570,a))-3),9,NOIR);Li(k+"__presence",X1-80,y+4,80,18,p?(p.presence||"À confirmer"):"",PRESENCES,{bg:SAND,tip:"Présence"});y+=rh;L(X0,y,X1,y)});
   y+=34;T(X0,y,"La même structure pour chaque société",{f:"C",z:17});y+=10;const w=(X1-X0-50)/6;
   THEMES.forEach((t,i)=>{const x=X0+i*(w+10);R(x,y,w,52,PAP);R(x,y,w,4,hex(t.col));Pic(t.id,x+9,y+12,15);T(x+29,y+24,t.nom,{f:"C",z:13});T(x+9,y+42,t.desc,{z:6.8,c:MUT})});
   y+=84;T(X0,y,"Les pictogrammes des fiches",{f:"C",z:17});y+=12;const w2=(X1-X0-30)/4;
   [["etat","Où on en est","Les faits, en une ou deux phrases datées."],["question","À trancher","La question à poser lundi."],["reponse","Réponse du jour","La décision, notée pendant la réunion."],["prio","Priorité","À traiter en premier."],["pilote","Pilote","Une seule personne."],["date","Pour le","Une date, jamais « rapidement »."],["statut","Statut","Nouveau, en cours, décidé, soldé…"],["suivante","Reporté","Oui : il revient le lundi suivant."]].forEach(([ic,a,b],i)=>{const x=X0+(i%4)*(w2+10),yy=y+Math.floor(i/4)*30;Pic(ic,x,yy,15);T(x+22,yy+8,a,{f:"B",z:8});T(x+22,yy+19,b,{z:7.3,c:MUT})})}
  pied()}
  // ---- fiches
  let rubConf=false,rubS=null;const entete=y=>{R(X0,y,X1-X0,27,NOIR);if(rubS)T(102+(vierge&&!CF&&!rubConf?158:176)+3,y+11,rubS,{f:"B",z:7.3,c:BL});(QU?[[44,"Thème"],[102,"Sujet"],[420,"Pilote","pilote"],[614,"Pour le","date"]]:[[44,"N°"],[102,"Sujet"],[420,"Pilote","pilote"],[556,"Pour le","date"],[656,"Statut","statut"],[731,"Reporté ?","suivante"]]).forEach(([x,s,ic])=>{if(ic)Pic(ic,x,y+3.5,8,BL);T(x+(ic?11:0),y+11,s,{f:"B",z:7.3,c:BL})});Pic("prio",393.5,y+3,9,BL);if(vierge&&!CF&&!rubConf)Pic("lock",375.5,y+3,9,BL);
    (QU?[[42,"Où on en est","etat"],[422,"À trancher en réunion","question"]]:[[42,"Où on en est","etat"],[298,"À trancher","question"],[518,"Réponse et décision du jour","reponse"]]).forEach(([x,s,ic])=>{Pic(ic,x,y+14.5,8.5,SAB);T(x+12,y+22,s,{z:7.3,c:SAB})});return y+30};
  const fiche=(y,r,p,nv)=>{const k=p?"pt__"+p.id:`nv__${r.id}__${nv.t||"x"}__${nv.i}`,t=THEMES.find(a=>a.id===(p?p.theme:nv.t)),bg=p?WH:SAND;p=p||{};
    R(X0,y,X1-X0,52,PAP);R(X0,y,4,52,t?hex(t.col):LINE);if(t){Pic(t.id,43,y+4,11.5);T(57,y+13.3,nv?t.nom:p.ref||"",{f:"B",z:nv?(t.nom.length>11?5.8:6.6):7.8})}else Li(k+"__theme",42,y+3,56,14,"",THEMES.map(a=>a.nom),{z:6.8,bg:SAND,tip:"Thème"});
    const so=r.confid?terrains.map(a=>a.nom).filter(Boolean):r.sous,cad=!CF&&!r.confid&&nv,ws=(so?176:284)-(cad?18:0);if(cad)Ca(k+"__confid",375,y+5,10,0,"Confidentiel : visible par Alban, Gwenole et Stéphanie seulement");Ch(k+"__sujet",102,y+3,ws,14,p.sujet,{z:9,g:1,cadre:nv?1:0,bg,tip:"Sujet"});if(so)Li(k+"__sous",102+ws+3,y+3,105,14,p.sous,so,{z:7,bg,tip:r.confid?"Terrain":"Mission",ed:1});
    Ca(k+"__priorite",393,y+5,10,p.priorite,"Priorité : à traiter en réunion");if(QU){Li(k+"__pilote",420,y+3,190,14,"",noms,{bg:SAND,tip:"Pilote",ed:1});Ch(k+"__echeance",614,y+3,186,14,"",{z:7.8,bg:SAND,tip:"Pour le (jj/mm/aaaa)"});Ch(k+"__etat",42,y+19,376,30.5,"",{m:1,bg:SAND,tip:"Où on en est"});Ch(k+"__question",422,y+19,378,30.5,"",{m:1,bg:SAND,tip:"À trancher en réunion"});return y+55}
    Li(k+"__pilote",420,y+3,130,14,p.pilote,noms,{bg:p.pilote?WH:SAND,tip:"Pilote",ed:1});Ch(k+"__echeance",554,y+3,96,14,dateFr(p.echeance),{z:7.8,bg:p.echeance?WH:SAND,tip:"Pour le (jj/mm/aaaa)"});Li(k+"__statut",654,y+3,73,14,p.statut,STATUTS,{bg:p.statut?WH:SAND,tip:"Statut"});Li(k+"__report",730,y+3,70,14,p.report,REPORT,{bg:SAND,tip:"Reporté à la réunion suivante : Oui ou Non"});
    Ch(k+"__etat",42,y+19,252,30.5,p.etat,{m:1,bg,tip:"Où on en est"});Ch(k+"__question",298,y+19,216,30.5,p.question,{m:1,bg,tip:"À trancher"});Ch(k+"__reponse",518,y+19,282,30.5,p.reponse,{m:1,bg:SAND,tip:"Réponse et décision du jour"});return y+55};
  const ordre=id=>THEMES.findIndex(t=>t.id===id);
  for(const r of RUB){rubConf=!!r.confid;rubS=r.confid?"Terrain":r.sous?"Mission":null;const j=projets[r.id]||{},P=points.filter(p=>p.projet===r.id).sort((a,b)=>ordre(a.theme)-ordre(b.theme)||(a.ordre||0)-(b.ordre||0));
    const L1=[];THEMES.forEach(t=>{const q=P.filter(p=>p.theme===t.id);q.forEach(p=>L1.push([p]));if(!q.length&&vierge&&(!CF||r.confid))L1.push([null,{t:t.id,i:1}])});
    const li=r.suivis?r.suivis.map(([i,n])=>({n,k:`pj__${i}__etape`,v:projets[i]?.etape})):r.confid?[...terrains.map(t=>({nk:`te__${t.id}__nom`,n:t.nom,k:`te__${t.id}__etape`,v:t.etape})),...(vierge?(QU?[1,2,3,4,5]:[1,2]).map(i=>({nk:`tn__${i}__nom`,n:"",k:`tn__${i}__etape`,nv:1})):[])]:null,hb=li?84:104,e0=li?6:0;
    nouv();Img(r.img==="couv"?"bx":r.img,500,0,342,104);if(hb<104)R(499,hb,344,107-hb,WH);R(0,0,500,hb,NOIR);Pic(r.id,X0,26-e0,34,SAB,1.3);T(X0+48,30-e0,r.soc,{f:"B",z:8,c:SAB});T(X0+48,57-e0*1.3,r.nom,{f:"C",z:27,c:BL});T(X0+48,74-e0*1.3,r.lieu,{z:8.5,c:BL});T(484,30-e0,`${hm(r.d)} – ${hm(r.f)}`,{f:"C",z:14,c:SAB,a:"r"});
    let y=hb+9;
    if(r.etapes){R(X0,y-3,X1-X0,36,PAP);Pic("etapes",X0+8,y+3,10);T(X0+22,y+11,"Avancement",{f:"B",z:7.8});T(X0+8,y+23.5,vierge?"Cochez une étape":j.etape||"Non précisé",{z:7,c:MUT});const xs=ETAPES.map((_,k)=>X0+168+k*92);Et(`pj__${r.id}__etape`,xs,y+8,j.etape);ETAPES.forEach((t,k)=>T(xs[k],y+25,t,{z:7.2,a:"c",f:j.etape===t?"B":"P"}));y+=41}
    if(li){const xs=ETAPES.map((_,k)=>X0+214+k*86);const tete=()=>{Pic("etapes",X0,y-2,10);T(X0+14,y+6,r.confid?"Terrains à l'étude":"Avancement des missions",{f:"B",z:7.8});ETAPES.forEach((t,k)=>T(xs[k],y+6,t,{z:7,a:"c"}));y+=11};tete();
      if(!li.length){T(X0+4,y+10,"Aucun terrain.",{c:MUT});y+=15}for(const a of li){if(y>530){pied();nouv();y=30;tete()}R(X0,y,X1-X0,14.4,PAP);if(a.nk)Ch(a.nk,X0+1,y+.7,150,13,a.n,{z:8.2,bg:a.nv?SAND:WH,tip:"Nom du terrain"});else T(X0+8,y+10,a.n,{f:"B",z:8});Et(a.k,xs,y+7.2,a.v);y+=16}y+=3}
    if(y>400){pied();nouv();y=30}
    if(!(QU&&r.confid)){const hz=r.etapes?28:li?24:38;[["avance","Ce qui a avancé",X0,"avance"],["vigilance","Points de vigilance",X0+390,"vigilance"]].forEach(([c,s,x,ic])=>{Pic(ic,x,y-1,9.5);T(x+14,y+7,s,{f:"B",z:7.6});Ch(`pj__${r.id}__${c}`,x,y+11,380,hz,j[c],{m:1,bg:j[c]?WH:SAND,tip:s})});
    y+=11+hz+4}y=entete(y);const place=()=>Math.floor((558.5-y)/55);let cap=place(),n=0;if(!L1.length)T(44,y+16,"Aucun point.",{c:MUT});
    const suite=()=>{pied();nouv();Pic(r.id,X0,24,20);T(X0+28,42,r.nom,{f:"C",z:22});T(X1,42,"suite",{z:8,c:MUT,a:"r"});y=entete(52);cap=place();n=0};
    for(const[p,nv]of L1){if(n>=cap)suite();y=fiche(y,r,p,nv);n++}
    if(vierge&&P.length){if(n>=cap)suite();for(let i=1;i<=3&&n<cap;i++,n++)y=fiche(y,r,null,{t:"",i})}
    pied()}
  // ---- actions
  if(!QU){const A=[...actions].sort((a,b)=>(a.ordre||0)-(b.ordre||0)),N=18,tot=vierge?Math.max(N,Math.ceil((A.length+3)/N)*N):Math.max(1,A.length);
   for(let s=0;s<tot;s+=N){nouv();Pic("act",X0,30,22);T(X0+30,50,"Plan d'actions"+(s?", suite":""),{f:"C",z:25});T(X0,68,"Une action, un pilote, une date. Sans autre date, l'action est due le lundi suivant.",{z:8.5,c:MUT});let y=78;R(X0,y,X1-X0,17,NOIR);
     [[8,"N°"],[38,"Action"],[424,"Point"],[478,"Pilote","pilote"],[602,"Pour le","date"],[680,"Statut","statut"]].forEach(([x,t,ic])=>{if(ic)Pic(ic,X0+x-2,y+4.5,8,BL);T(X0+x+(ic?9:0),y+11.4,t,{f:"B",z:7.3,c:BL})});y+=17;const rh=(558-y)/N;
     for(let i=s;i<Math.min(s+N,tot);i++){const a=A[i],k=a?"ac__"+a.id:"an__"+(i+1),bg=a?WH:SAND;T(X0+8,y+rh/2+3,String(i+1).padStart(2,"0"),{f:"B",z:8});Ch(k+"__texte",X0+34,y+2.5,380,rh-5,a?.texte,{z:8.5,bg,tip:"Action"});Ch(k+"__point",X0+418,y+2.5,50,rh-5,a?.point,{z:7.8,bg,tip:"Point lié"});Li(k+"__pilote",X0+472,y+2.5,120,rh-5,a?.pilote,noms,{bg,tip:"Pilote",ed:1});Ch(k+"__echeance",X0+596,y+2.5,74,rh-5,dateFr(a?.echeance),{bg,tip:"Pour le (jj/mm/aaaa)"});Li(k+"__statut",X0+674,y+2.5,96,rh-5,a?(a.statut||"À faire"):"",ETATS_ACTION,{bg,tip:"Statut"});y+=rh;L(X0,y,X1,y)}
     pied()}}
  // ---- notes
  if(!CF&&!QU){nouv();Pic("notes",X0,30,22);T(X0+30,50,"Notes de la réunion",{f:"C",z:25});T(X0,68,"Questions diverses, commentaires, points à reporter.",{z:8.5,c:MUT});Ch("re__notes",X0,80,X1-X0,BAS-80,reunion.notes,{m:1,z:10,bg:SAND,tip:"Notes de la réunion"});pied()}
  pages.forEach((p,i)=>{if(i){pg=p;T((X0+X1)/2,579,`${i+1} / ${pages.length}`,{z:7,c:MUT,a:"c"})}});
  // ---- formulaire, écrit directement pour rester léger
  const polD=ctx.obj({Helv:He.ref,HeBo:Hb.ref});const N=s=>PDFName.of(s);await He.embed();await Hb.embed();
  const flux=(o,d)=>ctx.register(PDFRawStream.of(ctx.obj(d),Uint8Array.from(o,c=>c.charCodeAt(0))));const n2=v=>+v.toFixed(2);
  const ap=f=>{const w=f.r[2]-f.r[0],h=f.r[3]-f.r[1],fo=f.g?Hb:He,z=f.z;let li,y0,pas=0;if(f.m){li=couper(f.v,fo,z,w-4);pas=z*1.16;y0=h-2-z*.93}else{li=[f.v.replace(/\n/g," ")];y0=h/2-z*.35}
    let o=`/Tx BMC q 0 0 ${n2(w)} ${n2(h)} re W n BT /${f.g?"HeBo":"Helv"} ${z} Tf ${f.col} rg `,px=0,py=0;li.forEach((l,i)=>{const lw=fo.widthOfTextAtSize(l,z),x=f.q===2?w-2-lw:f.q===1?(w-lw)/2:2,y=y0-i*pas;if(y<-z)return;o+=`${n2(x-px)} ${n2(y-py)} Td ${hexa(l)} Tj `;px=x;py=y});
    return flux(o+"ET Q EMC",{Type:"XObject",Subtype:"Form",BBox:[0,0,n2(w),n2(h)],Resources:{Font:polD}})};
  const coche=(s,on)=>flux(on?`q 0.157 g 1.6 1.6 ${n2(s-3.2)} ${n2(s-3.2)} re f Q q 0.984 0.957 0.922 RG 1.3 w 1 J 1 j ${n2(s*.28)} ${n2(s*.5)} m ${n2(s*.44)} ${n2(s*.33)} l ${n2(s*.73)} ${n2(s*.68)} l S Q`:"q Q",{Type:"XObject",Subtype:"Form",BBox:[0,0,s,s],Resources:{}});
  const cer=(c,r,f)=>{const k=r*.5523,q=n2;return `${q(c+r)} ${q(c)} m ${q(c+r)} ${q(c+k)} ${q(c+k)} ${q(c+r)} ${q(c)} ${q(c+r)} c ${q(c-k)} ${q(c+r)} ${q(c-r)} ${q(c+k)} ${q(c-r)} ${q(c)} c ${q(c-r)} ${q(c-k)} ${q(c-k)} ${q(c-r)} ${q(c)} ${q(c-r)} c ${q(c+k)} ${q(c-r)} ${q(c+r)} ${q(c-k)} ${q(c+r)} ${q(c)} c ${f}`};
  const rond=on=>flux(on?`q 0.718 0.329 0.255 rg ${cer(5.5,5.1,"f")} Q q 1 g ${cer(5.5,1.7,"f")} Q`:"q Q",{Type:"XObject",Subtype:"Form",BBox:[0,0,11,11],Resources:{}});let rOn,rOff;
  const tops=[],parPage=new Map();let cOn,cOff,cS;const U=s=>PDFHexString.fromText(s);
  for(const f of champs){if(f.k==="rd"){rOn??=rond(1);rOff??=rond(0);const g=ctx.obj({Ff:1<<15});g.set(N("FT"),N("Btn"));g.set(N("T"),PDFString.of(f.n));g.set(N("TU"),U(f.tip));g.set(N("V"),N(f.v?"E"+f.v:"Off"));const gr=ctx.register(g),ks=f.rs.map((r,i)=>{const w=ctx.obj({Type:"Annot",Subtype:"Widget",F:4,Rect:r.map(n2)}),e="E"+(i+1);w.set(N("P"),f.pg.ref);w.set(N("Parent"),gr);w.set(N("AS"),N(f.v===i+1?e:"Off"));w.set(N("TU"),U(ETAPES[i]));w.set(N("MK"),ctx.obj({CA:PDFString.of("l")}));const nn=ctx.obj({});nn.set(N(e),rOn);nn.set(N("Off"),rOff);const a=ctx.obj({});a.set(N("N"),nn);w.set(N("AP"),a);const wr=ctx.register(w);if(!parPage.has(f.pg))parPage.set(f.pg,[]);parPage.get(f.pg).push(wr);return wr});g.set(N("Kids"),ctx.obj(ks));tops.push(gr);continue}
    const d=ctx.obj({Type:"Annot",Subtype:"Widget",F:4,Rect:f.r.map(n2)});d.set(N("P"),f.pg.ref);d.set(N("T"),PDFString.of(f.n));d.set(N("TU"),U(f.tip));
    if(f.k==="cb"){const s=n2(f.r[2]-f.r[0]);if(cS!==s){cS=s;cOn=coche(s,1);cOff=coche(s,0)}d.set(N("FT"),N("Btn"));d.set(N("V"),N(f.v?"Oui":"Off"));d.set(N("AS"),N(f.v?"Oui":"Off"));const nn=ctx.obj({});nn.set(N("Oui"),cOn);nn.set(N("Off"),cOff);const apd=ctx.obj({});apd.set(N("N"),nn);d.set(N("AP"),apd);d.set(N("MK"),ctx.obj({CA:PDFString.of("4")}))}
    else{d.set(N("DA"),PDFString.of(`/${f.g?"HeBo":"Helv"} ${f.z} Tf ${f.col} rg`));if(f.q)d.set(N("Q"),ctx.obj(f.q));if(f.k==="ch"){d.set(N("FT"),N("Ch"));d.set(N("Ff"),ctx.obj((1<<17)|(f.ed?1<<18:0)));d.set(N("Opt"),ctx.obj(f.o.map(U)))}else{d.set(N("FT"),N("Tx"));const ff=(f.m?1<<12:0)|(f.ro?1:0);if(ff)d.set(N("Ff"),ctx.obj(ff))}
      if(f.v){d.set(N("V"),U(f.v));const apd=ctx.obj({});apd.set(N("N"),ap(f));d.set(N("AP"),apd)}}
    const r=ctx.register(d);tops.push(r);if(!parPage.has(f.pg))parPage.set(f.pg,[]);parPage.get(f.pg).push(r)}
  for(const[p,l]of parPage){p.node.set(N("Annots"),ctx.obj(l));p.node.set(N("Tabs"),N("W"))}
  const af=ctx.obj({DR:{Font:polD}});af.set(N("Fields"),ctx.obj(tops));af.set(N("DA"),PDFString.of("/Helv 8 Tf 0 g"));doc.catalog.set(N("AcroForm"),ctx.register(af));
  // ---- passage en ASCII : chaque flux binaire est recodé en ASCII85
  const brut=await doc.save({useObjectStreams:false,updateFieldAppearances:false,addDefaultPage:false});
  const d2=await PDFDocument.load(brut,{updateMetadata:false});
  for(const[ref,o]of d2.context.enumerateIndirectObjects())if(o instanceof PDFRawStream){let bin=false;for(const c of o.contents)if(c>126||(c<32&&c!==10&&c!==13&&c!==9)){bin=true;break}
    if(!bin)continue;const t=a85(o.contents);const f0=o.dict.get(N("Filter")),A=d2.context.obj(["ASCII85Decode"]);if(f0){const l=f0.asArray?f0.asArray():[f0];l.forEach(x=>A.push(x))}const p0=o.dict.get(N("DecodeParms"));o.dict.set(N("Filter"),A);if(p0)o.dict.set(N("DecodeParms"),d2.context.obj([null,p0]));d2.context.assign(ref,PDFRawStream.of(o.dict,Uint8Array.from(t,c=>c.charCodeAt(0))))}
  const fin=await d2.save({useObjectStreams:false,updateFieldAppearances:false,addDefaultPage:false});
  for(let i=0;i<24;i++)if(fin[i]>126)fin[i]=65; // commentaire d'en-tête binaire, même longueur
  let ascii=true;for(const c of fin)if(c>126){ascii=false;break}
  return {octets:fin,ascii,base,pages:pages.length,champs:champs.length};
}
/** Relit un PDF rempli : {edition, valeurs:{nom:texte}} */
async function lire({PDFLib,octets}){
  const {PDFDocument,PDFName,PDFArray,PDFDict,PDFString,PDFHexString,PDFRef}=PDFLib;const d=await PDFDocument.load(octets,{ignoreEncryption:true,updateMetadata:false}),c=d.context,N=s=>PDFName.of(s);
  const af=c.lookup(d.catalog.get(N("AcroForm")));const val={};if(!af)return{edition:"",valeurs:val,vide:true};
  const txt=v=>v instanceof PDFString||v instanceof PDFHexString?v.decodeText():v instanceof PDFName?v.decodeText():v instanceof PDFArray?txt(c.lookup(v.get(0))):"";
  const marche=(r,pre)=>{const f=c.lookup(r);if(!(f instanceof PDFDict))return;const t=f.get(N("T"))?txt(c.lookup(f.get(N("T")))):"";const n=t?(pre?pre+"."+t:t):pre;const k=f.get(N("Kids"))&&c.lookup(f.get(N("Kids")));
    if(k instanceof PDFArray&&k.size()&&c.lookup(k.get(0))?.get?.(N("T"))){for(let i=0;i<k.size();i++)marche(k.get(i),n);return}
    const ft=f.get(N("FT"));let v=f.get(N("V"));v=v?txt(c.lookup(v)):"";if(ft===N("Btn")){const rd=(c.lookup(f.get(N("Ff")))?.asNumber?.()||0)&(1<<15);if(rd){if((!v||v==="Off")&&k)for(let i=0;i<k.size();i++){const a=c.lookup(c.lookup(k.get(i)).get(N("AS")));if(a&&txt(a)!=="Off")v=txt(a)}v=ETAPES[(/^E([1-7])$/.exec(v)||[])[1]-1]||""}else v=v&&v!=="Off"?"Oui":""}val[n]=v.replace(/\r\n?/g,"\n").replace(/\u00a0([?:;!»])/g," $1").replace(/«\u00a0/g,"« ").trimEnd()};
  const l=c.lookup(af.get(N("Fields")));for(let i=0;i<l.size();i++)marche(l.get(i),"");
  return{edition:val.edition||"",valeurs:val,vide:!Object.keys(val).some(n=>/^(pt|nv|pj|te|re|ac|an)__/.test(n))}}
const normer=s=>String(s??"").replace(/\r\n?/g,"\n").replace(/\u00a0([?:;!»])/g," $1").replace(/«\u00a0/g,"« ").trimEnd();
root.EDITION={generer,lire,net,normer};
})(typeof window!=="undefined"?window:globalThis);

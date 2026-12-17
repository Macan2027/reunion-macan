// Lien avec la base : données partagées en direct, connexion, présence. Aucun secret ici, la clé est publique et les droits sont vérifiés par la base.
(function(){
const URL_="https://zpaiezsrcqchudbgtgrb.supabase.co",CLE="sb_publishable_8vtyQP28M_3d4HYZ8F7d4g_dpXGh5Y4",DOM="@reunion.macan.invalid";
// session gardée seulement si la personne le demande ; sinon elle disparaît avec l'onglet
let garde=false;const mem=new Map(),ls=f=>{try{return f(localStorage)}catch{return null}};
const storage={getItem:k=>mem.get(k)??ls(l=>l.getItem(k)),setItem:(k,v)=>{mem.set(k,v);if(garde)ls(l=>l.setItem(k,v))},removeItem:k=>{mem.delete(k);ls(l=>l.removeItem(k))}};
const sb=supabase.createClient(URL_,CLE,{auth:{storage,storageKey:"macan-reunion",persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const err=e=>Object.assign(new Error(e.code==="42501"?"Vous n'avez pas le droit de modifier cet élément.":/fetch|network/i.test(e.message||"")?"Connexion internet interrompue. Réessayez.":e.message||"Une erreur est survenue."),{code:e.code==="42501"?"invalid_argument":e.code||"reseau"});
const T=()=>sb.from("documents"),ok=r=>{if(r.error)throw err(r.error);return r.data};
const snap=(c,d)=>({id:c.split("/")[1],exists:d!=null,data:()=>d??undefined,metadata:{fromCache:false,hasPendingWrites:false}});
// ---------- collections suivies
const suivies=new Map();let canal=null;
const pousser=c=>{const s=suivies.get(c);if(s?.pret)for(const a of[...s.ab])a.f([...s.docs].map(([k,d])=>snap(k,d.donnees)))};
async function lire(c){const s=suivies.get(c);if(!s)return;if(s.lit){s.encore=true;return}s.lit=true;try{do{s.encore=false;const l=[];for(let de=0;;de+=1000){const p=ok(await T().select("chemin,donnees,maj").eq("col",c).order("chemin").range(de,de+999));l.push(...p);if(p.length<1000)break}if(s.encore)continue;const n=new Map(l.map(r=>[r.chemin,{donnees:r.donnees,maj:r.maj}])),memes=s.pret&&n.size===s.docs.size&&[...n].every(([k,d])=>s.docs.get(k)?.maj===d.maj);s.docs=n;s.pret=true;if(!memes)pousser(c)}while(s.encore)}catch(e){if(!s.pret)for(const a of[...s.ab])a.e?.(e)}finally{s.lit=false}}
const toutLire=()=>{for(const c of suivies.keys())lire(c)};
function ecouter(){if(canal)return;canal=sb.channel("documents").on("postgres_changes",{event:"*",schema:"public",table:"documents"},p=>{const r=p.eventType==="DELETE"?p.old:p.new,c=(r?.chemin||"").split("/")[0],s=suivies.get(c);if(!s)return p.errors?.length?toutLire():undefined;if(s.lit)s.encore=true;
   if(p.eventType==="DELETE"){if(s.docs.delete(r.chemin))pousser(c);return}if(p.errors?.length||!r.donnees)return void lire(c);const a=s.docs.get(r.chemin);if(a&&Date.parse(a.maj)>Date.parse(r.maj))return;s.docs.set(r.chemin,{donnees:r.donnees,maj:r.maj});pousser(c)}).subscribe(e=>{if(e==="SUBSCRIBED")toutLire()})}
setInterval(()=>{if(!document.hidden&&suivies.size)toutLire()},30000);addEventListener("online",toutLire);document.addEventListener("visibilitychange",()=>{if(!document.hidden)toutLire()});
function suivre(c,f,e){let s=suivies.get(c);if(!s)suivies.set(c,s={docs:new Map(),ab:new Set(),pret:false});const a={f,e};s.ab.add(a);ecouter();if(s.pret)queueMicrotask(()=>s.ab.has(a)&&f([...s.docs].map(([k,d])=>snap(k,d.donnees))));else lire(c);return()=>{s.ab.delete(a);if(!s.ab.size&&suivies.get(c)===s)suivies.delete(c)}}
const doc=p=>{const c=p.split("/")[0];return{
  get:async()=>snap(p,ok(await T().select("donnees").eq("chemin",p).maybeSingle())?.donnees),
  // un point confidentiel neuf est ajouté sans relecture : son auteur n'a pas forcément le droit de le voir
  set:async d=>{if(c==="confidentiel"&&!site.confid)return void ok(await T().insert({chemin:p,donnees:d}));ok(await T().upsert({chemin:p,donnees:d,maj:new Date().toISOString()}))},
  update:async d=>{if(!ok(await sb.rpc("fusionner",{p_chemin:p,p_champs:d})))throw Object.assign(new Error("Cet élément a été supprimé entre-temps."),{code:"absent"})},
  delete:async()=>void ok(await T().delete().eq("chemin",p)),
  onSnapshot:(f,e)=>{let v;return suivre(c,l=>{const x=l.find(d=>c+"/"+d.id===p)||snap(p,null),j=JSON.stringify(x.data()??null);if(j!==v){v=j;f(x)}},e)}}};
const db={doc,collection:c=>({onSnapshot:(f,e)=>suivre(c,docs=>f({docs,metadata:{fromCache:false}}),e),get:async()=>({docs:ok(await T().select("chemin,donnees").eq("col",c)).map(r=>snap(r.chemin,r.donnees))})})};
// ---------- connexion
const FR={"Ce lien d'activation a deja servi ou n'est pas valable.":"Ce lien d'activation a déjà servi ou n'est pas valable.","Ce lien d'activation a deja servi.":"Ce lien d'activation a déjà servi.","Acces retire.":"Votre accès a été retiré.","Seule la direction peut retirer un acces.":"Seule la direction peut retirer un accès.","Vous n'avez pas le droit de changer cet acces.":"Vous n'avez pas le droit de changer cet accès.","Cet identifiant est deja pris.":"Cet identifiant est déjà pris.","Demande incomplete.":"Demande incomplète.","Le serveur n'a pas pu terminer. Reessayez.":"Le serveur n'a pas pu terminer. Réessayez."};
async function appel(action,x={}){const s=(await sb.auth.getSession()).data.session;let r;try{r=await fetch(URL_+"/functions/v1/acces",{method:"POST",headers:{"content-type":"application/json",apikey:CLE,...(s?{authorization:"Bearer "+s.access_token}:{})},body:JSON.stringify({action,...x})})}catch{throw new Error("Connexion internet interrompue. Réessayez.")}const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(FR[j.erreur]||j.erreur||"Le serveur n'a pas pu répondre. Réessayez.");return j}
const site={confid:false,
  async entrer(login,mdp,g){garde=!!g;const r=await sb.auth.signInWithPassword({email:login+DOM,password:mdp});if(r.error){if(r.error.status===400)return null;if(r.error.status===429)throw new Error("Trop d'essais. Attendez quelques minutes.");throw err(r.error)}await sb.realtime.setAuth();const l=ok(await T().select("chemin,donnees").eq("col","acces")),a=l.find(x=>x.donnees.login===login);return a?{id:a.chemin.split("/")[1],doc:a.donnees,tous:Object.fromEntries(l.map(x=>[x.chemin.split("/")[1],x.donnees]))}:null},
  async reprendre(){const s=(await sb.auth.getSession()).data.session;if(!s)return null;garde=true;await sb.realtime.setAuth();const l=ok(await T().select("chemin,donnees").eq("col","acces"));return Object.fromEntries(l.map(x=>[x.chemin.split("/")[1],x.donnees]))},
  async sortir(){suivies.clear();if(canal){await sb.removeChannel(canal);canal=null}if(salle){await sb.removeChannel(salle);salle=null}site.confid=false;garde=false;await sb.auth.signOut({scope:"local"}).catch(()=>{});mem.clear();ls(l=>l.removeItem("macan-reunion"))},
  appel};
// ---------- qui écrit où
let salle=null,cb=null,etat=null;const moi=Math.random().toString(36).slice(2);const pairs=()=>salle?Object.entries(salle.presenceState()).filter(([k])=>k!==moi).map(([,v])=>({isMe:false,kind:"viewer",presence:v[v.length-1]||{}})):[];
function ouvrirSalle(){if(salle)return;salle=sb.channel("salle",{config:{private:true,presence:{key:moi}}}).on("presence",{event:"sync"},()=>cb?.({peers:pairs()})).subscribe(e=>{if(e==="SUBSCRIBED"&&etat)salle.track(etat)})}
site.ouvrirSalle=ouvrirSalle;
const room={presence:async p=>{etat=p;if(salle?.state==="joined")await salle.track(p)},peers:pairs,onPeers:f=>{cb=f}};
const user={id:async()=>"",isOwner:async()=>false,can:async()=>true,profiles:async()=>({})};
const downloads={save:async({filename,data})=>{const u=URL.createObjectURL(data),a=document.createElement("a");a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
window.claude={use:async n=>({db,user,downloads,room,site})[n]??null};
})();

// Accès par personne et protection des points confidentiels.
// Le mot de passe n'est jamais enregistré. Il sert à ouvrir une enveloppe chiffrée propre à chaque personne.
// Les points confidentiels sont chiffrés avec une clé publique ; la clé qui les ouvre n'est que dans l'enveloppe des trois personnes autorisées.
(function(root){
const sub=root.crypto?.subtle,te=new TextEncoder(),td=new TextDecoder(),ITER=600000;
const b64=u=>{const b=new Uint8Array(u);let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const deb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),alea=n=>crypto.getRandomValues(new Uint8Array(n));
const identifiant=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9.]+/g,"");
const propre=s=>String(s||"").trim().normalize("NFKC");
// mot de passe provisoire : 12 signes sans lettres ambiguës
function motDePasse(){const A="abcdefghjkmnpqrstuvwxyz23456789";let o="";while(o.length<12)for(const n of alea(24))if(n<A.length*8&&o.length<12)o+=A[n%A.length];return o.match(/.{4}/g).join("-")}
const cleMdp=async(mp,sel,iter)=>sub.deriveKey({name:"PBKDF2",salt:sel,iterations:iter,hash:"SHA-256"},await sub.importKey("raw",te.encode(propre(mp)),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
/** Enveloppe d'une personne : {login,sel,iter,iv,ct,prov,kid,le} */
async function sceller(pid,login,mp,kid,priv,prov){const sel=alea(16),iv=alea(12),k=await cleMdp(mp,sel,ITER);
  const ct=await sub.encrypt({name:"AES-GCM",iv,additionalData:te.encode("acces/"+pid)},k,te.encode(JSON.stringify({id:pid,kid,priv:priv||null})));
  return{login,sel:b64(sel),iter:ITER,iv:b64(iv),ct:b64(ct),prov:!!prov,kid,le:Date.now()}}
/** Ouvre l'enveloppe : {id,kid,priv} ou null si le mot de passe est faux */
async function ouvrir(pid,d,mp){try{const k=await cleMdp(mp,deb(d.sel),d.iter);return JSON.parse(td.decode(await sub.decrypt({name:"AES-GCM",iv:deb(d.iv),additionalData:te.encode("acces/"+pid)},k,deb(d.ct))))}catch{return null}}
async function nouveauCoffre(){const p=await sub.generateKey({name:"RSA-OAEP",modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
  return{pub:b64(await sub.exportKey("spki",p.publicKey)),priv:b64(await sub.exportKey("pkcs8",p.privateKey)),kid:b64(alea(6)).replace(/\W/g,"x")}}
const clePub=s=>sub.importKey("spki",deb(s),{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
const clePriv=s=>sub.importKey("pkcs8",deb(s),{name:"RSA-OAEP",hash:"SHA-256"},false,["decrypt"]);
// une clé par document, un chiffrement par champ : deux personnes peuvent modifier deux champs en même temps
async function cleDoc(pub){const brut=alea(32);return{k:b64(await sub.encrypt({name:"RSA-OAEP"},pub,brut)),aes:await sub.importKey("raw",brut,"AES-GCM",false,["encrypt","decrypt"])}}
const ouvrirCleDoc=async(priv,k)=>sub.importKey("raw",await sub.decrypt({name:"RSA-OAEP"},priv,deb(k)),"AES-GCM",false,["encrypt","decrypt"]);
async function chiffrer(aes,ou,v){const iv=alea(12);return b64(iv)+"."+b64(await sub.encrypt({name:"AES-GCM",iv,additionalData:te.encode(ou)},aes,te.encode(JSON.stringify(v??null))))}
async function dechiffrer(aes,ou,s){const[a,b]=s.split(".");return JSON.parse(td.decode(await sub.decrypt({name:"AES-GCM",iv:deb(a),additionalData:te.encode(ou)},aes,deb(b))))}
// session gardée sur l'ordinateur, sans le mot de passe et avec une clé non exportable
const base=()=>new Promise((o,n)=>{const r=indexedDB.open("macan-reunion",1);r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onsuccess=()=>o(r.result);r.onerror=()=>n(r.error)});
const op=async(m,f)=>{const d=await base();return new Promise((o,n)=>{const t=d.transaction("s",m),r=f(t.objectStore("s"));t.oncomplete=()=>{d.close();o(r.result)};t.onerror=()=>{d.close();n(t.error)}})};
const session={lire:()=>op("readonly",s=>s.get("session")).catch(()=>null),garder:v=>op("readwrite",s=>s.put(v,"session")).catch(()=>{}),oublier:()=>op("readwrite",s=>s.delete("session")).catch(()=>{})};
root.ACCES={possible:!!sub,identifiant,motDePasse,sceller,ouvrir,nouveauCoffre,clePub,clePriv,cleDoc,ouvrirCleDoc,chiffrer,dechiffrer,session};
})(typeof window!=="undefined"?window:globalThis);

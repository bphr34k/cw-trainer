/* CW Trainer: core
   Morse tables, text helpers, persisted state (S), and the tab registry. Load first. */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MORSE={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.','0':'-----','.':'.-.-.-',',':'--..--','?':'..--..','/':'-..-.','+':'.-.-.','=':'-...-','*':'...-.-','&':'.-...','~':'-...-.-','(':'-.--.','^':'........'};
const REV=Object.fromEntries(Object.entries(MORSE).map(([k,v])=>[v,k]));
const PRO={'+':'AR','=':'BT','*':'SK','&':'AS','~':'BK','(':'KN','^':'HH'};
const IAMBIC='CYQKRFL.+*&(';
const pretty=s=>[...s].map(c=>PRO[c]?`<span class="ps">${PRO[c]}</span>`:esc(c)).join('');
const sounds=c=>{const p=MORSE[c]||'';return [...p].map((e,i)=>e==='-'?'dah':(i===p.length-1?'dit':'di')).join('')};
const norm=s=>String(s).toUpperCase().replace(/<(AR|BT|SK|AS|BK|KN|HH)>/g,(m,p)=>Object.keys(PRO).find(k=>PRO[k]===p)).replace(/\s+/g,' ').trim();
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]};


/* ---------- state ---------- */
const KEY='cwtrainer.v1';
const DEF={set:{wpm:20,eff:15,kwpm:20,tone:600,vol:.5,mode:'B',swap:false,ditKey:'',dahKey:'',grace:0,sidetone:true,charPass:90,wordPass:70,charN:50,wordN:20,grpSize:4,grpMin:2,wordMin:2,charReps:10},prog:{},cstat:{}};
let S;try{S=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){S={}}
S={set:{...DEF.set,...(S.set||{})},prog:S.prog||{},cstat:S.cstat||{},warm:S.warm||'',conf:S.conf||{},rz:S.rz||{best:0,peak:0,runs:[]}};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const P=n=>S.prog[n]||(S.prog[n]={char:0,word:0,m:false});
const mastered=n=>!!(S.prog[n]&&S.prog[n].m);
const unlocked=n=>true; /* all sessions stay open (same as the MCT3 keyer); mastery is still tracked */
const topMastered=()=>{let m=0;for(const l of L)if(mastered(l.n))m=l.n;else break;return m};
const curSession=()=>{if(!mastered(0))return 0;for(const l of L)if(!mastered(l.n))return l.n;return 8}; /* first session not yet mastered */


/* ---------- tab registry ----------
   A view is a function returning HTML for <main>; bind handlers in a setTimeout.
   Register a nav tab with tab(id,label,order). Routes: #id  (and #lesson-N). */
const V={};const TABS=[];
const tab=(id,label,order=50)=>TABS.push({id,label,order});

/* CW Trainer: QSO generator
   Builds ragchews and contest exchanges from common on-air patterns (optional segments,
   synonyms, repeats, order) instead of fixed scripts, and can add realistic missends:
   the operator sends a wrong character, sends the error prosign (8 dits, HH), then resends the word.
   Each item is {play, ans}: play is what gets sent; ans is the clean text the copier should write. */
const rnd=a=>a[Math.random()*a.length|0];
const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const opt=(p,s)=>Math.random()<p?s:'';
const sp=(...a)=>a.join(' ').replace(/\s+/g,' ').trim();
const two=(x,p=.6)=>Math.random()<p?`${x} ${x}`:x;

/* ---------- call signs ---------- */
const PFX_US='K W N AA AB AC AD AE AF AG AI AJ AK KA KB KC KD KE KF KG KI KJ KK KM KN KO KQ KW WA WB WD WQ'.split(' ');
const PFX_DX='G M 2E DL DK DJ F EA I IK IZ ON PA OH SM LA OZ SP OK OM HA YO LZ 9A S5 OE HB9 EI GM GW CT UA RA UR JA JH JR VE VA VK ZL ZS PY LU CE XE KP4 KH6 KL7 4X SV TA'.split(' ');
const ltrs=n=>Array.from({length:n},()=>String.fromCharCode(65+Math.random()*26|0)).join('');
const usCall=()=>{const p=rnd(PFX_US);return p+(Math.random()*10|0)+ltrs(p.length===1?2+(Math.random()*2|0):1+(Math.random()*3|0))};
function rcall(){let c;
  if(Math.random()<.55)c=usCall();
  else{const p=rnd(PFX_DX);c=p+(p.length===3&&/\d$/.test(p)?'':(Math.random()*10|0))+ltrs(2+(Math.random()*2|0))}
  const r=Math.random();if(r<.05)c+='/P';else if(r<.08)c+='/M';else if(r<.11)c+='/'+(Math.random()*10|0);return c}

/* ---------- vocabulary ---------- */
const QV={
 names:'BOB JIM TOM ANN SUE RAY DON KEN JOE PAT AL BILL MARY ED DAVE MIKE JOHN STEVE GARY RICK DAN JEFF MARK CHUCK HANK LIZ KAREN JUDY RON BRAD SAM'.split(' '),
 qth:'AUSTIN TX|ROUND ROCK TX|DALLAS TX|DENVER CO|TULSA OK|RENO NV|SALEM OR|DAYTON OH|MACON GA|BOISE ID|MESA AZ|NASHVILLE TN|OMAHA NE|BANGOR ME|FARGO ND|ERIE PA'.split('|'),
 st:'TX OK LA AR NM CO KS MO NE IA MN WI IL IN OH MI KY TN AL MS GA FL SC NC VA WV MD PA NJ NY CT MA VT NH ME AZ UT NV CA OR WA ID MT WY SD ND ON QC BC AB'.split(' '),
 sec:'STX NTX WTX OK LA AR NM CO KS MO IA MN WI IL IN OH MI KY TN AL MS GA NFL SFL WCF SC NC VA WV MDC EPA WPA NNJ SNJ NLI ENY WNY CT RI EMA WMA VT NH ME AZ UT NV SV EB LAX SDG ORG WWA EWA OR ID MT WY SD ND ONS ONE BC AB'.split(' '),
 rig:'IC 7300|IC 7610|K3|K4|FT 991|FT DX10|TS 590|KX2|KX3|IC 705|FLEX 6600'.split('|'),
 ant:'DIPOLE|VERTICAL|3 EL YAGI|EFHW|HEXBEAM|G5RV|OCF DIPOLE|LOOP'.split('|'),
 wx:'SUNNY|CLDY|RAIN|WINDY|CLEAR|FOGGY|SNOW|HOT ES HUMID'.split('|')};
const rst=()=>`5${rnd([5,6,7,7,8,9,9,9])}9`;
const greet=()=>{const h=new Date().getHours();return h<12?'GM':h<18?'GA':'GE'};

/* ---------- ragchew: one QSO as a list of overs ---------- */
function ragchew(){const a=rcall(),b=rcall(),na=rnd(QV.names),nb=rnd(QV.names),qa=rnd(QV.qth),qb=rnd(QV.qth);
  const o=[];
  if(Math.random()<.6)o.push(sp(rnd(['CQ CQ CQ','CQ CQ']),'DE',two(a,.9),opt(.5,a),'K'));
  o.push(sp(a,'DE',two(b,.8),'K'));
  o.push(sp(b,'DE',a,'=',greet(),rnd(['ES TNX FER CALL','TNX FER CALL','TU FER CALL','TNX FER CALL']),'=',
    'UR RST',two(rst(),.8),'=',rnd(['QTH','QTH IS','QTH HR IS']),two(qa,.5),'=',rnd(['NAME','NAME IS','OP IS','NAME HR IS']),two(na,.8),'=',
    rnd(['HW CPY?','HW?','SO HW CPY?','HW CPY OM?']),'+',b,'DE',a,'K'));
  o.push(sp(a,'DE',b,'= R R',opt(.5,'FB'),na,rnd(['TNX FER RPT','TNX FER NICE RPT','TU FER RPT','GUD TO MEET U']),'=',
    'UR RST',two(rst(),.8),'=','QTH',two(qb,.5),'=','NAME',two(nb,.8),'=',
    opt(.6,`RIG ${rnd(QV.rig)} ${opt(.5,`PWR ${rnd([5,10,50,100,100,500])}W`)} =`),opt(.5,`ANT ${rnd(QV.ant)} =`),
    opt(.4,`WX ${rnd(QV.wx)} ${ri(20,98)}F =`),rnd(['HW?','HW CPY?','BK']),'+',a,'DE',b,'K'));
  if(Math.random()<.5)o.push(sp(b,'DE',a,'= R R FB',nb,'=',opt(.7,`RIG HR ${rnd(QV.rig)} ES ANT ${rnd(QV.ant)} =`),
    opt(.5,`WX ${rnd(QV.wx)} TEMP ${ri(20,98)}F =`),opt(.3,`AGE HR ${ri(16,88)} =`),
    rnd(['TNX FER FB QSO','TNX FER QSO','TU FER QSO']),nb,opt(.6,'ES HPE CUAGN'),'= 73 *',b,'DE',a));
  else o.push(sp(rnd(['TNX FER QSO','TU FER QSO','TNX FER FB QSO']),nb,opt(.6,'HPE CUAGN'),'= 73 *',b,'DE',a));
  o.push(sp(rnd(['TU','R TU','FB']),na,rnd(['73 GL','73 ES GD DX','73']),'*',a,'DE',b,opt(.5,'E E')));
  return o}

/* ---------- contest / activation exchanges: one QSO each ---------- */
const QC={
 cwt:()=>{const a=usCall(),b=rcall(),x=()=>Math.random()<.75?String(ri(1,4200)):rnd(QV.st);
   return [sp('CQ CWT',a),two(b,.3),sp(b,rnd(QV.names),x()),sp(opt(.5,'TU'),rnd(QV.names),x()),sp('TU',a)]},
 sst:()=>{const a=usCall(),b=usCall(),nb=rnd(QV.names);
   return [sp('CQ SST',a),b,sp(b,greet(),rnd(QV.names),rnd(QV.st)),sp(greet(),opt(.6,'TNX'),nb,rnd(QV.st)),sp('TU',nb,opt(.6,'73'),a)]},
 pota:()=>{const a=usCall(),b=rcall();
   return [sp('CQ POTA',opt(.5,'CQ POTA'),'DE',a,'K'),two(b,.3),sp(b,greet(),'UR 5NN',two(rnd(QV.st),.8),opt(.5,'BK')),sp(opt(.5,'BK'),rnd(['TU','R R TU']),'UR 5NN',two(rnd(QV.st),.8),'73'),sp('TU 73',opt(.6,'E E'))]},
 fd:()=>{const a=usCall(),b=usCall(),cls=()=>ri(1,6)+rnd('AAADDEFFB');
   return [sp('CQ FD',a),b,sp(b,cls(),rnd(QV.sec)),sp(opt(.5,'TU'),cls(),rnd(QV.sec)),sp('TU',a,'FD')]}};

/* ---------- missends ---------- */
/* characters one element away (one element flipped, or one added/dropped at the end) */
const NEAR=c=>{const m=MORSE[c];if(!m)return null;const out=[];
  for(const[k,v]of Object.entries(MORSE)){if(k===c||!/[A-Z0-9]/.test(k))continue;
    if(v.length===m.length&&[...v].filter((x,i)=>x!==m[i]).length===1)out.push(k);
    else if(Math.abs(v.length-m.length)===1&&(v.startsWith(m)||m.startsWith(v)))out.push(k)}
  return out.length?rnd(out):null};
function missend(text,p){const w=text.split(' ');if(Math.random()>=p)return{play:text,ans:text};
  const idx=w.map((x,i)=>/^[A-Z0-9/]{2,}$/.test(x)?i:-1).filter(i=>i>=0);if(!idx.length)return{play:text,ans:text};
  const i=rnd(idx),word=w[i],j=ri(0,word.length-1),bad=NEAR(word[j]);if(!bad)return{play:text,ans:text};
  const wrong=Math.random()<.7?word.slice(0,j)+bad:word.slice(0,j)+bad+word.slice(j+1); // most ops catch it right away
  return{play:[...w.slice(0,i),wrong,'^',...w.slice(i)].join(' '),ans:text}}

const QSO={kinds:{qso:'QSO: ragchew',cwt:'Contest: CWT',sst:'Contest: SST',pota:'POTA activation',fd:'Field Day'},
  make(kind,p=0){const raw=kind==='qso'?ragchew():Array.from({length:3},QC[kind]).flat();return raw.map(t=>missend(t,p))}};

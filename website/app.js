'use strict';
{
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=2)=>v==null||!isFinite(v)?'–':Number(v).toLocaleString('en-IN',{maximumFractionDigits:d,minimumFractionDigits:d});
const pf=p=>!isFinite(p)?'–':p<1e-4?'< 0.0001':p.toFixed(4);
const pct=v=>fmt(v*100,1)+'%';
const tip=$('#tip');

/* ---------- statistics ---------- */
const sum=a=>{let s=0;for(const x of a)s+=x;return s},mean=a=>a.length?sum(a)/a.length:NaN;
const variance=a=>{const m=mean(a);let s=0;for(const x of a)s+=(x-m)**2;return s/(a.length-1)},sd=a=>Math.sqrt(variance(a));
const quant=(a,q)=>{if(!a.length)return NaN;const s=Float64Array.from(a).sort(),i=(s.length-1)*q,lo=Math.floor(i);return s[lo]+(s[Math.min(lo+1,s.length-1)]-s[lo])*(i-lo)};
function lgamma(x){const c=[76.18009172947146,-86.50532032941677,24.01409824083091,-1.231739572450155,0.1208650973866179e-2,-0.5395239384953e-5];let y=x,t=x+5.5;t-=(x+0.5)*Math.log(t);let s=1.000000000190015;for(const k of c)s+=k/++y;return -t+Math.log(2.5066282746310005*s/x)}
function betacf(a,b,x){const FP=1e-300;const qab=a+b,qap=a+1,qam=a-1;let c=1,d=1-qab*x/qap;if(Math.abs(d)<FP)d=FP;d=1/d;let h=d;
 for(let m=1;m<=400;m++){const m2=2*m;let aa=m*(b-m)*x/((qam+m2)*(a+m2));d=1+aa*d;if(Math.abs(d)<FP)d=FP;c=1+aa/c;if(Math.abs(c)<FP)c=FP;d=1/d;h*=d*c;
  aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));d=1+aa*d;if(Math.abs(d)<FP)d=FP;c=1+aa/c;if(Math.abs(c)<FP)c=FP;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-14)break}return h}
function ibeta(x,a,b){if(x<=0)return 0;if(x>=1)return 1;const bt=Math.exp(lgamma(a+b)-lgamma(a)-lgamma(b)+a*Math.log(x)+b*Math.log(1-x));return x<(a+1)/(a+b+2)?bt*betacf(a,b,x)/a:1-bt*betacf(b,a,1-x)/b}
function gammq(a,x){if(x<=0)return 1;if(x<a+1){let ap=a,s=1/a,del=s;for(let n=0;n<1000;n++){ap++;del*=x/ap;s+=del;if(Math.abs(del)<Math.abs(s)*3e-14)break}return 1-s*Math.exp(-x+a*Math.log(x)-lgamma(a))}
 let b=x+1-a,c=1e300,d=1/b,h=d;for(let i=1;i<1000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<1e-300)d=1e-300;c=b+an/c;if(Math.abs(c)<1e-300)c=1e-300;d=1/d;const del=d*c;h*=del;if(Math.abs(del-1)<3e-14)break}return Math.exp(-x+a*Math.log(x)-lgamma(a))*h}
const T={sf2:(t,df)=>ibeta(df/(df+t*t),df/2,.5),pdf:(x,df)=>Math.exp(lgamma((df+1)/2)-lgamma(df/2)-.5*Math.log(df*Math.PI)-(df+1)/2*Math.log(1+x*x/df))};
const F={sf:(f,a,b)=>f<=0?1:ibeta(b/(b+a*f),b/2,a/2),pdf:(x,a,b)=>x<=0?0:Math.exp(.5*a*Math.log(a*x)+.5*b*Math.log(b)-.5*(a+b)*Math.log(a*x+b)-Math.log(x)-(lgamma(a/2)+lgamma(b/2)-lgamma((a+b)/2)))};
const X2={sf:(x,k)=>gammq(k/2,x/2),pdf:(x,k)=>x<=0?0:Math.exp((k/2-1)*Math.log(x)-x/2-k/2*Math.log(2)-lgamma(k/2))};
function invSf(sf,alpha){let lo=0,hi=1;while(sf(hi)>alpha&&hi<1e7)hi*=2;for(let i=0;i<80;i++){const m=(lo+hi)/2;sf(m)>alpha?lo=m:hi=m}return (lo+hi)/2}
const tcrit=(df,a)=>invSf(x=>T.sf2(x,df),a);
function linreg(x,y){const n=x.length,mx=mean(x),my=mean(y);let sxx=0,sxy=0,syy=0;for(let i=0;i<n;i++){const dx=x[i]-mx,dy=y[i]-my;sxx+=dx*dx;sxy+=dx*dy;syy+=dy*dy}
 const b=sxy/sxx,a=my-b*mx,r=sxy/Math.sqrt(sxx*syy),sse=Math.max(syy-b*sxy,0),se=Math.sqrt(sse/(n-2)/sxx);return {a,b,r,se,n,r2:r*r}}
function invert(M){const n=M.length,A=M.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];const v=A[c][c];if(Math.abs(v)<1e-10)throw Error('singular');
 for(let j=0;j<2*n;j++)A[c][j]/=v;for(let r=0;r<n;r++)if(r!==c){const f=A[r][c];if(f)for(let j=0;j<2*n;j++)A[r][j]-=f*A[c][j]}}return A.map(r=>r.slice(n))}
function ols(X,y){const n=y.length,k=X[0].length,A=Array.from({length:k},()=>Array(k).fill(0)),bv=Array(k).fill(0);
 for(let i=0;i<n;i++){const r=X[i];for(let a=0;a<k;a++){bv[a]+=r[a]*y[i];for(let c=0;c<k;c++)A[a][c]+=r[a]*r[c]}}
 const inv=invert(A),beta=inv.map(row=>row.reduce((s,v,j)=>s+v*bv[j],0)),my=mean(y);let sse=0,sst=0;const res=[];
 for(let i=0;i<n;i++){let f=0;for(let j=0;j<k;j++)f+=X[i][j]*beta[j];res.push(y[i]-f);sse+=(y[i]-f)**2;sst+=(y[i]-my)**2}
 const s2=sse/(n-k);return {beta,se:inv.map((r,i)=>Math.sqrt(s2*r[i])),r2:1-sse/sst,res,n,k,s:Math.sqrt(s2)}}
const poisPmf=(k,l)=>Math.exp(-l+k*Math.log(l)-lgamma(k+1));

/* ---------- charts ---------- */
function niceTicks(a,b,n=5){if(!(b>a)){a-=1;b+=1}const s0=(b-a)/n,mag=10**Math.floor(Math.log10(s0)),e=s0/mag,st=(e>=7.5?10:e>=3.5?5:e>=1.5?2:1)*mag,t=[];for(let v=Math.ceil(a/st)*st;v<=b+st*1e-9;v+=st)t.push(+v.toFixed(10));return t}
function frame(W,H,xd,yd,o={}){const m={l:o.l??44,r:o.r??12,t:o.t??12,b:o.b??26};
 const sx=v=>m.l+(v-xd[0])/((xd[1]-xd[0])||1)*(W-m.l-m.r),sy=v=>H-m.b-(v-yd[0])/((yd[1]-yd[0])||1)*(H-m.t-m.b);let s='';
 for(const v of niceTicks(yd[0],yd[1],o.yn||4)){if(v<yd[0]-1e-9||v>yd[1]+1e-9)continue;s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${sy(v)}" y2="${sy(v)}" class="grid"/><text x="${m.l-6}" y="${sy(v)+4}" text-anchor="end">${(o.yf||String)(v)}</text>`}
 const xt=o.xticks||niceTicks(xd[0],xd[1],Math.max(2,Math.floor(W/90))).filter(v=>v>=xd[0]-1e-9&&v<=xd[1]+1e-9).map(v=>[v,(o.xf||String)(v)]);
 for(const [v,l] of xt)s+=`<text x="${sx(v)}" y="${H-m.b+17}" text-anchor="middle">${esc(l)}</text>`;
 s+=`<line x1="${m.l}" x2="${W-m.r}" y1="${H-m.b}" y2="${H-m.b}" class="axis"/>`;return {sx,sy,s,m}}
function render(el){const W=el.clientWidth,H=el.clientHeight;if(W<20||!el._fn)return;el._hover=null;el.innerHTML=`<svg viewBox="0 0 ${W} ${H}">${el._fn(W,H,el)}</svg>`}
function plot(target,fn){const el=typeof target==='string'?document.getElementById(target):target;if(!el)return;el._fn=fn;
 if(!el._ro){el._ro=new ResizeObserver(()=>render(el));el._ro.observe(el);
  el.addEventListener('pointermove',e=>{const h=el._hover;if(!h)return;const r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let bi=-1,bd=1e9;
   h.pts.forEach((p,i)=>{const d=h.xonly?Math.abs(p[0]-x):Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;bi=i}});if(bi<0||(!h.xonly&&bd>30)){tip.style.opacity=0;return}
   const g=el.querySelector('.guide');if(g&&h.xonly){g.setAttribute('x1',h.pts[bi][0]);g.setAttribute('x2',h.pts[bi][0]);g.style.opacity=.6}
   tip.innerHTML=h.html(bi);tip.style.opacity=1;const tw=tip.offsetWidth;let lx=e.clientX+14;if(lx+tw>innerWidth-8)lx=e.clientX-tw-14;tip.style.left=lx+'px';tip.style.top=(e.clientY+12)+'px'});
  el.addEventListener('pointerleave',()=>{tip.style.opacity=0;const g=el.querySelector('.guide');if(g)g.style.opacity=0})}
 render(el)}
const pathOf=(pts,gap)=>pts.map((p,i)=>(i&&(gap==null||p[2]-pts[i-1][2]<=gap)?'L':'M')+p[0].toFixed(1)+','+p[1].toFixed(1)).join('');
function groupBars(id,labels,A,B,o={}){plot(id,(W,H,el)=>{const ym=Math.max(...A,...B)*1.1||1,f=frame(W,H,[0,labels.length],[0,ym],{yf:o.yf||(v=>v),xticks:labels.map((l,i)=>[i+.5,l])});
 const bw=(f.sx(1)-f.sx(0))*.38;let s=f.s;labels.forEach((_,i)=>{const c=f.sx(i+.5);s+=`<rect x="${c-bw}" y="${f.sy(A[i])}" width="${bw}" height="${f.sy(0)-f.sy(A[i])}" fill="var(--a)"/><rect x="${c}" y="${f.sy(B[i])}" width="${bw}" height="${f.sy(0)-f.sy(B[i])}" fill="var(--b)" opacity=".85"/>`});
 el._hover={xonly:1,pts:labels.map((_,i)=>[f.sx(i+.5),0]),html:i=>`<b>${esc(labels[i])}</b><br>${o.an||'Observed'}: ${o.vf?o.vf(A[i]):fmt(A[i],0)}<br>${o.bn||'Expected'}: ${o.vf?o.vf(B[i]):fmt(B[i],0)}`};return s})}

/* ---------- data ---------- */
const SEASONS=['Winter','Summer','Monsoon','Post-monsoon'],DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const seasonOf=m=>m===12||m<=2?'Winter':m<=6?'Summer':m<=9?'Monsoon':'Post-monsoon';
const T0=Date.UTC(2019,4,1),dn=d=>(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))-T0)/864e5;
const monthName=ym=>new Date(Date.UTC(+ym.slice(0,4),+ym.slice(5,7)-1,1)).toLocaleString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const dateName=d=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
let DAYS=[],SURVEY=[],PROFILE=[],OUT=[],MONTHS=[],METERS=[],ROWS=[],BCAP=1e9;const MCITY={};
const S={city:'All',seasons:new Set(SEASONS),from:'',to:'',meter:'All',lock:false,smooth:true,alpha:.05,test:'weekend',anovaBy:'season',regX:'cdd',base:24,chiPair:'income-ac',chiState:'All',
 fc:{t:32,rh:60,ghi:5.5,kw:1,wk:false},sv:{metric:'bill',area:'all',sort:'value',state:''},ct:{gaps:false},dt:{q:'',sort:'date',dir:1,page:0}};
const KEY='pas-live-v1';
function save(){try{localStorage.setItem(KEY,JSON.stringify({...S,seasons:[...S.seasons]}))}catch(e){}}
function restore(){try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o)Object.assign(S,o,{seasons:new Set((o.seasons||SEASONS).filter(s=>SEASONS.includes(s)))});if(!S.seasons.size)S.seasons=new Set(SEASONS)}catch(e){S.seasons=new Set(SEASONS)}
 if(!MONTHS.includes(S.from))S.from=MONTHS[0];if(!MONTHS.includes(S.to))S.to=MONTHS.at(-1);if(S.meter!=='All'&&!METERS.includes(S.meter))S.meter='All'}

async function fetchText(u,prog){const r=await fetch(u);if(!r.ok)throw Error(u+': HTTP '+r.status);if(!r.body)return r.text();const rd=r.body.getReader(),parts=[];let n=0;
 for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;prog(n)}const all=new Uint8Array(n);let o=0;for(const p of parts){all.set(p,o);o+=p.length}return new TextDecoder().decode(all)}
function csv(t){const L=t.trim().split(/\r?\n/),h=L[0].split(',');return L.slice(1).map(l=>{const v=l.split(','),o={};h.forEach((k,i)=>{const x=v[i];o[k]=x===''||x==null?null:isNaN(x)?x:+x});return o})}

function sel(o={}){const c=o.city??S.city,m=o.meter??S.meter;return DAYS.filter(r=>(c==='All'||r.city===c)&&S.seasons.has(r.season)&&r.ym>=S.from&&r.ym<=S.to&&(m==='All'||r.meter===m)&&!(S.lock&&r.lock))}
function cityDays(R){const by=new Map();for(const r of R){const k=r.city+'|'+r.date;let o=by.get(k);if(!o)by.set(k,o={key:k,city:r.city,date:r.date,dn:r.dn,wk:r.wk,k:0,n:0,t:r.tmean,rh:r.rh,ghi:r.ghi});o.k+=r.kwh;o.n++}
 return [...by.values()].filter(o=>o.t!=null).map(o=>(o.kwh=o.k/o.n,o))}
const selName=()=>S.meter!=='All'?`Home ${S.meter} (${MCITY[S.meter]})`:S.city==='All'?'Mathura and Bareilly':S.city;

/* ---------- filters + routing ---------- */
const setSeg=(el,v)=>el.querySelectorAll('button').forEach(b=>{const on=String(b.dataset.v)===String(v);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
function syncFilters(){setSeg($('#f-city'),S.city);$$('#f-season button').forEach(b=>{const on=S.seasons.has(b.dataset.v);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 $('#f-from').value=S.from;$('#f-to').value=S.to;$('#f-lock').checked=S.lock;
 $('#f-meter').innerHTML='<option value="All">All homes</option>'+METERS.filter(m=>S.city==='All'||MCITY[m]===S.city).map(m=>`<option>${esc(m)}</option>`).join('');$('#f-meter').value=S.meter}
function buildFilters(){
 $('#f-season').innerHTML=SEASONS.map(s=>`<button data-v="${s}">${s}</button>`).join('');
 const mo=MONTHS.map(m=>`<option value="${m}">${monthName(m)}</option>`).join('');$('#f-from').innerHTML=mo;$('#f-to').innerHTML=mo;
 $('#f-city').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.city=b.dataset.v;if(S.meter!=='All'&&S.city!=='All'&&MCITY[S.meter]!==S.city)S.meter='All';syncFilters();update()};
 $('#f-season').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;if(S.seasons.has(v)){if(S.seasons.size>1)S.seasons.delete(v)}else S.seasons.add(v);syncFilters();update()};
 $('#f-from').onchange=e=>{S.from=e.target.value;if(S.to<S.from)S.to=S.from;syncFilters();update()};
 $('#f-to').onchange=e=>{S.to=e.target.value;if(S.from>S.to)S.from=S.to;syncFilters();update()};
 $('#f-meter').onchange=e=>{S.meter=e.target.value;update()};
 $('#f-lock').onchange=e=>{S.lock=e.target.checked;update()};
 $('#f-reset').onclick=()=>{Object.assign(S,{city:'All',seasons:new Set(SEASONS),from:MONTHS[0],to:MONTHS.at(-1),meter:'All',lock:false});syncFilters();update()}}
let cur='explore';
function update(){ROWS=sel();$('#f-count').textContent=`${fmt(ROWS.length,0)} home-days selected`;save();
 const needs=cur!=='survey'&&!(cur==='lab'&&S.test==='chi'),few=needs&&ROWS.length<30;$('#nodata').hidden=!few;$('#v-'+cur).style.visibility=few?'hidden':'';if(few)return;VIEWS[cur]()}
function route(){const h=location.hash.slice(1);cur=VIEWS[h]?h:'explore';$$('.view').forEach(v=>v.hidden=v.id!=='v-'+cur);$$('.tabs a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+cur));$('#filters').hidden=cur==='survey';tip.style.opacity=0;update()}

/* ---------- Explore ---------- */
function timeTicks(x0,x1,W){const span=x1-x0,out=[];for(const ym of MONTHS){const m=+ym.slice(5),x=dn(ym+'-01');if(x<x0||x>x1)continue;
 if(span<150||(span<500?m%3===1:(W<560?m===1:m===1||m===7)))out.push([x,W<560&&span>=500?ym.slice(0,4):monthName(ym)])}const k=Math.ceil(out.length/Math.max(1,Math.floor(W/80)));return out.filter((_,i)=>i%k===0)}
function rExplore(){const R=ROWS,k=R.map(r=>r.kwh),m=mean(k),md=quant(k,.5),homes=new Set(R.map(r=>r.meter)).size;
 $('#ex-title').textContent=`${selName()}: ${fmt(m,1)} kWh a day per home`;
 const seas=S.seasons.size===4?'':' ('+[...S.seasons].join(', ')+' only)';
 $('#ex-lede').textContent=`${fmt(R.length,0)} complete home-days from ${homes} home${homes>1?'s':''}, ${monthName(S.from)} to ${monthName(S.to)}${seas}${S.lock?', lockdown left out':''}. The median day is ${fmt(md,1)} kWh, ${md<m?'below the mean because a few heavy days pull the average up':'close to the mean'}.`;
 const kp=[[fmt(m,1)+' kWh','Mean per home-day'],[fmt(md,1)+' kWh','Median'],[`${fmt(quant(k,.1),1)}–${fmt(quant(k,.9),1)}`,'P10 to P90, kWh'],[fmt(sd(k),1),'Standard deviation'],[fmt(mean(R.map(r=>r.tmean).filter(v=>v!=null)),1)+' °C','Mean temperature'],[fmt(mean(R.map(r=>r.oute)),1),'Power cuts per day']];
 $('#ex-kpis').innerHTML=kp.map(([a,b])=>`<div class="kpi"><b>${a}</b><span>${b}</span></div>`).join('');
 // time series
 const by=new Map();for(const r of R){let o=by.get(r.date);if(!o)by.set(r.date,o={k:0,n:0,t:0,tn:0});o.k+=r.kwh;o.n++;if(r.tmean!=null){o.t+=r.tmean;o.tn++}}
 const dates=[...by.keys()].sort(),xs=dates.map(dn);let ys=dates.map(d=>by.get(d).k/by.get(d).n),ts=dates.map(d=>by.get(d).tn?by.get(d).t/by.get(d).tn:null);
 if(S.smooth){const roll=a=>a.map((_,i)=>{const w=a.slice(Math.max(0,i-3),i+4).filter(v=>v!=null);return w.length?mean(w):null});ys=roll(ys);ts=roll(ts)}
 plot('ex-ts',(W,H,el)=>{const x0=xs[0],x1=Math.max(xs.at(-1),x0+1),f=frame(W,H,[x0,x1],[0,Math.max(...ys)*1.08],{r:40,xticks:timeTicks(x0,x1,W)});
  const tv=ts.filter(v=>v!=null),tl=Math.floor(Math.min(...tv)),th=Math.ceil(Math.max(...tv)),ty=v=>H-f.m.b-(v-tl)/((th-tl)||1)*(H-f.m.t-f.m.b);
  let s=f.s;for(const v of niceTicks(tl,th,4))if(v>=tl&&v<=th)s+=`<text x="${W-f.m.r+4}" y="${ty(v)+4}" style="fill:var(--b)">${v}°</text>`;
  s+=`<path d="${pathOf(xs.map((x,i)=>[f.sx(x),ty(ts[i]??tl),x]).filter((_,i)=>ts[i]!=null),3)}" fill="none" stroke="var(--b)" stroke-width="1.3" opacity=".75"/>`;
  s+=`<path d="${pathOf(xs.map((x,i)=>[f.sx(x),f.sy(ys[i]),x]),3)}" fill="none" stroke="var(--a)" stroke-width="2"/><line class="guide" y1="${f.m.t}" y2="${H-f.m.b}"/>`;
  el._hover={xonly:1,pts:xs.map(x=>[f.sx(x),0]),html:i=>`<b>${dateName(dates[i])}</b><br>${fmt(ys[i],1)} kWh per home<br>${fmt(ts[i],1)} °C${S.smooth?'<br><i>7-day average</i>':''}`};return s});
 // histogram
 const hi=quant(k,.99),nb=30,w=hi/nb,c=Array(nb).fill(0);for(const v of k)if(v<hi)c[Math.floor(v/w)]++;
 plot('ex-hist',(W,H,el)=>{const f=frame(W,H,[0,hi],[0,Math.max(...c)*1.12],{yf:v=>fmt(v,0)});let s=f.s;
  c.forEach((n,i)=>s+=`<rect x="${f.sx(i*w)+.5}" y="${f.sy(n)}" width="${Math.max(f.sx(w)-f.sx(0)-1,1)}" height="${f.sy(0)-f.sy(n)}" fill="var(--a)" opacity=".8"/>`);
  for(const [v,l,col] of [[md,'median',`var(--ink)`],[m,'mean','var(--b)']])s+=`<line x1="${f.sx(v)}" x2="${f.sx(v)}" y1="${f.m.t}" y2="${f.sy(0)}" stroke="${col}" stroke-width="2"/><text class="lab" x="${f.sx(v)+(l==='mean'?5:-5)}" y="${f.m.t+12}" text-anchor="${l==='mean'?'start':'end'}">${l} ${fmt(v,1)}</text>`;
  el._hover={xonly:1,pts:c.map((_,i)=>[f.sx((i+.5)*w),0]),html:i=>`<b>${fmt(i*w,1)}–${fmt((i+1)*w,1)} kWh</b><br>${fmt(c[i],0)} days (${pct(c[i]/k.length)})`};return s});
 $('#ex-hist-cap').textContent=`Kilowatt-hours per home per day, up to the 99th percentile (${fmt(hi,1)} kWh). Skewed right: mean ${fmt(m,1)} vs median ${fmt(md,1)}, which is why the forecaster gives P10/P50/P90 rather than one number.`;
 // profile
 const P=PROFILE.filter(p=>(S.meter==='All'?(S.city==='All'||p.city===S.city):p.meter===S.meter));const lines=S.meter!=='All'?[[S.meter,P]]:S.city==='All'?['Mathura','Bareilly'].map(c=>[c,P.filter(p=>p.city===c)]):[[S.city,P]];
 const L=lines.map(([n,ps])=>[n,Array.from({length:24},(_,h)=>mean(ps.filter(p=>p.h===h).map(p=>p.kwh_avg_per_day)))]);
 plot('ex-prof',(W,H,el)=>{const all=L.flatMap(l=>l[1]),f=frame(W,H,[0,23],[Math.min(...all)*.85,Math.max(...all)*1.08],{yf:v=>fmt(v,2),xticks:[[0,'0:00'],[6,'6:00'],[12,'12:00'],[18,'18:00'],[23,'23:00']]});
  let s=`<rect x="${f.sx(10)}" y="${f.m.t}" width="${f.sx(16)-f.sx(10)}" height="${H-f.m.t-f.m.b}" fill="var(--shade)"/>`+f.s;
  L.forEach(([n,v],i)=>{s+=`<path d="${pathOf(v.map((y,h)=>[f.sx(h),f.sy(y)]))}" fill="none" stroke="${i?'var(--b)':'var(--a)'}" stroke-width="2.2"/><text class="lab" x="${f.sx(23)}" y="${f.sy(v[23])-8}" text-anchor="end">${esc(n)}</text>`});
  s+=`<line class="guide" y1="${f.m.t}" y2="${H-f.m.b}"/>`;el._hover={xonly:1,pts:L[0][1].map((_,h)=>[f.sx(h),0]),html:h=>`<b>${h}:00–${h+1}:00</b>`+L.map(([n,v])=>`<br>${esc(n)}: ${fmt(v[h],3)} kW`).join('')};return s});
 // day of week
 const dw=[1,2,3,4,5,6,0].map(d=>{const v=R.filter(r=>r.dow===d).map(r=>r.kwh);return [d,mean(v)]}),dm=Math.max(...dw.map(x=>x[1]));
 $('#ex-dow').innerHTML=dw.map(([d,v])=>`<span>${DOW[d]}</span><div class="bar"><span class="${d===0||d===6?'hl':''}" style="width:${v/dm*100}%"></span></div><span class="v">${fmt(v,2)}</span>`).join('');
 const we=mean(R.filter(r=>r.wk).map(r=>r.kwh)),wd=mean(R.filter(r=>!r.wk).map(r=>r.kwh));
 $('#ex-dow-cap').textContent=`Mean kWh per home-day. Weekends (red) average ${fmt(we,2)} vs ${fmt(wd,2)} on weekdays, a ${fmt((we/wd-1)*100,1)}% gap. Test it in the Hypothesis lab.`;
 // scatter
 const C=cityDays(R),lr=linreg(C.map(o=>Math.max(0,o.t-24)),C.map(o=>o.kwh)),lt=linreg(C.map(o=>o.t),C.map(o=>o.kwh)),step=Math.max(1,Math.ceil(C.length/1500)),Cs=C.filter((_,i)=>i%step===0);
 plot('ex-sc',(W,H,el)=>{const f=frame(W,H,[Math.floor(Math.min(...C.map(o=>o.t))),Math.ceil(Math.max(...C.map(o=>o.t)))],[0,Math.max(...C.map(o=>o.kwh))*1.05],{xf:v=>v+'°'});let s=f.s;
  for(const o of Cs)s+=`<circle cx="${f.sx(o.t)}" cy="${f.sy(o.kwh)}" r="2.2" fill="${o.city==='Mathura'?'var(--a)':'var(--b)'}" opacity=".35"/>`;
  const tx=niceTicks(...[Math.min(...C.map(o=>o.t)),Math.max(...C.map(o=>o.t))],30);s+=`<path d="${pathOf(tx.map(t=>[f.sx(t),f.sy(lr.a+lr.b*Math.max(0,t-24))]))}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
  el._hover={pts:Cs.map(o=>[f.sx(o.t),f.sy(o.kwh)]),html:i=>`<b>${esc(Cs[i].city)}, ${dateName(Cs[i].date)}</b><br>${fmt(Cs[i].t,1)} °C, ${fmt(Cs[i].kwh,1)} kWh per home`};return s});
 $('#ex-sc-cap').textContent=`Each dot is one city-day (blue Mathura, red Bareilly). Line: use = ${fmt(lr.a,2)} + ${fmt(lr.b,2)} × (°C above 24). r with temperature = ${fmt(lt.r,2)}; with degrees above 24 °C = ${fmt(lr.r,2)}.`}

/* ---------- Hypothesis lab ---------- */
const TESTS={weekend:['Weekend vs weekday','Paired t-test'],anova:['Compare groups','One-way ANOVA'],reg:['Temperature and use','Correlation and regression'],city:['Mathura vs Bareilly','Welch two-sample t-test'],poisson:['Are power cuts random?','Poisson χ² goodness of fit'],chi:['Income and appliances','χ² test of independence']};
const ANOVA_BY={season:['Season',r=>r.season,SEASONS],city:['City',r=>r.city,['Mathura','Bareilly']],year:['Year',r=>String(r.y),['2019','2020','2021']],dow:['Day of the week',r=>DOW[r.dow],['Mon','Tue','Wed','Thu','Fri','Sat','Sun']]};
const REG_X={cdd:['Degrees above the base temperature','°C above base',o=>Math.max(0,o.t-S.base)],temp:['Mean temperature','°C',o=>o.t],rh:['Humidity','% humidity',o=>o.rh],ghi:['Solar irradiance','kWh/m²',o=>o.ghi]};
const INC=['Class 1 (lowest)','Class 2','Class 3','Class 4','Class 5 (highest)'];
const CHI={'income-ac':['Income class','AC','income','ac'],'income-cooler':['Income class','air cooler','income','cooler'],'income-fridge':['Income class','fridge','income','fridge'],'urban-fridge':['Urban or rural','fridge','urban','fridge'],'urban-ac':['Urban or rural','AC','urban','ac']};
function buildLab(){$('#lab-tests').innerHTML=Object.entries(TESTS).map(([k,[n,u]])=>`<button data-v="${k}">${n}<small>${u}</small></button>`).join('');
 $('#lab-tests').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.test=b.dataset.v;labOpts();update()};
 $('#lab-alpha').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.alpha=+b.dataset.v;update()};labOpts()}
function labOpts(){const o=$('#lab-opts');let h='';
 if(S.test==='anova')h=`<div class="opt"><label for="o-by">Group days by</label><select id="o-by">${Object.entries(ANOVA_BY).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></div>`;
 if(S.test==='reg')h=`<div class="opt"><label for="o-x">Explain daily use with</label><select id="o-x">${Object.entries(REG_X).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></div><div class="opt" id="o-basew"><label for="o-base">Base temperature: <output id="o-base-o">${S.base}</output> °C</label><input type="range" id="o-base" min="14" max="30" step="1" value="${S.base}"></div>`;
 if(S.test==='chi')h=`<div class="opt"><label for="o-pair">Variables</label><select id="o-pair">${Object.entries(CHI).map(([k,v])=>`<option value="${k}">${v[0]} × ${v[1]}</option>`).join('')}</select></div><div class="opt"><label for="o-st">State</label><select id="o-st"><option value="All">All states</option>${[...new Set(SURVEY.map(r=>r.state))].sort().map(s=>`<option>${esc(s)}</option>`).join('')}</select></div><p class="cap">Uses the household survey, so the meter filters above do not apply.</p>`;
 if(S.test==='city')h='<p class="cap opt">The City filter is ignored here so both cities can be compared; the other filters apply.</p>';
 o.innerHTML=h;const on=(id,ev,fn)=>{const el=$(id);if(el)el.addEventListener(ev,fn)};
 if($('#o-by'))$('#o-by').value=S.anovaBy;if($('#o-x')){$('#o-x').value=S.regX;$('#o-basew').hidden=S.regX!=='cdd'}if($('#o-pair')){$('#o-pair').value=S.chiPair;$('#o-st').value=S.chiState}
 on('#o-by','change',e=>{S.anovaBy=e.target.value;update()});on('#o-x','change',e=>{S.regX=e.target.value;$('#o-basew').hidden=S.regX!=='cdd';update()});
 on('#o-base','input',e=>{S.base=+e.target.value;$('#o-base-o').textContent=S.base;update()});on('#o-pair','change',e=>{S.chiPair=e.target.value;update()});on('#o-st','change',e=>{S.chiState=e.target.value;update()})}
function distPlot(d,stat,alpha){plot('lab-dist',(W,H)=>{let lo,hi,pdf,crit,two=false;
 if(d.type==='t'){crit=tcrit(d.df,alpha);two=true;const R=Math.max(4,Math.min(Math.abs(stat)*1.2,8));lo=-R;hi=R;pdf=x=>T.pdf(x,d.df)}
 else if(d.type==='F'){crit=invSf(x=>F.sf(x,d.d1,d.d2),alpha);lo=0;hi=Math.max(crit*2,Math.min(stat*1.15,crit*4));pdf=x=>F.pdf(x,d.d1,d.d2)}
 else{crit=invSf(x=>X2.sf(x,d.df),alpha);lo=0;hi=Math.max(crit*1.6,Math.min(stat*1.15,crit*3));pdf=x=>X2.pdf(x,d.df)}
 const N=200,pts=[];for(let i=0;i<=N;i++){const x=lo+(hi-lo)*i/N+(lo===0?(hi-lo)*.003:0);pts.push([x,pdf(x)])}
 const ym=Math.max(...pts.slice(4).map(p=>p[1]).filter(isFinite))*1.15,f=frame(W,H,[lo,hi],[0,ym],{l:14,yn:1,yf:()=>'',xf:v=>fmt(v,v%1?1:0)}),c=p=>[f.sx(p[0]),f.sy(Math.min(p[1],ym))];
 const area=sel=>{const q=pts.filter(p=>sel(p[0]));if(!q.length)return'';return `<path d="M${f.sx(q[0][0])},${f.sy(0)}L${q.map(p=>c(p).join(',')).join('L')}L${f.sx(q.at(-1)[0])},${f.sy(0)}Z" fill="var(--b)" opacity=".3"/>`};
 let s=f.s+area(x=>x>=crit)+(two?area(x=>x<=-crit):'')+`<path d="M${pts.map(p=>c(p).join(',')).join('L')}" fill="none" stroke="var(--a)" stroke-width="2"/>`;
 for(const v of two?[-crit,crit]:[crit])s+=`<line x1="${f.sx(v)}" x2="${f.sx(v)}" y1="${f.m.t+16}" y2="${f.sy(0)}" stroke="var(--b)" stroke-dasharray="4 3"/>`;
 s+=`<text x="${f.sx(crit)+4}" y="${f.m.t+12}" style="fill:var(--b)">critical ${fmt(crit,2)}</text>`;
 const out=stat>hi||stat<lo,sv=Math.max(lo,Math.min(hi,stat)),sx=f.sx(sv);
 s+=`<line x1="${sx}" x2="${sx}" y1="${f.m.t+22}" y2="${f.sy(0)}" stroke="var(--ink)" stroke-width="2.5"/><text class="lab" x="${sx+(sv>(lo+hi)/2?-5:5)}" y="${f.m.t+36}" text-anchor="${sv>(lo+hi)/2?'end':'start'}">observed ${fmt(stat,2)}${out?' (off scale) →':''}</text>`;return s});
 $('#lab-dist-cap').textContent=(d.type==='t'?`t distribution with ${d.df} degrees of freedom; two-sided test.`:d.type==='F'?`F distribution with (${d.d1}, ${d.d2}) degrees of freedom.`:`χ² distribution with ${d.df} degrees of freedom.`)+` Red area is the rejection region at α = ${S.alpha}.`}
function tWeekend(){const by=new Map();for(const r of ROWS){let o=by.get(r.meter);if(!o)by.set(r.meter,o=[0,0,0,0]);if(r.wk){o[0]+=r.kwh;o[1]++}else{o[2]+=r.kwh;o[3]++}}
 const P=[];for(const [m,o] of by)if(o[1]>=2&&o[3]>=2)P.push({m,d:o[0]/o[1]-o[2]/o[3],wd:o[2]/o[3]});const n=P.length;
 if(n<3)return {error:'This test needs at least 3 homes with both weekend and weekday days. Choose “All homes” or widen the dates.'};
 const d=P.map(x=>x.d),md=mean(d),s=sd(d),se=s/Math.sqrt(n),t=md/se,df=n-1,p=T.sf2(Math.abs(t),df),tc=tcrit(df,S.alpha),rel=md/mean(P.map(x=>x.wd))*100;P.sort((a,b)=>a.d-b.d);
 return {h0:'μ_d = 0: a home uses the same on weekends as on weekdays',h1:'μ_d ≠ 0 (two-sided)',stat:t,p,dist:{type:'t',df},
  rows:[['Homes (pairs)',n],['Mean difference d̄ (weekend − weekday)',fmt(md,3)+' kWh/day'],['SD of differences',fmt(s,3)],['Standard error s/√n',fmt(se,3)],['t = d̄ / SE',fmt(t,3)],['Degrees of freedom',df],[`${fmt((1-S.alpha)*100,0)}% CI for μ_d`,`${fmt(md-tc*se,2)} to ${fmt(md+tc*se,2)} kWh`],['Relative change',fmt(rel,1)+'%'],['Effect size (Cohen d)',fmt(md/s,2)]],
  concl:r=>r?`Weekend use differs from weekdays by ${fmt(md,2)} kWh a day (${fmt(rel,1)}%).`:`No weekend effect: the gap of ${fmt(md,2)} kWh a day (${fmt(rel,1)}%) is within chance. A fixed weekend boost in the simulator is not supported.`,
  sup:{title:'Weekend minus weekday, each home',cap:'One bar per home, sorted. Above zero means the home used more at weekends.',plot:(W,H,el)=>{const ma=Math.max(...d.map(Math.abs))*1.1,f=frame(W,H,[0,n],[-ma,ma],{xticks:[],yf:v=>fmt(v,1)});let s=f.s;const bw=(f.sx(1)-f.sx(0));
   P.forEach((x,i)=>{const y0=f.sy(0),y1=f.sy(x.d);s+=`<rect x="${f.sx(i)+bw*.1}" y="${Math.min(y0,y1)}" width="${Math.max(bw*.8,1)}" height="${Math.abs(y1-y0)}" fill="${x.d>0?'var(--b)':'var(--a)'}"/>`});
   s+=`<line x1="${f.m.l}" x2="${W-f.m.r}" y1="${f.sy(md)}" y2="${f.sy(md)}" stroke="var(--ink)" stroke-dasharray="4 3"/><text class="lab" x="${W-f.m.r}" y="${f.sy(md)-5}" text-anchor="end">mean ${fmt(md,2)}</text>`;
   el._hover={xonly:1,pts:P.map((_,i)=>[f.sx(i+.5),0]),html:i=>`<b>${esc(P[i].m)}</b><br>${fmt(P[i].d,2)} kWh/day`};return s}}}}
function tAnova(){const [name,key,order]=ANOVA_BY[S.anovaBy],cell=new Map();for(const r of ROWS){const k=r.meter+'|'+key(r);let o=cell.get(k);if(!o)cell.set(k,o={g:key(r),s:0,n:0});o.s+=r.kwh;o.n++}
 const G=new Map();for(const o of cell.values())if(o.n>=3){if(!G.has(o.g))G.set(o.g,[]);G.get(o.g).push(o.s/o.n)}const lv=order.filter(l=>(G.get(l)||[]).length>=2);
 if(lv.length<2)return {error:`Needs at least two ${name.toLowerCase()} groups with data. ${S.anovaBy==='city'?'Set City to “Both”.':S.anovaBy==='season'?'Turn on more seasons.':'Widen the filters.'}`};
 const gs=lv.map(l=>G.get(l)),all=gs.flat(),gm=mean(all),N=all.length,k=gs.length;let ssb=0,ssw=0;for(const g of gs){const m=mean(g);ssb+=g.length*(m-gm)**2;for(const x of g)ssw+=(x-m)**2}
 const d1=k-1,d2=N-k,Fv=(ssb/d1)/(ssw/d2),p=F.sf(Fv,d1,d2),eta=ssb/(ssb+ssw),ms=lv.map((l,i)=>({l,m:mean(gs[i]),n:gs[i].length,ci:gs[i].length>1?tcrit(gs[i].length-1,.05)*sd(gs[i])/Math.sqrt(gs[i].length):0}));
 const hiG=ms.reduce((a,b)=>b.m>a.m?b:a),loG=ms.reduce((a,b)=>b.m<a.m?b:a);
 return {h0:`μ is the same for every ${name.toLowerCase()} (${lv.join(', ')})`,h1:'At least one group mean differs',stat:Fv,p,dist:{type:'F',d1,d2},
  rows:[['Groups k',k],['Units N (home × group means)',N],['Between-group SS',fmt(ssb,1)],['Within-group SS',fmt(ssw,1)],['MS between = SSB/(k−1)',fmt(ssb/d1,2)],['MS within = SSW/(N−k)',fmt(ssw/d2,2)],['F = MSB/MSW',fmt(Fv,3)],['Degrees of freedom',`${d1}, ${d2}`],['η² (share explained)',pct(eta)]],
  concl:r=>r?`Average use depends on ${name.toLowerCase()}: highest for ${hiG.l} (${fmt(hiG.m,1)} kWh), lowest for ${loG.l} (${fmt(loG.m,1)} kWh). It explains ${pct(eta)} of the variation between home averages.`:`No evidence that ${name.toLowerCase()} changes average use (η² = ${pct(eta)}).`,
  sup:{title:`Mean daily use by ${name.toLowerCase()}, with 95% confidence intervals`,cap:'Each unit is one home’s average over the days in that group, so homes are not counted many times.',plot:(W,H,el)=>{const top=Math.max(...ms.map(x=>x.m+x.ci))*1.1,f=frame(W,H,[0,k],[0,top],{xticks:ms.map((x,i)=>[i+.5,x.l])});let s=f.s;
   ms.forEach((x,i)=>{const c=f.sx(i+.5);s+=`<line x1="${c}" x2="${c}" y1="${f.sy(x.m-x.ci)}" y2="${f.sy(x.m+x.ci)}" stroke="var(--ink)" stroke-width="1.5"/><line x1="${c-8}" x2="${c+8}" y1="${f.sy(x.m-x.ci)}" y2="${f.sy(x.m-x.ci)}" stroke="var(--ink)"/><line x1="${c-8}" x2="${c+8}" y1="${f.sy(x.m+x.ci)}" y2="${f.sy(x.m+x.ci)}" stroke="var(--ink)"/><circle cx="${c}" cy="${f.sy(x.m)}" r="6" fill="var(--a)"/><text class="lab" x="${c+10}" y="${f.sy(x.m)+4}">${fmt(x.m,1)}</text>`});
   el._hover={xonly:1,pts:ms.map((_,i)=>[f.sx(i+.5),0]),html:i=>`<b>${esc(ms[i].l)}</b><br>mean ${fmt(ms[i].m,2)} kWh<br>95% CI ± ${fmt(ms[i].ci,2)}<br>${ms[i].n} homes`};return s}}}}
function tReg(){const C=cityDays(ROWS).filter(o=>o.rh!=null&&o.ghi!=null),[nm,unit,fx]=REG_X[S.regX];if(C.length<10)return {error:'Too few days for a regression.'};
 const x=C.map(fx),y=C.map(o=>o.kwh);if(variance(x)<1e-9)return {error:`${nm} does not vary in this selection (for example no day is above the base temperature). Change the base or the filters.`};
 const lr=linreg(x,y),df=lr.n-2,t=lr.b/lr.se,p=T.sf2(Math.abs(t),df),tc=tcrit(df,S.alpha);let best=null;
 if(S.regX==='cdd')for(let b=14;b<=30;b++){const v=C.map(o=>Math.max(0,o.t-b));if(variance(v)<1e-9)continue;const r=linreg(v,y);if(!best||r.r2>best.r2)best={b,r2:r.r2}}
 const step=Math.max(1,Math.ceil(C.length/1500)),Cs=C.filter((_,i)=>i%step===0);
 return {h0:`β₁ = 0: ${nm.toLowerCase()} has no linear effect on daily use (ρ = 0)`,h1:'β₁ ≠ 0',stat:t,p,dist:{type:'t',df},
  rows:[['City-days n',lr.n],['Slope β₁',`${fmt(lr.b,3)} kWh per ${unit}`],['Intercept β₀',fmt(lr.a,3)],['Pearson r',fmt(lr.r,3)],['R²',pct(lr.r2)],['SE of slope',fmt(lr.se,4)],['t = β₁ / SE',fmt(t,2)],['Degrees of freedom',df],[`${fmt((1-S.alpha)*100,0)}% CI for β₁`,`${fmt(lr.b-tc*lr.se,3)} to ${fmt(lr.b+tc*lr.se,3)}`],...(best?[['Best base temperature',`${best.b} °C (R² ${pct(best.r2)})`]]:[])],
  concl:r=>r?`Each extra ${unit} changes use by ${fmt(lr.b,2)} kWh a day per home. ${nm} explains ${pct(lr.r2)} of day-to-day variation (r = ${fmt(lr.r,2)}).`:`No linear link found between ${nm.toLowerCase()} and daily use (r = ${fmt(lr.r,2)}).`,
  sup:{title:`Daily use against ${nm.toLowerCase()}`,cap:'Each dot is one city-day: the average home in Mathura (blue) or Bareilly (red). Black line: fitted regression.',plot:(W,H,el)=>{const x0=Math.min(...x),x1=Math.max(...x),f=frame(W,H,[x0,x1],[0,Math.max(...y)*1.05]);let s=f.s;
   for(const o of Cs)s+=`<circle cx="${f.sx(fx(o))}" cy="${f.sy(o.kwh)}" r="2.3" fill="${o.city==='Mathura'?'var(--a)':'var(--b)'}" opacity=".35"/>`;
   s+=`<line x1="${f.sx(x0)}" x2="${f.sx(x1)}" y1="${f.sy(lr.a+lr.b*x0)}" y2="${f.sy(lr.a+lr.b*x1)}" stroke="var(--ink)" stroke-width="2.5"/>`;
   el._hover={pts:Cs.map(o=>[f.sx(fx(o)),f.sy(o.kwh)]),html:i=>`<b>${esc(Cs[i].city)}, ${dateName(Cs[i].date)}</b><br>${fmt(fx(Cs[i]),1)} ${unit}<br>${fmt(Cs[i].kwh,1)} kWh per home`};return s}}}}
function tCity(){const R=sel({city:'All',meter:'All'}),by=new Map();for(const r of R){let o=by.get(r.meter);if(!o)by.set(r.meter,o=[0,0]);o[0]+=r.kwh;o[1]++}
 const g={Mathura:[],Bareilly:[]};for(const [m,o] of by)if(o[1]>=3)g[MCITY[m]].push({m,v:o[0]/o[1]});const a=g.Mathura.map(x=>x.v),b=g.Bareilly.map(x=>x.v);
 if(a.length<2||b.length<2)return {error:'Needs at least two homes in each city.'};
 const ma=mean(a),mb=mean(b),va=variance(a),vb=variance(b),se=Math.sqrt(va/a.length+vb/b.length),t=(ma-mb)/se,df=Math.floor((va/a.length+vb/b.length)**2/((va/a.length)**2/(a.length-1)+(vb/b.length)**2/(b.length-1))),p=T.sf2(Math.abs(t),df),tc=tcrit(df,S.alpha),sp=Math.sqrt(((a.length-1)*va+(b.length-1)*vb)/(a.length+b.length-2));
 return {h0:'μ_Mathura = μ_Bareilly (average home uses the same)',h1:'μ_Mathura ≠ μ_Bareilly',stat:t,p,dist:{type:'t',df},
  rows:[['Mathura homes, mean',`${a.length}, ${fmt(ma,2)} kWh/day`],['Bareilly homes, mean',`${b.length}, ${fmt(mb,2)} kWh/day`],['Difference',fmt(ma-mb,2)+' kWh/day'],['SE (Welch)',fmt(se,3)],['t',fmt(t,3)],['Welch df',df],[`${fmt((1-S.alpha)*100,0)}% CI`,`${fmt(ma-mb-tc*se,2)} to ${fmt(ma-mb+tc*se,2)}`],['Cohen d',fmt((ma-mb)/sp,2)]],
  concl:r=>r?`The cities differ: Mathura homes average ${fmt(ma,1)} kWh vs ${fmt(mb,1)} in Bareilly.`:`No evidence that the city matters (${fmt(ma,1)} vs ${fmt(mb,1)} kWh). One shared model can serve both cities.`,
  sup:{title:'Average daily use of each home',cap:'Each dot is one home; the line marks the city mean.',plot:(W,H,el)=>{const all=[...g.Mathura.map(x=>({...x,c:0})),...g.Bareilly.map(x=>({...x,c:1}))],f=frame(W,H,[0,2],[0,Math.max(...all.map(x=>x.v))*1.1],{xticks:[[.5,'Mathura'],[1.5,'Bareilly']]});let s=f.s;const pts=[];
   all.forEach((x,i)=>{const jit=((i*37)%23)/23-.5,cx=f.sx(x.c+.5+jit*.5),cy=f.sy(x.v);pts.push([cx,cy]);s+=`<circle cx="${cx}" cy="${cy}" r="4" fill="${x.c?'var(--b)':'var(--a)'}" opacity=".6"/>`});
   [ma,mb].forEach((m,c)=>s+=`<line x1="${f.sx(c+.2)}" x2="${f.sx(c+.8)}" y1="${f.sy(m)}" y2="${f.sy(m)}" stroke="var(--ink)" stroke-width="2.5"/>`);
   el._hover={pts,html:i=>`<b>${esc(all[i].m)}</b><br>${fmt(all[i].v,2)} kWh/day`};return s}}}}
function poisData(R){const c=R.map(r=>Math.min(r.oute,30)),n=c.length,l=mean(c),v=variance(c),labels=['0','1','2','3','4','5','6','7','8+'],o=Array(9).fill(0);for(const x of c)o[Math.min(x,8)]++;
 const e=labels.map((_,k)=>k<8?n*poisPmf(k,l):0);e[8]=n-sum(e.slice(0,8));return {n,l,v,labels,o,e}}
function tPois(){const P=poisData(ROWS);if(P.l<=0)return {error:'No power cuts in this selection.'};let o=[...P.o],e=[...P.e],lab=[...P.labels];
 while(e.length>2&&e.at(-1)<5){const a=e.pop(),b=o.pop();lab.pop();e[e.length-1]+=a;o[o.length-1]+=b;lab[lab.length-1]=lab.at(-1).replace('+','')+'+'}
 let chi=0;o.forEach((x,i)=>chi+=(x-e[i])**2/e[i]);const df=o.length-2,p=X2.sf(chi,df);
 return {h0:'Cuts per home-day follow a Poisson distribution',h1:'They do not follow a Poisson distribution',stat:chi,p,dist:{type:'chi',df},
  rows:[['Home-days n',fmt(P.n,0)],['λ = mean cuts per day',fmt(P.l,3)],['Variance',fmt(P.v,3)],['Dispersion variance/mean',fmt(P.v/P.l,2)+' (Poisson: 1)'],['Days with no cut',`${pct(P.o[0]/P.n)} observed vs ${pct(Math.exp(-P.l))} Poisson`],['Bins',o.length],['χ² = Σ (O−E)²/E',fmt(chi,1)],['Degrees of freedom (bins − 1 − 1)',df]],
  concl:r=>r?`Cuts are not Poisson: the variance is ${fmt(P.v/P.l,1)}× the mean, so they come in bunches. Some days are clean, others have many cuts. Flag outage days in the forecaster.`:'The Poisson model fits this selection: cuts look random and independent.',
  sup:{title:'Observed vs Poisson-expected home-days',cap:'Number of home-days with 0, 1, 2… cuts.',plot:null,bars:[lab,o,e]}}}
function tChi(){const [an,bn,ak,bk]=CHI[S.chiPair],al=ak==='income'?[1,2,3,4,5]:[0,1],aL=ak==='income'?INC:['Rural','Urban'];
 const R=SURVEY.filter(r=>(S.chiState==='All'||r.state===S.chiState)&&al.includes(r[ak])&&(r[bk]===0||r[bk]===1)),tab=al.map(a=>[0,0]);for(const r of R)tab[al.indexOf(r[ak])][r[bk]]++;
 const keep=tab.map((r,i)=>i).filter(i=>tab[i][0]+tab[i][1]>0),T_=keep.map(i=>tab[i]),L=keep.map(i=>aL[i]),n=R.length,cs=[0,1].map(j=>sum(T_.map(r=>r[j])));
 if(T_.length<2||cs[0]===0||cs[1]===0)return {error:'Not enough variation in this state to run the test (for example nobody owns the appliance).'};
 const E=T_.map(r=>[0,1].map(j=>(r[0]+r[1])*cs[j]/n));let chi=0,small=0;T_.forEach((r,i)=>r.forEach((o,j)=>{chi+=(o-E[i][j])**2/E[i][j];if(E[i][j]<5)small++}));
 const df=T_.length-1,p=X2.sf(chi,df),V=Math.sqrt(chi/n),rate=T_.map(r=>r[1]/(r[0]+r[1])),hi=rate.indexOf(Math.max(...rate)),lo=rate.indexOf(Math.min(...rate));
 return {h0:`Owning a ${bn} is independent of ${an.toLowerCase()}`,h1:'The two are associated',stat:chi,p,dist:{type:'chi',df},
  rows:[['Households n',fmt(n,0)],['Table',`${T_.length} × 2`],['χ² = Σ (O−E)²/E',fmt(chi,2)],['Degrees of freedom (r−1)(c−1)',df],["Cramér's V",fmt(V,3)],['Cells with expected < 5',small+(small?' (treat with care)':'')]],
  concl:r=>r?`${bn[0].toUpperCase()+bn.slice(1)} ownership depends on ${an.toLowerCase()}: from ${pct(rate[lo])} (${L[lo]}) to ${pct(rate[hi])} (${L[hi]}).`:`No evidence that ${bn} ownership depends on ${an.toLowerCase()} here.`,
  sup:{title:'Observed counts (expected under H₀ in brackets)',cap:`Survey households${S.chiState==='All'?' in all 21 states':' in '+S.chiState}, grid-connected.`,
   html:`<div class="scroll"><table><thead><tr><th>${esc(an)}</th><th class="r">No ${esc(bn)}</th><th class="r">Has ${esc(bn)}</th><th>Share with ${esc(bn)}</th></tr></thead><tbody>${T_.map((r,i)=>`<tr><td>${esc(L[i])}</td><td class="r">${fmt(r[0],0)} (${fmt(E[i][0],0)})</td><td class="r">${fmt(r[1],0)} (${fmt(E[i][1],0)})</td><td><div class="bars" style="grid-template-columns:minmax(60px,1fr) max-content"><div class="bar"><span class="hl" style="width:${rate[i]/Math.max(...rate)*100}%"></span></div><span class="v">${pct(rate[i])}</span></div></td></tr>`).join('')}</tbody></table></div>`}}}
const RUN={weekend:tWeekend,anova:tAnova,reg:tReg,city:tCity,poisson:tPois,chi:tChi};
function rLab(){setSeg($('#lab-tests'),S.test);setSeg($('#lab-alpha'),S.alpha);const r=RUN[S.test](),v=$('#lab-verdict');
 if(r.error){v.className='verdict err';v.innerHTML=`<b>Cannot run this test</b>${esc(r.error)}`;$('#lab-table').innerHTML='';$('#lab-sup').innerHTML='';$('#lab-sup-t').textContent='';$('#lab-sup-cap').textContent='';plot('lab-dist',()=>'');$('#lab-dist-cap').textContent='';return}
 const rej=r.p<S.alpha;v.className='verdict '+(rej?'rej':'acc');v.innerHTML=`<b>${rej?'Reject':'Do not reject'} H₀ at α = ${S.alpha} (p ${pf(r.p).startsWith("<")?pf(r.p):"= "+pf(r.p)})</b>${esc(r.concl(rej))}`;
 $('#lab-table').innerHTML=`<table class="kv"><tbody><tr><td>H₀</td><td>${esc(r.h0)}</td></tr><tr><td>H₁</td><td>${esc(r.h1)}</td></tr>${r.rows.map(([a,b])=>`<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}<tr><td>p-value</td><td><b>${pf(r.p)}</b></td></tr><tr><td>Decision</td><td><b style="color:${rej?'var(--b)':'var(--a)'}">${rej?'Reject H₀':'Do not reject H₀'}</b></td></tr></tbody></table>`;
 distPlot(r.dist,r.stat,S.alpha);$('#lab-sup-t').textContent=r.sup.title;$('#lab-sup-cap').textContent=r.sup.cap;
 if(r.sup.html)$('#lab-sup').innerHTML=r.sup.html;else{$('#lab-sup').innerHTML='<div class="chart" id="lab-sup-c"></div>';if(r.sup.bars)groupBars('lab-sup-c',...r.sup.bars,{yf:v=>fmt(v,0)});else plot('lab-sup-c',r.sup.plot)}}

/* ---------- Forecast ---------- */
const FC_COLS=[['Intercept',()=>1],['Cooling degrees (°C above 24)',(t)=>Math.max(0,t-24)],['Heating degrees (°C below 18)',(t)=>Math.max(0,18-t)],['Humidity (%)',(t,rh)=>rh],['Irradiance (kWh/m²)',(t,rh,g)=>g],['Weekend',(t,rh,g,w)=>w?1:0]];
function rForecast(){const C=cityDays(ROWS).filter(o=>o.rh!=null&&o.ghi!=null);if(C.length<15){$('#fc-out').innerHTML='<p>Too few days to fit the model.</p>';return}
 const raw=C.map(o=>FC_COLS.map(c=>c[1](o.t,o.rh,o.ghi,o.wk))),use=FC_COLS.map((_,j)=>j===0||variance(raw.map(r=>r[j]))>1e-9),cols=FC_COLS.filter((_,j)=>use[j]);
 let fit;try{fit=ols(raw.map(r=>r.filter((_,j)=>use[j])),C.map(o=>o.kwh))}catch(e){$('#fc-out').innerHTML='<p>The model cannot be fitted on this selection. Widen the filters.</p>';return}
 const pred=(t,rh,g,w)=>cols.reduce((s,c,j)=>s+fit.beta[j]*c[1](t,rh,g,w),0),cm=new Map(C.map(o=>[o.key,o.kwh])),ratio=ROWS.map(r=>r.kwh/(cm.get(r.city+'|'+r.date)||NaN)).filter(isFinite);
 const q=[.1,.5,.9].map(p=>quant(ratio,p)),eS=sum(ROWS.map(r=>r.eve))/sum(ROWS.map(r=>r.kwh)),sS=sum(ROWS.map(r=>r.solar))/sum(ROWS.map(r=>r.kwh)),F_=S.fc;
 for(const [k,u,d] of [['t',' °C',1],['rh','%',0],['ghi',' kWh/m²',1],['kw',' kW',1]]){$('#fc-'+k).value=F_[k];$('#fc-'+k+'-o').textContent=fmt(F_[k],d)+u}$('#fc-wk').checked=F_.wk;
 const y=Math.max(0,pred(F_.t,F_.rh,F_.ghi,F_.wk)),eve=y*eS,sol=y*sS,gen=F_.ghi*.78*F_.kw,sur=gen-sol,mx=Math.max(gen,sol,eve,.01);
 $('#fc-out').innerHTML=`<h3>Predicted use, average home</h3><div class="big">${fmt(y,1)}<small> kWh</small></div>
  <div class="pq"><div><b>${fmt(y*q[0],1)}</b>P10 home</div><div><b>${fmt(y*q[1],1)}</b>P50 home</div><div><b>${fmt(y*q[2],1)}</b>P90 home</div></div>
  <h3>What it means for solar trading</h3><div class="flow"><div class="bars">
  <span>Panel output</span><div class="bar"><span style="width:${gen/mx*100}%"></span></div><span class="v">${fmt(gen,1)} kWh</span>
  <span>Used 10 AM–4 PM</span><div class="bar"><span class="hl" style="width:${sol/mx*100}%"></span></div><span class="v">${fmt(sol,1)} kWh</span>
  <span>Needed 6–11 PM</span><div class="bar"><span class="hl" style="width:${eve/mx*100}%"></span></div><span class="v">${fmt(eve,1)} kWh</span></div></div>
  <p class="cap">${F_.kw===0?'No panels: the home buys everything.':sur>0?`About <b>${fmt(sur,1)} kWh</b> left over in solar hours to store or sell on the P2P market; the evening peak of ${fmt(eve,1)} kWh comes after the sun has set.`:`Panels cover only ${pct(gen/Math.max(sol,.01))} of solar-hours use, so nothing is left to sell.`} P10/P90 show how individual homes spread around the average (spread taken from the selected days).</p>`;
 const tg=[];for(let t=5;t<=42;t+=.5)tg.push(t);const yy=tg.map(t=>Math.max(0,pred(t,F_.rh,F_.ghi,F_.wk)));
 plot('fc-curve',(W,H,el)=>{const f=frame(W,H,[5,42],[0,Math.max(...yy)*q[2]*1.05],{xf:v=>v+'°'});let s=`<path d="M${tg.map((t,i)=>f.sx(t)+','+f.sy(yy[i]*q[2])).join('L')}L${tg.map((t,i)=>f.sx(t)+','+f.sy(yy[i]*q[0])).reverse().join('L')}Z" fill="var(--shade)"/>`+f.s;
  s+=`<path d="${pathOf(tg.map((t,i)=>[f.sx(t),f.sy(yy[i])]))}" fill="none" stroke="var(--a)" stroke-width="2.5"/><line x1="${f.sx(F_.t)}" x2="${f.sx(F_.t)}" y1="${f.m.t}" y2="${f.sy(0)}" stroke="var(--b)" stroke-width="2"/><circle cx="${f.sx(F_.t)}" cy="${f.sy(y)}" r="6" fill="var(--b)"/><line class="guide" y1="${f.m.t}" y2="${H-f.m.b}"/>`;
  el._hover={xonly:1,pts:tg.map(t=>[f.sx(t),0]),html:i=>`<b>${tg[i]} °C</b><br>average home ${fmt(yy[i],1)} kWh<br>P10–P90 ${fmt(yy[i]*q[0],1)}–${fmt(yy[i]*q[2],1)}`};return s});
 const df=fit.n-fit.k;$('#fc-coef').innerHTML=`<div class="scroll"><table><thead><tr><th>Term</th><th class="r">β</th><th class="r">SE</th><th class="r">t</th><th class="r">p</th></tr></thead><tbody>${cols.map((c,j)=>{const t=fit.beta[j]/fit.se[j],p=T.sf2(Math.abs(t),df);return `<tr><td>${p<S.alpha?'<b>':''}${esc(c[0])}${p<S.alpha?'</b>':''}</td><td class="r">${fmt(fit.beta[j],3)}</td><td class="r">${fmt(fit.se[j],3)}</td><td class="r">${fmt(t,2)}</td><td class="r">${pf(p)}</td></tr>`}).join('')}</tbody></table></div>
  <p class="cap">Ordinary least squares on ${fmt(fit.n,0)} city-days. R² = ${pct(fit.r2)}, residual SD ${fmt(fit.s,2)} kWh. Bold terms are significant at α = ${S.alpha}.${cols.length<FC_COLS.length?' Terms that do not vary in this selection are left out.':''}</p>`}
function buildForecast(){for(const k of ['t','rh','ghi','kw'])$('#fc-'+k).addEventListener('input',e=>{S.fc[k]=+e.target.value;rForecast();save()});
 $('#fc-wk').onchange=e=>{S.fc.wk=e.target.checked;rForecast();save()};$('#fc-preset').onchange=e=>{if(!e.target.value)return;const [t,rh,g]=e.target.value.split(',').map(Number);Object.assign(S.fc,{t,rh,ghi:g});e.target.value='';rForecast();save()}}

/* ---------- Survey ---------- */
const bills=R=>R.map(r=>r.bill).filter(v=>v>0&&v<BCAP),rate=(R,k)=>{const v=R.map(r=>r[k]).filter(x=>x===0||x===1);return mean(v)};
const SVM={bill:['Average monthly bill',R=>mean(bills(R)),v=>'₹'+fmt(v,0)],median:['Median monthly bill',R=>quant(bills(R),.5),v=>'₹'+fmt(v,0)],ac:['Homes with an AC',R=>rate(R,'ac'),pct],cooler:['Homes with an air cooler',R=>rate(R,'cooler'),pct],fridge:['Homes with a fridge',R=>rate(R,'fridge'),pct],hrs:['Grid supply hours a day',R=>mean(R.map(r=>r.hrs).filter(v=>v!=null&&v<=24)),v=>fmt(v,1)+' h'],members:['People per household',R=>mean(R.map(r=>r.members).filter(v=>v>0)),v=>fmt(v,1)]};
function buildSurvey(){$('#sv-metric').innerHTML=Object.entries(SVM).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('');
 $('#sv-metric').onchange=e=>{S.sv.metric=e.target.value;update()};$('#sv-area').onclick=e=>{const b=e.target.closest('button');if(b){S.sv.area=b.dataset.v;update()}};
 $('#sv-sort').onclick=e=>{const b=e.target.closest('button');if(b){S.sv.sort=b.dataset.v;update()}};$('#sv-bars').onclick=e=>{const b=e.target.closest('.srow');if(b){S.sv.state=b.dataset.s;update()}}}
function rSurvey(){const V=S.sv,[mn,f,vf]=SVM[V.metric],R=SURVEY.filter(r=>V.area==='all'||(V.area==='urban')===(r.urban===1));$('#sv-metric').value=V.metric;setSeg($('#sv-area'),V.area);setSeg($('#sv-sort'),V.sort);
 const by=new Map();for(const r of R){if(!by.has(r.state))by.set(r.state,[]);by.get(r.state).push(r)}
 let rows=[...by].filter(([,x])=>x.length>=20).map(([s,x])=>({s,v:f(x),n:x.length})).filter(x=>isFinite(x.v));rows.sort(V.sort==='name'?(a,b)=>a.s.localeCompare(b.s):(a,b)=>b.v-a.v);
 if(!rows.some(r=>r.s===V.state))V.state=rows[0]?.s||'';const mx=Math.max(...rows.map(r=>r.v)),nat=f(R);
 $('#sv-h').textContent=`${mn}: ${vf(nat)} across ${rows.length} states`;$('#sv-title').textContent=`${mn} by state${V.area==='all'?'':' ('+V.area+')'}`;
 $('#sv-bars').innerHTML=rows.map(r=>`<button class="srow${r.s===V.state?' on':''}" data-s="${esc(r.s)}"><span>${esc(r.s)}</span><span class="bar"><span style="width:${r.v/mx*100}%"></span></span><span class="v">${vf(r.v)}</span></button>`).join('');
 const X=by.get(V.state)||[],b=bills(X),h=Array(20).fill(0);for(const v of b)if(v<4000)h[Math.floor(v/200)]++;
 const pw=X.filter(r=>r.summer>0&&r.winter>0&&r.summer<BCAP*1.5&&r.winter<BCAP*1.5).map(r=>r.summer-r.winter);let tt='';
 if(pw.length>2){const m=mean(pw),se=sd(pw)/Math.sqrt(pw.length),t=m/se,p=T.sf2(Math.abs(t),pw.length-1);tt=`Summer bills are ₹${fmt(m,0)} ${m>=0?'higher':'lower'} than winter on average (paired t = ${fmt(t,1)}, p ${pf(p).startsWith('<')?pf(p):'= '+pf(p)}, n = ${pw.length}).`}
 const inc=[1,2,3,4,5].map(i=>{const v=X.filter(r=>r.income===i&&(r.ac===0||r.ac===1));return [i,v.length?mean(v.map(r=>r.ac)):0,v.length]}),im=Math.max(...inc.map(x=>x[1]),.01);
 $('#sv-detail').innerHTML=`<h2>${esc(V.state)}</h2><div class="kpis"><div class="kpi"><b>${fmt(X.length,0)}</b><span>households</span></div><div class="kpi"><b>₹${fmt(mean(b),0)}</b><span>mean bill</span></div><div class="kpi"><b>₹${fmt(quant(b,.5),0)}</b><span>median bill</span></div><div class="kpi"><b>${pct(rate(X,'ac'))}</b><span>have an AC</span></div></div>
  <h3>Monthly bills</h3><div class="chart" id="sv-hist" style="min-height:200px"></div><p class="cap">${tt}</p>
  <h3 style="margin-top:14px">AC ownership by income class</h3><div class="bars">${inc.map(([i,v,n])=>`<span>${INC[i-1]}</span><div class="bar"><span class="hl" style="width:${v/im*100}%"></span></div><span class="v">${pct(v)} <small>(n ${n})</small></span>`).join('')}</div>`;
 plot('sv-hist',(W,H,el)=>{const f=frame(W,H,[0,4000],[0,Math.max(...h)*1.1||1],{xf:v=>'₹'+fmt(v,0)});let s=f.s;h.forEach((c,i)=>s+=`<rect x="${f.sx(i*200)+.5}" y="${f.sy(c)}" width="${f.sx(200)-f.sx(0)-1}" height="${f.sy(0)-f.sy(c)}" fill="var(--a)" opacity=".8"/>`);
  el._hover={xonly:1,pts:h.map((_,i)=>[f.sx(i*200+100),0]),html:i=>`<b>₹${i*200}–${i*200+200}</b><br>${h[i]} households`};return s})}

/* ---------- Power cuts ---------- */
function rCuts(){const P=poisData(ROWS),mins=mean(ROWS.map(r=>r.outage_min||0)),O=OUT.filter(o=>S.ct.gaps||o.offline_gap!==true&&o.offline_gap!=='True'),tot=sum(O.map(o=>o.cnt)),mu=sum(O.map(o=>o.dur*o.cnt))/tot;
 let acc=0,med=0;const so=[...O].sort((a,b)=>a.dur-b.dur);for(const o of so){acc+=o.cnt;if(acc>=tot/2){med=o.dur;break}}const long=sum(O.filter(o=>o.dur>120).map(o=>o.cnt))/tot;
 $('#ct-h').textContent=`${selName()}: ${fmt(P.l,1)} cuts and ${fmt(mins,0)} minutes without power per home-day`;
 $('#ct-kpis').innerHTML=[[fmt(P.l,2),'Mean cuts per day (λ)'],[fmt(P.v/P.l,2)+'×','Variance ÷ mean (Poisson = 1)'],[pct(P.o[0]/P.n),`Days with no cut (Poisson says ${pct(Math.exp(-P.l))})`],[fmt(mu,0)+' min','Mean cut length'],[fmt(med,0)+' min','Median cut length'],[pct(long),`Cuts over 2 hours (exponential: ${pct(Math.exp(-120/mu))})`]].map(([a,b])=>`<div class="kpi"><b>${a}</b><span>${b}</span></div>`).join('');
 groupBars('ct-pois',P.labels,P.o,P.e,{yf:v=>fmt(v,0),bn:'Poisson'});
 const ed=[0,6,15,30,60,120,240,480,1e9],lab=['3–6','6–15','15–30','30–60','1–2 h','2–4 h','4–8 h','8 h+'],ob=lab.map((_,i)=>sum(O.filter(o=>o.dur>ed[i]&&o.dur<=ed[i+1]).map(o=>o.cnt))/tot),ex=lab.map((_,i)=>Math.exp(-ed[i]/mu)-Math.exp(-Math.min(ed[i+1],1e6)/mu));
 const ex0=ex[0]+(1-sum(ex));ex[0]=ex0;groupBars('ct-dur',lab,ob,ex,{yf:v=>pct(v).replace('.0',''),an:'Observed',bn:'Exponential',vf:pct});$('#ct-gaps').checked=S.ct.gaps;
 $('#ct-dur-cap').textContent=`Minutes per cut, pooled over both cities (durations are not stored per home). Real cuts are mostly very short or very long; the exponential model puts too many in the middle, so backup must be sized for long cuts.`;
 const by=new Map();for(const r of ROWS){let o=by.get(r.ym);if(!o)by.set(r.ym,o=[0,0]);o[0]+=r.outage_min||0;o[1]++}const ms=[...by.keys()].sort(),mv=ms.map(m=>by.get(m)[0]/by.get(m)[1]);
 plot('ct-month',(W,H,el)=>{const f=frame(W,H,[0,ms.length],[0,Math.max(...mv)*1.1||1],{xticks:ms.map((m,i)=>[i+.5,m.slice(5)==='01'||i===0?monthName(m):'']).filter((x,i)=>x[1]&&(W>600||i%2===0))});let s=f.s;const bw=f.sx(1)-f.sx(0);
  mv.forEach((v,i)=>s+=`<rect x="${f.sx(i)+bw*.12}" y="${f.sy(v)}" width="${Math.max(bw*.76,1)}" height="${f.sy(0)-f.sy(v)}" fill="${['Summer','Monsoon'].includes(seasonOf(+ms[i].slice(5)))?'var(--b)':'var(--a)'}" opacity=".85"/>`);
  el._hover={xonly:1,pts:ms.map((_,i)=>[f.sx(i+.5),0]),html:i=>`<b>${monthName(ms[i])}</b><br>${fmt(mv[i],0)} min per home-day<br>${seasonOf(+ms[i].slice(5))}`};return s})}

/* ---------- Data table ---------- */
const DCOL=[['meter','Home'],['city','City'],['date','Date'],['dow','Day'],['season','Season'],['kwh','kWh',2],['eve','6–11 PM kWh',2],['solar','10–4 kWh',2],['night','Night kWh',2],['tmean','Temp °C',1],['rh','Humidity %',0],['ghi','Sun kWh/m²',2],['oute','Cuts',0],['outage_min','Cut min',0],['v_mean','Volts',1]];
const cellV=(r,k)=>k==='dow'?DOW[r.dow]:r[k];
function dtRows(){const q=S.dt.q.trim().toUpperCase();let R=q?ROWS.filter(r=>r.meter.includes(q)||r.date.startsWith(q)||r.city.toUpperCase().startsWith(q)):ROWS.slice();const k=S.dt.sort,d=S.dt.dir;
 R.sort((a,b)=>{const x=k==='dow'?a.dow:a[k],y=k==='dow'?b.dow:b[k];return (x<y?-1:x>y?1:0)*d||(a.date<b.date?-1:1)});return R}
function rData(){const R=dtRows(),ps=25,pages=Math.max(1,Math.ceil(R.length/ps));S.dt.page=Math.min(S.dt.page,pages-1);const pg=R.slice(S.dt.page*ps,S.dt.page*ps+ps);
 $('#dt-table').innerHTML=`<thead><tr>${DCOL.map(([k,l,dp])=>`<th data-k="${k}" class="${dp!=null?'r':''}"${S.dt.sort===k?` aria-sort="${S.dt.dir>0?'ascending':'descending'}"`:''}>${l}</th>`).join('')}</tr></thead><tbody>${pg.map(r=>`<tr>${DCOL.map(([k,,dp])=>`<td class="${dp!=null?'r':''}">${dp!=null?fmt(r[k],dp):esc(cellV(r,k))}</td>`).join('')}</tr>`).join('')}</tbody>`;
 $('#dt-page').textContent=`Page ${S.dt.page+1} of ${pages}`;$('#dt-info').textContent=`${fmt(R.length,0)} rows`;$('#dt-prev').disabled=S.dt.page===0;$('#dt-next').disabled=S.dt.page>=pages-1;$('#dt-q').value=S.dt.q}
function buildData(){$('#dt-table').onclick=e=>{const th=e.target.closest('th');if(!th)return;const k=th.dataset.k;S.dt.dir=S.dt.sort===k?-S.dt.dir:1;S.dt.sort=k;S.dt.page=0;rData()};
 $('#dt-q').oninput=e=>{S.dt.q=e.target.value;S.dt.page=0;rData()};$('#dt-prev').onclick=()=>{S.dt.page--;rData()};$('#dt-next').onclick=()=>{S.dt.page++;rData()};
 $('#dt-copy').onclick=async()=>{const R=dtRows().slice(0,20000),t=[DCOL.map(c=>c[0]).join(','),...R.map(r=>DCOL.map(([k])=>cellV(r,k)??'').join(','))].join('\n');
  try{await navigator.clipboard.writeText(t);$('#dt-info').textContent=`Copied ${fmt(R.length,0)} rows${R.length===20000?' (first 20,000)':''}`}catch(e){$('#dt-info').textContent='Copy was blocked by the browser.'}}}

const VIEWS={explore:rExplore,lab:rLab,forecast:rForecast,survey:rSurvey,cuts:rCuts,data:rData};

/* ---------- boot ---------- */
(async()=>{const files=['data/days.csv','data/survey.csv','data/profile.csv','data/outages.csv'],got=files.map(()=>0),TOTAL=3.82e6;
 const prog=()=>{const n=sum(got);$('#pbar').style.width=Math.min(100,n/TOTAL*100)+'%';$('#ptext').textContent=`${fmt(n/1e6,1)} of about ${fmt(TOTAL/1e6,1)} MB`};
 let txt;try{txt=await Promise.all(files.map((u,i)=>fetchText(u,n=>{got[i]=n;prog()})))}
 catch(e){$('#ptext').textContent=`Could not load the data (${e.message}). Open this site through a web server, for example: python3 -m http.server --directory website`;return}
 [DAYS,SURVEY,PROFILE,OUT]=txt.map(csv);
 for(const r of DAYS){r.y=+r.date.slice(0,4);r.m=+r.date.slice(5,7);r.ym=r.date.slice(0,7);r.season=seasonOf(r.m);r.dn=dn(r.date);r.dow=new Date(Date.UTC(r.y,r.m-1,+r.date.slice(8,10))).getUTCDay();r.wk=r.dow===0||r.dow===6;r.lock=r.date>='2020-03-25'&&r.date<='2020-05-31';MCITY[r.meter]=r.city}
 MONTHS=[...new Set(DAYS.map(r=>r.ym))].sort();METERS=Object.keys(MCITY).sort();BCAP=quant(SURVEY.map(r=>r.bill).filter(v=>v>0),.995);
 restore();buildFilters();syncFilters();buildLab();buildForecast();buildSurvey();buildData();
 $('#ex-smooth').checked=S.smooth;$('#ex-smooth').onchange=e=>{S.smooth=e.target.checked;update()};$('#ct-gaps').onchange=e=>{S.ct.gaps=e.target.checked;update()};
 $('#loading').hidden=true;addEventListener('hashchange',()=>{route();scrollTo(0,0)});route()})();
}

Irriga.startApp=function(){
var K='dpo.v1',S=null,open=null,draft=null,err='',lastAuto=null;
function orgDef(){return {sub:'Duliajan Sub Division(Irrigation)Duliajan',div:'Naharkatia Duliajan Division(Irrigation) Naharkatia'}}
var R=Irriga.createRepo(function(){return S},{blankDay:blank});
var Calc=Irriga.Calc,Rep=Calc.createReports({repo:R,now:function(){return new Date()}});
/* Shadow mode (tests only, off unless window.__IRRIGA_SHADOW__ is set before load): mirrors every save into an in-memory
   database so tests can prove the record-level persistence design reproduces the exact app state. */
/* IndexedDB backend (opt-in, see js/boot.js): records are saved one by one through the persistence layer. */
if(Irriga.boot.backend==='idb'){Irriga.persist=Irriga.createPersistence({getState:function(){return S},repo:R,store:Irriga.boot.store,onStatus:Irriga.boot.onStatus});if(Irriga.boot.snapshot)Irriga.persist.prime(Irriga.boot.snapshot);Irriga.persist.schedule(0)}
if(window.__IRRIGA_SHADOW__){Irriga.__state=function(){return S};if(!Irriga.persist)Irriga.shadow=Irriga.createPersistence({getState:function(){return S},repo:R,store:Irriga.MemoryStore()});Irriga.shadowVerify=function(){return (Irriga.persist||Irriga.shadow).verify().then(function(v){var h=(Irriga.persist||Irriga.shadow).history(),by={};h.forEach(function(b){b.stores.forEach(function(s){var n=s.split(':')[0];by[n]=(by[n]||0)+1})});return v+' | history: '+JSON.stringify({batches:h.length,largest:h.reduce(function(m,b){return Math.max(m,b.puts+b.deletes)},0),putsByStore:by})},function(e){return 'ERROR '+e.message})}}
var DEF=Irriga.Defaults.CAP,SOL_LO=420,SOL_HI=1020;
S=Irriga.boot.state;
var d0=new Date();
if(!S||!S.schemes)S={schemes:[],cur:null,pt:null,month:d0.getFullYear()+'-'+String(d0.getMonth()+1).padStart(2,'0'),data:{}};
Irriga.Migrations.normalizeSchemes(S,DEF);
Irriga.Migrations.profileOrg(S,orgDef());
Irriga.LocalStore.requestPersistence();
if(!S.rv)S.rv={s:null,m:null};
if(!S.ut)S.ut={s:null,m:null};
if(!S.prefs)S.prefs={accent:'teal',mode:'auto',lock:'5'};
R.util.ensureStore();
R.org.ensure(orgDef());
function save(){if(Irriga.persist)Irriga.persist.schedule();else Irriga.LocalStore.save(K,S);if(Irriga.shadow)Irriga.shadow.flush().catch(function(){})}
function $(i){return document.getElementById(i)}
function show(i,on){$(i).classList.toggle('hide',!on)}
function curS(){return R.schemes.byId(S.cur)}
function cur(){return R.schemes.point(S.cur,S.pt)}
function solar(){var s=curS();return !!s&&s.power==='solar'}
function key(){return S.pt+'|'+S.month}
function days(){var p=S.month.split('-');return new Date(+p[0],+p[1],0).getDate()}
function blank(){return{t:[['',''],['',''],['','']],r:'',m:''}}
function rec(day,make){return make?R.dpo.ensureDay(S.pt,S.month,day):R.dpo.getDay(S.pt,S.month,day)}
function tm(s){return Calc.tm(s)}
function tt(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
function ap(m){var h=Math.floor(m/60),n=m%60,s=h<12?'am':'pm';h=h%12||12;return h+':'+String(n).padStart(2,'0')+' '+s}
function mins(a,b){return Calc.mins(a,b)}
function dayMins(r){return Calc.dayMins(r)}
function vol(m){var s=curS();return s?Calc.volume(m,s.cap):0}
function fmt(m){var h=Math.floor(m/60),n=m%60;return h+'h'+(n?' '+n+'m':'')}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function monthName(){var p=S.month.split('-');return new Date(+p[0],+p[1]-1,1).toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
function say(t){$('msg').textContent=t;toast(t)}
function dropData(pid){R.dpo.dropPoint(pid)}

function bounds(r,k,j){
 var T=r.t,q,b={min:0,max:1439,minWhy:'',maxWhy:'',block:''};
 if(solar()){b.min=SOL_LO;b.max=SOL_HI;b.minWhy=b.maxWhy='Solar pumps can run only between '+ap(SOL_LO)+' and '+ap(SOL_HI)+'.'}
 if(j===0){
  b.max-=1;
  for(q=k-1;q>=0;q--){
   if(T[q][0]||T[q][1]){
    var e=tm(T[q][1]);
    if(e===null)b.block='Enter the To time of Run '+(q+1)+' first.';
    else if(e+1>b.min){b.min=e+1;b.minWhy='Run '+(k+1)+' must start after Run '+(q+1)+' ends at '+ap(e)+'.'}
    break;
   }
  }
  var to=tm(T[k][1]);
  if(to!==null){if(to-1<b.max){b.max=to-1;b.maxWhy='From must be earlier than To ('+ap(to)+').'}}
  else for(q=k+1;q<3;q++){if(T[q][0]){var nf=tm(T[q][0]);if(nf-1<b.max){b.max=nf-1;b.maxWhy='Run '+(k+1)+' must start before Run '+(q+1)+' at '+ap(nf)+'.'}break}}
 }else{
  var f=tm(T[k][0]);
  if(f===null)b.block='Enter the From time of Run '+(k+1)+' first.';
  else if(f+1>b.min){b.min=f+1;b.minWhy='To must be later than From ('+ap(f)+').'}
  for(q=k+1;q<3;q++){if(T[q][0]){var n2=tm(T[q][0]);if(n2-1<b.max){b.max=n2-1;b.maxWhy='Run '+(k+1)+' must end before Run '+(q+1)+' starts at '+ap(n2)+'.'}break}}
 }
 return b;
}
function setTime(k,j,v){
 var r=rec(open,true),q;
 if(!v){
  if(j===0&&r.t[k][1]){err='Clear the To time of Run '+(k+1)+' first.';return false}
  if(j===1)for(q=k+1;q<3;q++)if(r.t[q][0]||r.t[q][1]){err='Clear Run '+(q+1)+' first.';return false}
  r.t[k][j]='';r.a=false;r.sg=false;err='';return true;
 }
 var b=bounds(r,k,j),m=tm(v);
 if(b.block){err=b.block;return false}
 if(m<b.min){err=b.minWhy||'That time is too early.';return false}
 if(m>b.max){err=b.maxWhy||'That time is too late.';return false}
 r.t[k][j]=v;r.a=false;r.sg=false;err='';return true;
}
function summ(day){
 var r=rec(day),m=dayMins(r);
 if(m)return{c:'run',t:fmt(m)+' · '+vol(m)+' m³'};
 if(r&&r.r)return{c:'off',t:'Off: '+r.r};
 return{c:'',t:'Not filled'};
}

function opts(a,sel,lab){return a.map(function(x){return'<option value="'+x.id+'"'+(x.id===sel?' selected':'')+'>'+esc(lab(x))+'</option>'}).join('')}
function fixSel(){
 var sc=curS();
 if(!sc){S.cur=R.schemes.count()?R.schemes.first().id:null;sc=curS()}
 if(!sc){S.pt=null;return}
 if(!cur())S.pt=sc.points.length?sc.points[0].id:null;
}
function renderSel(){
 var sc=curS(),pts=sc?sc.points:[],p=cur();
 $('scheme').innerHTML=R.schemes.count()?opts(R.schemes.all(),S.cur,function(x){return x.name}):'<option>No scheme yet</option>';
 $('scheme').disabled=!R.schemes.count();
 $('point').innerHTML=pts.length?opts(pts,S.pt,function(x){return x.name}):'<option>No point yet</option>';
 $('point').disabled=!pts.length;$('autoBtn').disabled=!p;show('setupBtn',!p);
 $('info').textContent=p?(sc.uin?'UIN '+sc.uin+' · ':'')+sc.type+' · '+sc.cap+' m³/h · '+(sc.power==='solar'?'Solar, runs '+ap(SOL_LO)+' to '+ap(SOL_HI):'Electric, can run at any time'):'Add a scheme with at least one point to start.';
}
function dayWx(i){return(S.weather||{})[S.month+'-'+String(i).padStart(2,'0')]||''}
function dnHTML(i,dw){var w=dayWx(i);return'<span class="dn'+(w==='rainy'?' rain':'')+'"><b>'+i+'</b><i>'+dw+'</i>'+(w?'<span class="dwx '+w+'" role="img" aria-label="'+w+'">'+wxIcon(w,14)+'</span>':'')+'</span>'}
function renderList(){
 var box=$('list');
 if(!cur()){box.innerHTML='';stats();renderSgBox();return}
 var n=days(),p=S.month.split('-'),h='',gone=[],offs=0;
 for(var i=1;i<=n;i++){
  var r=rec(i),dw=new Date(+p[0],+p[1]-1,i).toLocaleDateString('en-GB',{weekday:'short'});
  if(r&&r.x){gone.push('<button type="button" class="chip" data-restore="'+i+'">'+i+' '+dw+' · Restore</button>');continue}
  if(r&&r.r&&!dayMins(r))offs++;
  var s=summ(i);
  h+='<div class="day '+s.c+'" id="d'+i+'"><button type="button" class="dh" data-open="'+i+'">'+dnHTML(i,dw)+'<span class="ds">'+esc(s.t)+'</span>'+(r&&r.a?'<span class="tag">auto</span>':'')+(r&&r.sg?'<span class="tag">signed</span>':'')+'<span aria-hidden="true">'+(open===i?'▲':'▼')+'</span></button>'+(open===i?editor(i):'')+'</div>';
 }
 if(offs)h='<button type="button" id="rmOff" style="width:100%;margin-bottom:8px">Remove all off days from the sheet ('+offs+')</button>'+h;
 if(gone.length)h+='<div class="panel"><b>Removed dates ('+gone.length+')</b><div style="margin-top:10px">'+gone.join('')+'</div></div>';
 box.innerHTML=h;stats();renderSgBox();
}
function field(r,k,j){
 var b=bounds(r,k,j),at=(!b.block&&b.min<=b.max)?' min="'+tt(b.min)+'" max="'+tt(b.max)+'"':'';
 return'<div><label>'+(j?'To':'From')+'</label><div class="t"><input type="time" aria-label="Run '+(k+1)+(j?' To':' From')+'" data-f="'+k+'.'+j+'" value="'+r.t[k][j]+'"'+at+'><button type="button" data-now="'+k+'.'+j+'">Now</button></div></div>';
}
function editor(i){
 var r=rec(i)||blank(),h='<div class="ed">';
 if(err)h+='<p class="err" role="alert">'+esc(err)+'</p>';
 if(dayWx(i)==='rainy')h+='<p class="note" style="margin:10px 0 0">Rainy day. The pump is usually off.</p>';
 for(var k=0;k<3;k++)h+='<div class="pair"><p class="pl">Run '+(k+1)+'</p>'+field(r,k,0)+field(r,k,1)+'</div>';
 return h+'<div class="f"><label>If pump did not operate, reason</label><input data-f="r" value="'+esc(r.r)+'" placeholder="Reason"></div>'
  +'<div class="f"><label>Remarks</label><input data-f="m" value="'+esc(r.m)+'"></div>'
  +'<div class="actions">'+(r.r&&!dayMins(r)?'':'<button type="button" class="sm" data-setoff="'+i+'">Set as off day</button>')+((!dayMins(r)||r.a)?'<button type="button" class="sm dng" style="margin-top:0" data-removeday="'+i+'">Remove this date</button>':'')+'</div>'
  +(dayMins(r)&&!r.a?'':'')+'</div>';
}
function stats(){
 var n=days(),tmn=0,rn=0,of=0;
 if(cur())for(var i=1;i<=n;i++){var r=rec(i),m=dayMins(r);tmn+=m;if(m)rn++;else if(r&&(r.r||r.x))of++}
 $('sH').textContent=fmt(tmn);$('sR').textContent=rn;$('sO').textContent=of;$('sW').textContent=Math.round(vol(tmn)).toLocaleString('en-IN');
}
var TW=[5.7109375,17.28515625,16.28515625,17,16.5703125,15.28515625,14.85546875,19.85546875,21,22.85546875,18.5703125],PER=15;
function sheetItems(){
 var n=days(),o=[];
 for(var i=1;i<=n;i++){var r=rec(i)||blank();if(!r.x)o.push({d:i,r:r})}
 return o;
}
function renderSheet(){
 var sc=curS(),p=cur(),items=sheetItems(),pages=Math.max(1,Math.ceil(items.length/PER)),tot=TW.reduce(function(a,b){return a+b},0),h='',k,i;
 var cg='<colgroup>'+TW.map(function(w){return'<col style="width:'+(w/tot*100).toFixed(2)+'%">'}).join('')+'</colgroup>';
 var line=p?esc(sc.name)+(sc.uin?' (UIN '+esc(sc.uin)+')':'')+' / '+esc(p.name)+' ('+esc(sc.type)+')':'';
 for(k=0;k<pages;k++){
  h+='<div class="pg"><h2>REPORT OF DAILY PUMP OPERATION</h2><p>For the Month: '+esc(monthName())+'</p><p>NAME OF SCHEME/Point No: '+line+'</p>'
  +'<table>'+cg+'<thead><tr><th rowspan="2">Date</th><th colspan="6">OPERATION TIME OF PUMP</th><th rowspan="2">If not Operation Pump, Reason for</th><th rowspan="2">Operator Siganture</th><th rowspan="2">Siganture SA</th><th rowspan="2">Remarks</th></tr><tr><th>From</th><th>TO</th><th>From</th><th>TO</th><th>From</th><th>TO</th></tr></thead><tbody>';
  for(i=0;i<PER;i++){
   var it=items[k*PER+i];
   if(it)h+='<tr><td>'+it.d+'</td>'+it.r.t.map(function(q){return'<td>'+q[0]+'</td><td>'+q[1]+'</td>'}).join('')+'<td>'+esc(it.r.r)+'</td><td></td><td>'+(S.sign&&it.r.sg?'<img class="sgi" src="'+S.sign+'" alt="">':'')+'</td><td>'+esc(it.r.m)+'</td></tr>';
   else h+='<tr><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
  }
  h+='</tbody></table><div class="so">SIGNATURE OF SO</div></div>';
 }
 $('sheet').innerHTML=h;
}
function refresh(){fixSel();$('month').value=S.month;renderSel();renderList();renderSheet()}

/* menu and manage schemes */
var TYPES=['STW','MDTW','DTW','LIS','Other'];
function arm(b,t0,fn){
 if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Tap again to confirm delete';setTimeout(function(){b.dataset.arm='0';b.textContent=t0},4000);return}
 b.dataset.arm='0';b.textContent=t0;fn();
}
var PAL=['#1f8aa0','#6fa83a','#e09b1a','#9b6bd1','#d4577a','#5b7fd6'],rvMet='hours';
function rvData(sc,month){return Rep.monthData(sc,month)}
function barsSVG(sc,D){
 var W=320,H=170,L=30,T=8,B=22,R=4,pw=W-L-R,ph=H-T-B,bw=pw/D.n,water=rvMet==='water',k=water?sc.cap:1;
 var mx=Math.max.apply(null,D.days.map(function(d){return d.mins/60*k}));
 mx=mx<=1?1:(mx<=10?Math.ceil(mx):Math.ceil(mx/10)*10);
 var u=water?'':'h',h='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(water?'Water delivered':'Hours run')+' per day" style="width:100%;height:auto;display:block">';
 [0,.5,1].forEach(function(f){var y=T+ph*(1-f);h+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="var(--line)"/><text x="'+(L-4)+'" y="'+(y+3)+'" text-anchor="end" font-size="9" fill="var(--muted)">'+Math.round(mx*f*10)/10+u+'</text>'});
 D.days.forEach(function(d,i){
  var x=L+i*bw+bw*.15,w=bw*.7,y0=T+ph;
  sc.points.forEach(function(pt,j){
   var m=d.per[pt.id]||0;if(!m)return;
   var hh=m/60*k/mx*ph;y0-=hh;
   h+='<rect x="'+x.toFixed(1)+'" y="'+y0.toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+hh.toFixed(1)+'" fill="'+PAL[j%PAL.length]+'"><title>Day '+d.d+' · '+esc(pt.name)+': '+fmt(m)+' · '+Math.round(m/60*sc.cap*10)/10+' m³</title></rect>';
  });
  if(d.d===1||d.d%5===0)h+='<text x="'+(x+w/2).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle" font-size="9" fill="var(--muted)">'+d.d+'</text>';
 });
 return h+'</svg>';
}
function todSVG(sc,D){
 var W=320,H=120,L=22,T=6,B=20,R=4,pw=W-L-R,ph=H-T-B,bw=pw/24,cnt=[],mx=1,hh,h;
 for(hh=0;hh<24;hh++){
  var c=D.days.filter(function(d){return d.runs.some(function(r){return r[0]<(hh+1)*60&&r[1]>hh*60})}).length;
  cnt.push(c);if(c>mx)mx=c;
 }
 h='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Number of days the pump ran in each hour of the day" style="width:100%;height:auto;display:block">';
 if(sc.power==='solar')h+='<rect x="'+(L+7*bw).toFixed(1)+'" y="'+T+'" width="'+(10*bw).toFixed(1)+'" height="'+ph+'" fill="var(--water)" opacity=".12"/>';
 h+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+(T+ph)+'" y2="'+(T+ph)+'" stroke="var(--line)"/><text x="'+(L-4)+'" y="'+(T+ph+3)+'" text-anchor="end" font-size="9" fill="var(--muted)">0</text><text x="'+(L-4)+'" y="'+(T+9)+'" text-anchor="end" font-size="9" fill="var(--muted)">'+mx+'</text>';
 cnt.forEach(function(c,i){
  var bh=c/mx*ph;
  if(c)h+='<rect x="'+(L+i*bw+1).toFixed(1)+'" y="'+(T+ph-bh).toFixed(1)+'" width="'+(bw-2).toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="2" fill="var(--water)"><title>'+ap(i*60)+': ran on '+c+(c===1?' day':' days')+'</title></rect>';
 });
 ['12a','3a','6a','9a','12p','3p','6p','9p'].forEach(function(t,i){h+='<text x="'+(L+i*3*bw).toFixed(1)+'" y="'+(H-6)+'" font-size="9" fill="var(--muted)">'+t+'</text>'});
 return h+'</svg>';
}
function calHTML(D){
 var off=(new Date(D.Y,D.M-1,1).getDay()+6)%7,h='<div class="cal">',i;
 'MTWTFSS'.split('').forEach(function(c){h+='<div class="ch">'+c+'</div>'});
 for(i=0;i<off;i++)h+='<div></div>';
 D.days.forEach(function(d){
  var t=d.status==='run'?fmt(d.mins):d.status==='off'?'Off':'';
  h+='<div class="cc '+d.status+'" title="Day '+d.d+'"><b>'+d.d+'</b>'+t+'</div>';
 });
 return h+'</div><div class="legend"><span><i class="dot" style="background:var(--ok)"></i>Ran</span><span><i class="dot" style="background:var(--off)"></i>Off</span><span><i class="dot" style="border:1px dashed var(--muted)"></i>Not recorded</span></div>';
}
function renderHome(){
 var body=$('rvBody');
 if(!R.schemes.count()){
  $('rvScheme').innerHTML='<option>No scheme yet</option>';$('rvScheme').disabled=true;$('rvMonth').disabled=true;
  body.innerHTML='<div class="panel"><p class="note" style="margin:0 0 10px">Add a scheme to see its monthly review.</p><button type="button" class="pri" data-go="manage">Set up schemes</button></div>';return;
 }
 $('rvScheme').disabled=false;$('rvMonth').disabled=false;
 var sid=S.rv.s;
 if(!R.schemes.has(sid))sid=R.schemes.has(S.cur)?S.cur:R.schemes.first().id;
 S.rv.s=sid;S.rv.m=S.rv.m||S.month;
 $('rvScheme').innerHTML=opts(R.schemes.all(),sid,function(x){return x.name});$('rvMonth').value=S.rv.m;
 var sc=R.schemes.byId(sid),D=rvData(sc,S.rv.m),totM=0,runD=0,offD=0,emD=0,auto=0,best=null;
 D.days.forEach(function(d){
  totM+=d.mins;auto+=d.auto;
  if(d.status==='run'){runD++;if(!best||d.mins>best.mins)best=d}else if(d.status==='off')offD++;else if(d.status==='empty')emD++;
 });
 var pct=D.el?Math.min(100,Math.round((runD+offD)/D.el*100)):0,water=Math.round(totM/60*sc.cap);
 var mon=new Date(D.Y,D.M-1,1).toLocaleDateString('en-GB',{month:'short'});
 var h='<p class="note" style="margin:0 0 10px">'+(sc.uin?'UIN '+esc(sc.uin)+' · ':'')+sc.type+' · '+sc.cap+' m³/h · '+(sc.power==='solar'?'Solar':'Electric')+' · '+sc.points.length+(sc.points.length===1?' point':' points')+'</p>'
 +'<div class="stats">'
 +'<div class="stat"><b>'+fmt(totM)+'</b><span>Total run time</span></div>'
 +'<div class="stat"><b>'+water.toLocaleString('en-IN')+'</b><span>Water delivered (m³)</span></div>'
 +'<div class="stat"><b>'+runD+'</b><span>Days run</span></div>'
 +'<div class="stat"><b>'+offD+'</b><span>Days off</span></div>'
 +'<div class="stat"><b>'+pct+'%</b><span>Days recorded</span></div>'
 +'<div class="stat"><b>'+(runD?fmt(Math.round(totM/runD)):'–')+'</b><span>Average per run day</span></div></div>';
 h+='<div class="panel"><b class="ct">Each day</b><div class="seg" role="radiogroup" aria-label="Chart measure" style="margin-bottom:10px">'
 +'<label><input type="radio" name="rvm" value="hours"'+(rvMet==='hours'?' checked':'')+'><span>Hours</span></label>'
 +'<label><input type="radio" name="rvm" value="water"'+(rvMet==='water'?' checked':'')+'><span>Water (m³)</span></label></div>'+barsSVG(sc,D);
 if(sc.points.length>1)h+='<div class="legend">'+sc.points.map(function(pt,j){return'<span><i class="dot" style="background:'+PAL[j%PAL.length]+'"></i>'+esc(pt.name)+'</span>'}).join('')+'</div>';
 h+='</div><div class="panel"><b class="ct">Daily status</b>'+calHTML(D)+'</div>'
 +'<div class="panel"><b class="ct">When the pump runs</b>'+todSVG(sc,D)+'</div>';
 var tot={},dys={},mxp=1;
 sc.points.forEach(function(pt){tot[pt.id]=0;dys[pt.id]=0});
 D.days.forEach(function(d){sc.points.forEach(function(pt){var m=d.per[pt.id]||0;tot[pt.id]+=m;if(m)dys[pt.id]++})});
 sc.points.forEach(function(pt){if(tot[pt.id]>mxp)mxp=tot[pt.id]});
 h+='<div class="panel"><b class="ct">By point</b>'+sc.points.map(function(pt,j){
  var w=tot[pt.id]?Math.max(2,Math.round(tot[pt.id]/mxp*100)):0;
  return'<div style="margin-top:'+(j?12:0)+'px"><div class="row sp"><span><i class="dot" style="background:'+PAL[j%PAL.length]+'"></i><b>'+esc(pt.name)+'</b></span><span class="note" style="margin:0">'+fmt(tot[pt.id])+' · '+Math.round(tot[pt.id]/60*sc.cap)+' m³ · '+dys[pt.id]+(dys[pt.id]===1?' day':' days')+'</span></div><div class="pbr" style="width:'+w+'%;background:'+PAL[j%PAL.length]+'"></div></div>';
 }).join('')+'</div>';
 var hl=[];
 if(best)hl.push('Busiest day: '+best.d+' '+mon+', '+fmt(best.mins)+'.');
 if(emD)hl.push(emD+(emD===1?' day has':' days have')+' not been recorded yet.');
 if(auto)hl.push(auto+(auto===1?' entry is':' entries are')+' autofilled. Check them against actual operation.');
 if(!hl.length)hl.push('No runs recorded for this month yet.');
 h+='<div class="panel"><b class="ct">Highlights</b>'+hl.map(function(t){return'<p style="margin:0 0 6px">'+esc(t)+'</p>'}).join('')+'</div>'
 +histHTML(sc)+'<button type="button" class="pri" id="rvOpen" style="width:100%">Open in Daily report</button>';
 body.innerHTML=h;
}
function go(v){
 show('vHome',v==='home');show('vReport',v==='report');show('vManage',v==='manage');show('vUtil',v==='util');show('vProfile',v==='profile');show('vSettings',v==='settings');show('vWeather',v==='weather');show('vNotes',v==='notes');show('vBene',v==='bene');show('vTpl',v==='tpl');show('vReview',v==='review');
 document.querySelectorAll('#tabs button').forEach(function(b){b.setAttribute('aria-current',b.dataset.go===(v==='review'||v==='weather'||v==='notes'||v==='bene'?'home':v==='profile'?'settings':v==='tpl'?'util':v)?'true':'false')});
 $('title').textContent=v==='manage'?'Manage schemes':v==='home'?homeTitle():v==='profile'?'Profile':v==='settings'?'Settings':v==='weather'?'Weather log':v==='notes'?'Notes':v==='bene'?'Beneficiaries':v==='tpl'?'Customise form':v==='review'?'Monthly review':v==='util'?'Utilisation':'Daily pump operation';
 if(v==='manage'){draft=null;show('mEdit',false);show('mHome',true);$('mMsg').textContent='';renderManage()}
 else if(v==='home'){homeSub();renderWeather();tkBadge()}else if(v==='settings'){stMode='view';rcMode='view';rcEditId=null;renderSettings()}else if(v==='tpl')renderTpl();else if(v==='bene'){bnEditId=null;show('bnEdit',false);show('bnHome',true);renderBene()}else if(v==='notes'){ntEditId=null;tkEditId=null;show('ntEdit',false);show('tkHome',false);show('tkEdit',false);show('ntHome',true);renderNtTabs('notes');renderNotes()}else if(v==='weather'){wlMonth=dkey(new Date()).slice(0,7);renderWeatherLog()}else if(v==='profile'){pfMode='view';renderProfile()}else if(v==='review')renderHome();else if(v==='util')renderUtil();else refresh();
 window.scrollTo(0,0);
}
function renderManage(){
 $('sCount').textContent=R.schemes.count()?'Schemes · '+R.schemes.count():'Schemes';
 $('sList').innerHTML=R.schemes.count()?R.schemes.all().map(function(s){
  var names=s.points.map(function(p){var u=mapUrl(p.link,p.co);return u?'<a class="lk" href="'+esc(u)+'" target="_blank" rel="noopener" aria-label="Open '+esc(p.name)+' in Google Maps">'+IPIN+esc(p.name)+'</a>':esc(p.name)}).join(', ');
  return'<div class="panel"><div class="row sp"><div style="min-width:0"><b class="sn">'+esc(s.name)+'</b>'+(s.uin?'<div class="note" style="margin:2px 0 0">UIN '+esc(s.uin)+'</div>':'')+'</div><button type="button" class="sm" data-edit="'+s.id+'">Edit</button></div>'
  +'<div class="tags"><span class="tg">'+esc(s.type)+'</span><span class="tg">'+s.cap+' m³/h</span><span class="tg '+(s.power==='solar'?'sol':'el')+'">'+(s.power==='solar'?'Solar':'Electric')+'</span><span class="tg">'+s.points.length+(s.points.length===1?' point':' points')+'</span></div>'
  +'<p class="pts">'+names+'</p></div>';
 }).join(''):'<div class="panel" style="text-align:center;padding:28px 16px"><b class="ct">No schemes yet</b><button type="button" class="pri" data-new="1">Add a scheme</button></div>';
}
function startEdit(id){
 var sc=R.schemes.byId(id);
 draft=sc?JSON.parse(JSON.stringify(sc)):{id:null,name:'',uin:'',type:'STW',cap:DEF.STW,power:'solar',points:[{id:null,name:'Point 1'}]};
 draft.removed=[];show('mHome',false);show('mEdit',true);renderEditor();window.scrollTo(0,0);
}
function renderEditor(){
 var d=draft,o=TYPES.map(function(t){return'<option'+(t===d.type?' selected':'')+'>'+t+'</option>'}).join('');
 var h='<h2 class="h2">'+(d.id?'Edit scheme':'New scheme')+'</h2><div class="panel">'
 +'<label for="eName">Scheme name</label><input id="eName" value="'+esc(d.name)+'" placeholder="Scheme name">'
 +'<div style="margin-top:10px"><label for="eUin">UIN</label><input id="eUin" value="'+esc(d.uin||'')+'" autocapitalize="characters"></div>'
 +'<div style="margin-top:10px"><label for="eType">Pump type</label><select id="eType">'+o+'</select></div>'
 +'<div style="margin-top:10px"><label for="eCap">Discharge capacity: <b id="eCv">'+d.cap+'</b> m³/h</label><input type="range" id="eCap" min="1" max="60" step="1" value="'+d.cap+'"></div>'
 +'<div style="margin-top:10px"><label id="ePwL">Power source</label><div class="seg" role="radiogroup" aria-labelledby="ePwL">'
 +'<label><input type="radio" name="ePw" value="solar"'+(d.power==='solar'?' checked':'')+'><span>Solar</span></label>'
 +'<label><input type="radio" name="ePw" value="electric"'+(d.power==='electric'?' checked':'')+'><span>Electric</span></label></div>'
 +'</div></div>'
 +'<h2 class="h2">Points</h2>';
 d.points.forEach(function(p,i){h+='<div class="panel" data-pi="'+i+'"><div class="row"><div><label>Point '+(i+1)+' name or no.</label><input data-k="pname" value="'+esc(p.name)+'"></div><button type="button" class="sm" data-rm="'+i+'">Remove</button></div><details style="margin-top:10px"><summary style="cursor:pointer;min-height:32px"><b>Location (optional)</b>'+(p.link||p.co?' <span class="tg">Added</span>':'')+'</summary><label style="margin-top:8px">Google Maps link</label><input data-k="plink" type="url" inputmode="url" autocomplete="off" placeholder="https://maps.app.goo.gl/…" value="'+esc(p.link||'')+'"><label style="margin-top:10px">Coordinates</label><input data-k="pco" autocomplete="off" placeholder="26.7271, 94.6372" value="'+esc(p.co||'')+'"></details></div>'});
 h+='<button type="button" id="addPt" style="width:100%">Add another point</button>';
 if(d.removed.length)h+='<p class="note">Removed points and their entries are deleted when you save.</p>';
 h+='<p class="err hide" id="eErr" role="alert"></p><div class="actions"><button type="button" id="eCancel">Cancel</button><button type="button" class="pri" id="eSave">Save scheme</button></div>';
 if(d.id)h+='<button type="button" id="eDel" class="sm dng">Delete scheme and all its points</button>';
 $('mEdit').innerHTML=h;
}
function saveDraft(){
 var d=draft,er=$('eErr'),i,names={};
 function bad(t){er.textContent=t;show('eErr',true);er.scrollIntoView({block:'center'})}
 d.name=d.name.trim();d.uin=(d.uin||'').trim();
 if(!d.name)return bad('Enter the scheme name.');
 if(d.uin){var clash=R.schemes.find(function(s){return s.id!==d.id&&(s.uin||'').toLowerCase()===d.uin.toLowerCase()});
  if(clash)return bad('UIN '+d.uin+' is already used by “'+clash.name+'”.')}
 if(!d.points.length)return bad('Add at least one point.');
 for(i=0;i<d.points.length;i++){
  var n=d.points[i].name.trim();
  if(!n)return bad('Enter a name or number for Point '+(i+1)+'.');
  if(names[n.toLowerCase()])return bad('Two points are named “'+n+'”. Give each point its own name.');
  names[n.toLowerCase()]=1;
  var pl=(d.points[i].link||'').trim(),pc=(d.points[i].co||'').trim();
  if(pl&&!okLink(pl))return bad('Point '+(i+1)+': paste a Google Maps link, or leave it blank.');
  if(pc&&!parseCo(pc))return bad('Point '+(i+1)+': coordinates look like 26.7271, 94.6372.');
 }
 var pts=d.points.map(function(p,i){return{id:p.id||Irriga.newId('p'),name:p.name.trim(),link:(p.link||'').trim(),co:(p.co||'').trim()}});
 var sc=d.id?R.schemes.byId(d.id):null;
 if(sc){d.removed.forEach(dropData)}else{sc={id:Irriga.newId('s')};R.schemes.add(sc)}
 sc.name=d.name;sc.uin=d.uin;sc.type=d.type;sc.cap=+d.cap;sc.power=d.power;sc.points=pts;
 var keep=S.cur===sc.id&&pts.some(function(p){return p.id===S.pt});
 S.cur=sc.id;if(!keep)S.pt=pts[0].id;
 save();draft=null;show('mEdit',false);show('mHome',true);renderManage();window.scrollTo(0,0);
 mSay('Saved “'+sc.name+'”. Open Daily report to fill in days.');
}
function deleteScheme(){
 var id=draft.id,sc=R.schemes.byId(id);
 sc.points.forEach(function(p){dropData(p.id)});
 R.util.dropScheme(id);
 R.schemes.remove(id);
 if(S.cur===id){S.cur=null;S.pt=null}
 save();draft=null;show('mEdit',false);show('mHome',true);renderManage();mSay('Scheme deleted.');
}
function onEd(e){
 var t=e.target,card;
 if(t.id==='eName'){draft.name=t.value;return}
 if(t.id==='eUin'){draft.uin=t.value;return}
 if(t.id==='eType'){draft.type=t.value;draft.cap=DEF[t.value]||15;$('eCap').value=draft.cap;$('eCv').textContent=draft.cap;return}
 if(t.id==='eCap'){draft.cap=+t.value;$('eCv').textContent=t.value;return}
 if(t.name==='ePw'){draft.power=t.value;return}
 if(t.dataset.k==='pname'||t.dataset.k==='plink'||t.dataset.k==='pco'){card=t.closest('[data-pi]');draft.points[+card.dataset.pi][{pname:'name',plink:'link',pco:'co'}[t.dataset.k]]=t.value}
}

/* autofill */
function runsOf(r){return r?r.t.filter(function(p){return tm(p[0])!==null&&tm(p[1])!==null&&tm(p[1])>tm(p[0])}).map(function(p){return[tm(p[0]),tm(p[1])]}):[]}
function targets(all,rainy){
 var n=days(),p=S.month.split('-'),now=new Date(),last=n,mm=+p[0]*12+ +p[1]-1,cm=now.getFullYear()*12+now.getMonth(),o=[];
 if(!all){if(mm>cm)last=0;else if(mm===cm)last=Math.min(n,now.getDate())}
 for(var i=1;i<=last;i++){var r=rec(i);var emp=!r||(!dayMins(r)&&!r.r&&!r.x);if(emp&&((dayWx(i)==='rainy')===!!rainy))o.push(i)}
 return o;
}
function picks(){return[].slice.call(document.querySelectorAll('#chips input:checked')).map(function(x){return+x.value})}
function allMode(){return document.querySelector('input[name=rng]:checked').value==='all'}
var skipSel={};
function wdOf(d){var q=S.month.split('-');return new Date(+q[0],+q[1]-1,d).getDay()}
function renderSkip(){
 var t=targets(allMode()),h='',q=S.month.split('-');
 Object.keys(skipSel).forEach(function(k){if(t.indexOf(+k)<0)delete skipSel[k]});
 t.forEach(function(d){
  var w=new Date(+q[0],+q[1]-1,d).toLocaleDateString('en-GB',{weekday:'long'});
  h+='<label class="dc" title="'+w+'"><input type="checkbox" value="'+d+'"'+(skipSel[d]?' checked':'')+' aria-label="Day '+d+', '+w+'"><span>'+d+'</span></label>';
 });
 $('skipGrid').innerHTML=h||'<p class="note" style="grid-column:1/-1;margin:0">No empty days in this range.</p>';
 document.querySelectorAll('#wkBtns button').forEach(function(b){
  var ds=t.filter(function(d){return wdOf(d)===+b.dataset.wk});
  b.setAttribute('aria-pressed',ds.length&&ds.every(function(d){return skipSel[d]})?'true':'false');
  b.disabled=!ds.length;
 });
}
function autoInfo(){
 var n=picks().length,t=targets(allMode()),sk=t.filter(function(d){return skipSel[d]}).length,fill=t.length-sk,m=document.querySelector('input[name=skm]:checked').value,parts=[];
 show('skipReasonBox',m==='off');
 $('autoGo').disabled=!t.length||(fill>0&&n<2);
 if(!t.length){$('autoCount').textContent='No empty days to fill in this range.';return}
 if(fill>0&&n<2){$('autoCount').textContent='Select at least 2 days to copy from.';return}
 if(fill)parts.push('fill '+fill+' empty day'+(fill>1?'s':''));
 if(sk)parts.push((m==='off'?'mark ':'remove ')+sk+' day'+(sk>1?'s':'')+(m==='off'?' as off':' from the sheet'));
 var rn=targets(allMode(),true).length;$('autoCount').textContent='Will '+parts.join(' and ')+(rn?', skipping '+rn+' rainy '+(rn>1?'days':'day'):'')+'.';
}
function openAuto(){
 var n=days(),h='',srcs=[],i;
 for(i=1;i<=n;i++){var r=rec(i);if(r&&!r.a&&dayMins(r)&&runsOf(r).length)srcs.push(i)}
 var sel=srcs.slice(-3);
 srcs.forEach(function(i){h+='<label class="chip"><input type="checkbox" value="'+i+'"'+(sel.indexOf(i)>-1?' checked':'')+'> Day '+i+' · '+fmt(dayMins(rec(i)))+'</label>'});
 $('chips').innerHTML=h||'<p class="note">Fill in at least 2 days yourself first, then come back.</p>';
 skipSel={};show('autoBox',true);renderSkip();autoInfo();$('autoBox').scrollIntoView({block:'nearest'});
}
function picker(tpl,shuf){
 var deck=[],i=0;
 return function(){
  if(!shuf)return tpl[(i++)%tpl.length];
  if(!deck.length){deck=tpl.map(function(_,k){return k});for(var j=deck.length-1;j>0;j--){var m=Math.floor(Math.random()*(j+1)),t=deck[j];deck[j]=deck[m];deck[m]=t}}
  return tpl[deck.pop()];
 };
}
function genRuns(runs,lo,hi,vary){
 var sh=vary==='more'?4:2,jt=vary==='more'?2:1,t,o;
 function rn(k){return(Math.floor(Math.random()*(2*k+1))-k)*5}
 function ok(a){var i;for(i=0;i<a.length;i++){if(a[i][0]<lo||a[i][1]>hi||a[i][1]-a[i][0]<10)return false;if(i&&a[i][0]<=a[i-1][1])return false}return true}
 function copy(){return runs.map(function(x){return[x[0],x[1]]})}
 if(vary==='off')return ok(runs)?copy():null;
 for(t=0;t<14;t++){
  var dl=rn(sh);
  o=runs.map(function(x){return[Math.round((x[0]+dl+rn(jt))/5)*5,Math.round((x[1]+dl+rn(jt))/5)*5]});
  if(ok(o))return o;
 }
 return ok(runs)?copy():null;
}
function shuffleAgain(){
 if(!lastAuto||lastAuto.key!==key()){say('Run autofill first.');return}
 var tpl=lastAuto.ids.map(function(i){return runsOf(rec(i))}).filter(function(x){return x.length}),lo=solar()?SOL_LO:0,hi=solar()?SOL_HI:1439,n=0;
 if(!tpl.length){say('The reference days are empty now.');return}
 var vary=document.querySelector('input[name=avar]:checked').value,pk=picker(tpl,true),m=R.dpo.getMonth(S.pt,S.month)||{};
 Object.keys(m).forEach(function(d){
  var r=m[d];if(!r||!r.a||!dayMins(r)||dayWx(d)==='rainy')return;
  var out=genRuns(pk(),lo,hi,vary);if(!out)return;
  r.t=blank().t;r.sg=false;out.slice(0,3).forEach(function(q,k){r.t[k]=[tt(q[0]),tt(q[1])]});n++;
 });
 save();renderList();renderSheet();
 say(n?n+(n===1?' autofilled day':' autofilled days')+' updated with a new order.':'No autofilled days to reshuffle.');
}
function doAuto(){
 var ids=picks(),tpl=ids.map(function(i){return runsOf(rec(i))}),lo=solar()?SOL_LO:0,hi=solar()?SOL_HI:1439,c=0,o=0,x=0,fi=0;
 var mode=document.querySelector('input[name=skm]:checked').value,reason=$('skipReason').value.trim()||'Off day';
 var snap=R.dpo.snapshotMonth(S.pt,S.month),vary=document.querySelector('input[name=avar]:checked').value,pk=picker(tpl,$('autoShuf').checked);
 targets(allMode()).forEach(function(d){
  var r;
  if(skipSel[d]){
   r=rec(d,true);
   if(mode==='off'){r.t=blank().t;r.r=reason;r.a=true;o++}else{r.x=true;r.a=false;x++}
   return;
  }
  if(!tpl.length)return;
  var runs=pk();
  var out=genRuns(runs,lo,hi,vary);
  if(!out)return;
  r=rec(d,true);r.t=blank().t;
  out.slice(0,3).forEach(function(q,k){r.t[k]=[tt(q[0]),tt(q[1])]});
  r.a=true;c++;
 });
 lastAuto={key:key(),pt:S.pt,mo:S.month,snap:snap,ids:ids};save();show('autoBox',false);show('undoBtn',c+o+x>0);show('shufBtn',c>0);
 renderList();renderSheet();
 var parts=[];
 if(c)parts.push(c+' filled');if(o)parts.push(o+' set as off');if(x)parts.push(x+' removed');var rs=targets(allMode(),true).length;if(rs)parts.push(rs+' rainy skipped');
 say(parts.length?parts.join(', ')+'. Filled and off days are tagged “auto”. Review them before signing.':'Nothing changed: the picked days don’t fit this pump’s allowed hours.');
}

/* export */
function recFor(pid,d){return R.dpo.getDay(pid,S.month,d)}
function sheetName(n,used){
 var b=n.replace(/[\[\]:*?\/\\]/g,' ').trim().slice(0,28)||'Point',x=b,i=2;
 while(used[x.toLowerCase()]){x=b+' '+i++}
 used[x.toLowerCase()]=1;return x;
}
function addSheet(wb,name,sc,p,items){
 var ws=wb.addWorksheet(name,{pageSetup:{paperSize:9,orientation:'landscape',scale:75,margins:{left:.41,right:.38,top:.33,bottom:.28,header:.3,footer:.3}}});
 var bd={left:{style:'thin'},right:{style:'thin'},top:{style:'thin'},bottom:{style:'thin'}};
 var B={name:'Calibri',size:11,bold:true},N={name:'Calibri',size:11},ctr={horizontal:'center',vertical:'middle'},r,c;
 ws.pageSetup.printArea='A1:K21';
 ws.columns=TW.map(function(w){return{width:w}});
 function put(a,v,font,al,border){var x=ws.getCell(a);if(v!==undefined&&v!==null)x.value=v;x.font=font;if(al)x.alignment=al;if(border)x.border=bd;return x}
 put('A1','REPORT OF DAILY PUMP OPERATION ',B,{horizontal:'center'});
 put('A2','For the Month: '+monthName(),B,{horizontal:'left',vertical:'middle',shrinkToFit:true});
 put('A3','NAME OF SCHEME/Point No: '+sc.name+(sc.uin?' (UIN '+sc.uin+')':'')+' / '+p.name,B,{horizontal:'left',vertical:'middle',shrinkToFit:true});
 var hw={horizontal:'center',vertical:'middle',wrapText:true};
 put('A5','Date',B,ctr,true);put('B5','OPERATION TIME OF PUMP',B,ctr,true);
 put('H5','If not Operation Pump, Reason for',B,hw,true);put('I5','Operator Siganture ',B,hw,true);put('J5','Siganture SA',B,hw,true);put('K5','Remarks',B,ctr,true);
 ['A6','H6','I6','J6','K6'].forEach(function(a){put(a,null,B,hw,true)});
 ['From','TO','From','TO','From','TO'].forEach(function(t,i){put(String.fromCharCode(66+i)+'6',t,B,ctr,true)});
 ['A1:K1','A2:C2','A3:D3','A5:A6','B5:G5','H5:H6','I5:I6','J5:J6','K5:K6'].forEach(function(m){ws.mergeCells(m)});
 ws.getRow(2).height=20.25;ws.getRow(3).height=21.75;ws.getRow(4).height=3;ws.getRow(6).height=30;
 for(r=0;r<PER;r++){
  var it=items[r],row=7+r;
  ws.getRow(row).height=40.5;
  if(it&&it.r.sg&&S.sign){
   if(wb._sg===undefined)wb._sg=wb.addImage({base64:S.sign,extension:'png'});
   var dm=S.signDim||{w:140,h:44},k2=Math.min(140/dm.w,44/dm.h,1);
   ws.addImage(wb._sg,{tl:{col:9.08,row:row-1+0.1},ext:{width:Math.round(dm.w*k2),height:Math.round(dm.h*k2)}});
  }
  for(c=0;c<11;c++){
   var cell=put(String.fromCharCode(65+c)+row,null,N,{horizontal:'center',vertical:'middle',wrapText:true},true);
   if(!it)continue;
   if(c===0)cell.value=it.d;
   else if(c<=6){var m=tm(it.r.t[Math.floor((c-1)/2)][(c-1)%2]);if(m!==null){cell.value=m/1440;cell.numFmt='hh:mm'}}
   else if(c===7&&it.r.r)cell.value=it.r.r;
   else if(c===10&&it.r.m)cell.value=it.r.m;
  }
 }
}
function saveFile(name,blob){
 var u=(window.claude&&window.claude.use)?window.claude.use('downloads'):Promise.resolve(undefined);
 return u.then(function(d){
  if(d)return d.save({filename:name,data:blob}).then(function(){return'saved'},function(e){return e&&e.code==='declined'?'declined':'failed'});
  if(d===null)return'failed';
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);document.body.removeChild(a)},1000);return'saved';
 },function(){return'failed'});
}
function exportXlsx(){
 var sc=curS(),p=cur();
 if(!p){say('Add a scheme and a point first.');return}
 if(typeof ExcelJS==='undefined'){say('The Excel export tool did not load. Check your connection, or use Copy for Excel.');return}
 toast('Preparing your file…','info');
 var all=document.querySelector('input[name=xs]:checked').value==='all',list=all?sc.points:[p],used={},wb=new ExcelJS.Workbook(),count=0,n=days();
 list.forEach(function(q){
  var items=[],i,k;
  for(i=1;i<=n;i++){var r=recFor(q.id,i)||blank();if(!r.x)items.push({d:i,r:r})}
  var pages=Math.max(1,Math.ceil(items.length/PER));
  for(k=0;k<pages;k++){
   addSheet(wb,sheetName(q.name.slice(0,22)+(pages>1?' - '+(k+1):''),used),sc,q,items.slice(k*PER,k*PER+PER));count++;
  }
 });
 var fn=('DPO '+sc.name+(all?'':' '+p.name)+' '+S.month).replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_');
 wb.xlsx.writeBuffer().then(function(buf){
  var blob=new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  return saveFile((fn.length>8?fn:'DPO_report_'+S.month)+'.xlsx',blob);
 }).then(function(r){
  say(r==='saved'?'Exported '+count+(count>1?' sheets':' sheet')+'. Open in Excel, or upload to Google Drive and open with Google Sheets.':r==='declined'?'Export cancelled.':'Saving files is not available here. Use Copy for Excel and paste into a sheet.');
 },function(){say('The export failed. Try again, or use Copy for Excel.')});
}

/* utilisation */
var CROPS=['Regular Ahu','Sali traditional','Sali HYV','Bao paddy','Jute','Maize','Sugarcane','Early Ahu','Ahu HYV','Wheat','Oil seed','Pulses','Bodo paddy','Rabi vegetables','Kharif vegetables','Others'];
function monthLabel(m){return Calc.monthLabel(m)}
function nv(v){return Calc.nv(v)}
function sumv(l){return Calc.sumv(l)}
function fd(d){return Calc.fd(d)}
function utKey(){return S.ut.s+'|'+S.ut.m}
function utRec(){
 var r=R.util.get(S.ut.s,S.ut.m);if(r)return r;
 var lb=R.util.latestBefore(S.ut.s,S.ut.m),best=lb?lb.rec:null;
 return{date:'',pot:best?best.pot:'',prog:best?best.prog:'',volo:'',f:{},r:{},c:{gen:'',sc:'',st:'',obc:''},tpl:best&&best.tpl?best.tpl:'kharif',carried:best?lb.month:null};
}
function utSave(){return R.util.ensure(S.ut.s,S.ut.m,function(){var r=utRec();delete r.carried;return r})}
function utVol(sc,month){return Rep.utilVolume(sc,month)}
function utScheme(){return R.schemes.byId(S.ut.s)}
function defTpl(){
 return{id:'kharif',name:'Kharif season',builtin:true,title:'STATEMENT ON MONTHLY UTILISATION OF IRRIGATION POTENTIAL',
  L:{month:'REPORT FOR THE MONTH OF',date:'DATE OF REPORTING',scheme:'Name of Irrigation Scheme',uin:'Scheme UIN',sub:'Name of Sub Division',div:'Name of Division',pot:'Irrigation Potential currently available',prog:'Programme of utilisation fixed for the scheme for the current season',vol:'Volume# of water supplied during the current month'},
  U:{area:'Hectares',vol:'cubic meter'},
  H:{crop:'Name of Crop',fresh:'* Fresh Area irrigated during the current month(Ha)',rew:'** Previously irrigated area rewatered during the current month (Ha)',cult:'Cultivators benefitted corresponding to the total fresh area covered during the',cat:'Category',nos:'Nos.',total:'TOTAL',ctotal:'Total'},
  crops:CROPS.map(function(n,i){return{id:String(i),name:n}}),
  cats:[['gen','General'],['sc','Scheduled Caste'],['st','Scheduled Tribe'],['obc','OBC']],
  notes:['* Excluding plots already covered in previous months during the current Crop Season','**Area earlier irrigated in the current Crop Season but re-irrigated during the current month also','# Volume = discharge at intake/main canal/tubewell x duration of supply'],
  sig:['Name & Signature of A.E.E.','Name & Signature of Section Officer','verifying and approving']};
}
function allTpls(){return[defTpl()].concat(R.templates.all())}
function tplById(id){return allTpls().filter(function(x){return x.id===id})[0]||defTpl()}
function utModel(){var r=utRec();return Rep.utilModel({scheme:utScheme(),month:S.ut.m,rec:r,tpl:tplById(r.tpl),org:{sub:R.org.sub(),div:R.org.div()}})}
function utHTML(m){
 var t=m.t,e=esc,b='b',bb='b bd',h='<table class="ut"><colgroup>'+'<col style="width:14.2857%">'.repeat(7)+'</colgroup>';
 function c(x,k,sp){return'<td'+(sp?' colspan="'+sp+'"':'')+(k?' class="'+k+'"':'')+'>'+x+'</td>'}
 function tr(x,ht){return'<tr'+(ht?' style="height:'+ht+'"':'')+'>'+x+'</tr>'}
 function two(l,v){return tr(c(e(l),bb,2)+c(':',bb)+c(e(v),b)+c('',b)+c('',b)+c('',b))}
 function wide(l,v){return tr(c(e(l),bb,2)+c(':',bb)+c(e(v),b,4))}
 function ar(l,v,u,ht){return tr(c(e(l),bb,2)+c(':',bb)+c(e(v),b)+c(e(u),bb)+c('',null,2),ht)}
 var vd=m.vol===''?'':Number(m.vol).toLocaleString('en-IN');
 h+=tr(c(e(t.title),bb+' ct tt',7));
 h+=two(t.L.month,m.month)+two(t.L.date,m.date);
 h+=wide(t.L.scheme,m.name)+wide(t.L.uin,m.uin)+wide(t.L.sub,m.sub)+wide(t.L.div,m.div);
 h+=ar(t.L.pot,m.pot,t.U.area,'11mm')+ar(t.L.prog,m.prog,t.U.area,'16mm')+ar(t.L.vol,vd,t.U.vol,'11mm');
 h+=tr(c('',null,7),'4mm');
 h+=tr(c(e(t.H.crop),b+' bot hd')+c(e(t.H.fresh),b+' hd')+c(e(t.H.rew),b+' ct hd',2)+c('')+c(e(t.H.cult),b+' ct hd',2),'26mm');
 var rows=m.crops.concat([{n:t.H.total,f:m.tf,r:m.tr}]),cats=[[t.H.cat,t.H.nos]].concat(m.cat,[[t.H.ctotal,m.ctot]]),R=Math.max(rows.length,cats.length),i;
 for(i=0;i<R;i++){
  var x=rows[i],k=cats[i];
  h+=tr((x?c(e(x.n),b)+c(e(x.f),b)+c(e(x.r),b,2):c('',null,4))+c('')+(k?c(e(k[0]),b)+c(e(k[1]),b):c('',null,2)));
 }
 h+=tr(c('',null,7),'4mm');
 t.notes.filter(Boolean).forEach(function(n){h+=tr(c(e(n),null,7))});
 h+=tr(c('',null,7),'14mm');
 h+=tr(c(e(t.sig[0]),'bot',2)+c('')+c('')+c(e(t.sig[1]),'ct',2)+c(''),'12mm');
 if(t.sig[2])h+=tr(c(e(t.sig[2]),null,2)+c('',null,5));
 return h+'</table>';
}
function utExcel(m){
 var t=m.t,wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Utilisation',{pageSetup:{paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:1,margins:{left:.5,right:.5,top:.6,bottom:.6,header:.3,footer:.3}}});
 var thin={style:'thin'},bd={left:thin,right:thin,top:thin,bottom:thin},B={name:'Calibri',size:11,bold:true},N={name:'Calibri',size:11},L='ABCDEFG';
 ws.columns=[17,17,17,17,17,17,17].map(function(w){return{width:w}});
 function nz(x){return x===''?null:Number(x)}
 function put(a,v,bold,al){var x=ws.getCell(a);if(v!==null&&v!==undefined&&v!=='')x.value=v;x.font=bold?B:N;x.alignment=al||{vertical:'middle',wrapText:true}}
 function box(r,f,to){for(var i=f;i<=to;i++)ws.getCell(L[i-1]+r).border=bd}
 function mg(x){ws.mergeCells(x)}
 function ht(r,v){ws.getRow(r).height=v}
 var CC={horizontal:'center',vertical:'middle',wrapText:true},r;
 put('A1',t.title,true,{horizontal:'center',vertical:'middle',wrapText:false});box(1,1,7);mg('A1:G1');ht(1,18.75);
 function two(r,l,v){put('A'+r,l,true);put('C'+r,':',true);put('D'+r,v,false);box(r,1,7);mg('A'+r+':B'+r);ht(r,15.75)}
 function wide(r,l,v){put('A'+r,l,true);put('C'+r,':',true);put('D'+r,v,false);box(r,1,7);mg('A'+r+':B'+r);mg('D'+r+':G'+r);ht(r,15.75)}
 function area(r,l,v,u,h){put('A'+r,l,true);put('C'+r,':',true);put('D'+r,nz(v),false);put('E'+r,u,true);box(r,1,5);mg('A'+r+':B'+r);ht(r,h)}
 two(2,t.L.month,m.month);two(3,t.L.date,m.date);
 wide(4,t.L.scheme,m.name);wide(5,t.L.uin,m.uin);wide(6,t.L.sub,m.sub);wide(7,t.L.div,m.div);
 area(8,t.L.pot,m.pot,t.U.area,30);area(9,t.L.prog,m.prog,t.U.area,45);area(10,t.L.vol,m.vol,t.U.vol,30);
 put('A12',t.H.crop,false,{vertical:'bottom',wrapText:true});put('B12',t.H.fresh,false,CC);put('C12',t.H.rew,false,CC);put('F12',t.H.cult,false,CC);
 box(12,1,4);box(12,6,7);mg('C12:D12');mg('F12:G12');ht(12,78);
 var rows=m.crops.concat([{n:t.H.total,f:m.tf,r:m.tr}]),cats=[[t.H.cat,t.H.nos]].concat(m.cat,[[t.H.ctotal,m.ctot]]),R=Math.max(rows.length,cats.length),i;
 for(i=0;i<R;i++){
  r=13+i;var x=rows[i];
  if(x){put('A'+r,x.n,false);put('B'+r,nz(x.f),false,{vertical:'middle'});put('C'+r,nz(x.r),false,{vertical:'middle'});box(r,1,4);mg('C'+r+':D'+r)}
  ht(r,15.75);
  if(cats[i]){put('F'+r,cats[i][0],false);put('G'+r,i===0?cats[i][1]:nz(cats[i][1]),false);box(r,6,7)}
 }
 r=13+R+1;
 t.notes.filter(Boolean).forEach(function(n){put('A'+r,n,false,{vertical:'middle',wrapText:false});mg('A'+r+':G'+r);r++});
 r+=3;
 put('A'+r,t.sig[0],false,{vertical:'bottom'});mg('A'+r+':B'+r);put('E'+r,t.sig[1],false,CC);mg('E'+r+':F'+r);ht(r,33);
 if(t.sig[2]){r++;put('A'+r,t.sig[2],false);mg('A'+r+':B'+r)}
 ws.pageSetup.printArea='A1:G'+r;
 return wb;
}
function usay(t){$('utMsg').textContent=t;toast(t)}
function inp(u,label,val,type,ph){return'<div style="margin-top:10px"><label>'+label+'</label><input data-u="'+u+'" type="'+type+'" value="'+esc(val||'')+'"'+(type==='number'?' inputmode="decimal" min="0" step="any"':'')+(ph?' placeholder="'+ph+'"':'')+'></div>'}
function kv(k,v){return'<div class="kv"><span>'+k+'</span>'+v+'</div>'}
function liveUt(){
 var m=utModel();
 $('utTot').textContent='Total fresh: '+(m.tf||'–')+' Ha · Total re-watered: '+(m.tr||'–')+' Ha';
 $('utCt').textContent='Total cultivators: '+(m.ctot||'–');
 $('utPrevBox').innerHTML=utHTML(m);
}
function renderUtil(){
 var body=$('utBody');
 if(!R.schemes.count()){
  $('utScheme').innerHTML='<option>No scheme yet</option>';$('utScheme').disabled=true;$('utMonth').disabled=true;
  body.innerHTML='<div class="panel"><p class="note" style="margin:0 0 10px">Add a scheme to prepare its utilisation statement.</p><button type="button" class="pri" data-go="manage">Set up schemes</button></div>';return;
 }
 $('utScheme').disabled=false;$('utMonth').disabled=false;
 var sid=S.ut.s;
 if(!R.schemes.has(sid))sid=R.schemes.has(S.cur)?S.cur:R.schemes.first().id;
 S.ut.s=sid;S.ut.m=S.ut.m||S.month;
 $('utScheme').innerHTML=opts(R.schemes.all(),sid,function(x){return x.name});$('utMonth').value=S.ut.m;
 var sc=utScheme(),r=utRec(),t=tplById(r.tpl),V=utVol(sc,S.ut.m),h='';
 h+='<div class="panel"><div class="row"><div><label for="utTpl">Form</label><select id="utTpl" data-u="tpl">'+allTpls().map(function(x){return'<option value="'+x.id+'"'+(x.id===t.id?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></div><button type="button" class="sm" id="utCust">Customise</button></div></div>';
 h+='<div class="panel"><b class="ct">Taken from the app</b>'
  +kv('Report for the month',esc(monthLabel(S.ut.m)))+kv('Name of irrigation scheme',esc(sc.name))
  +kv('Scheme UIN',sc.uin?esc(sc.uin):'Not set. Add it under Schemes.')
  +kv('Volume of water supplied',V.mins?V.vol.toLocaleString('en-IN')+' m³ ('+fmt(V.mins)+' at '+sc.cap+' m³/h, from the daily reports)':'No runs recorded in the daily reports for this month. The cell stays blank unless you enter a volume below.')
  +(V.auto?'<p class="note">Includes '+V.auto+(V.auto===1?' autofilled entry':' autofilled entries')+'. Check them before submitting.</p>':'')+'</div>';
 h+='<div class="panel"><b class="ct">Fill in the rest</b>'
  +inp('date','Date of reporting',r.date,'date')+inp('sub','Name of sub division',R.org.sub(),'text')+inp('div','Name of division',R.org.div(),'text')
  +inp('pot','Irrigation potential currently available (Ha)',r.pot,'number')+inp('prog','Programme of utilisation fixed for the current season (Ha)',r.prog,'number')
  +(r.carried?'<p class="note">Potential and programme are carried over from '+esc(monthLabel(r.carried))+'. Edit them if they changed.</p>':'')
  +inp('volo','Volume of water supplied, if different (m³)',r.volo,'number','Leave blank to use the figure above')+'</div>';
 h+='<div class="panel"><b class="ct">Crops</b><div class="crow"><span></span><label>Fresh area (Ha)</label><label>Re-watered (Ha)</label></div>';
 t.crops.forEach(function(c){h+='<div class="crow"><span>'+esc(c.name)+'</span><input data-u="f.'+c.id+'" type="number" inputmode="decimal" min="0" step="any" aria-label="'+esc(c.name)+' fresh area" value="'+esc(r.f[c.id]||'')+'"><input data-u="r.'+c.id+'" type="number" inputmode="decimal" min="0" step="any" aria-label="'+esc(c.name)+' re-watered area" value="'+esc(r.r[c.id]||'')+'"></div>'});
 h+='<p class="note" id="utTot"></p>'+(t.notes.filter(Boolean).length?'<p class="note">'+t.notes.filter(Boolean).map(esc).join('<br>')+'</p>':'')+'</div>';
 h+='<div class="panel"><b class="ct">Cultivators benefitted</b><div class="pair" style="margin-top:0">'+t.cats.map(function(c){return'<div><label>'+esc(c[1])+'</label><input data-u="c.'+c[0]+'" type="number" inputmode="numeric" min="0" step="1" value="'+esc(r.c[c[0]]||'')+'"></div>'}).join('')+'</div>'+benLine()+'<p class="note" id="utCt"></p></div>';
 h+='<details class="panel"><summary style="cursor:pointer;min-height:32px"><b>Preview statement</b></summary><div style="background:#fff;padding:8px;margin-top:8px;overflow-x:auto;border-radius:6px"><div id="utPrevBox" style="min-width:680px"></div></div></details>'
  +'<div class="actions"><button type="button" id="utPrint">Print form</button><button type="button" class="pri" id="utXlsx">Export .xlsx</button></div><button type="button" id="utSend" style="width:100%;margin-top:8px">Send to officials</button>';
 body.innerHTML=h;liveUt();
}
function utInput(e){
 var u=e.target.dataset.u;if(!u)return;
 var q=u.split('.'),r;
 if(u==='tpl'){r=utSave();r.tpl=e.target.value;save();renderUtil();return}
 if(u==='sub'||u==='div'){if(Irriga.Policy.canEditOrg(S.profile))R.org.set(u,e.target.value)}
 else{
  r=utSave();
  if(q.length===1)r[u]=e.target.value;
  else if(q[0]==='c')r.c[q[1]]=e.target.value;
  else r[q[0]][q[1]]=e.target.value;
 }
 save();liveUt();
}
function utPrint(){
 $('usheet').innerHTML=utHTML(utModel());document.body.classList.add('pu');
 try{window.print()}catch(e){document.body.classList.remove('pu');usay('Printing is blocked here. Open this page in your browser and try again.')}
}
function utExport(){
 if(typeof ExcelJS==='undefined'){usay('The Excel export tool did not load. Check your connection and try again.');return}
 toast('Preparing your file…','info');
 var m=utModel(),wb=utExcel(m),fn=('Utilisation '+m.name+' '+S.ut.m).replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_');
 wb.xlsx.writeBuffer().then(function(buf){
  return saveFile((fn.length>14?fn:'Utilisation_'+S.ut.m)+'.xlsx',new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 }).then(function(r){usay(r==='saved'?'Exported. Open it in Excel, or upload it to Google Drive and open with Google Sheets.':r==='declined'?'Export cancelled.':'Saving files is not available here. Use Print form instead.')},function(){usay('The export failed. Try again.')});
}

/* history, retention and backup */
var pendBk=null,histNote='';
function monthKey(back){var d=new Date(),x=new Date(d.getFullYear(),d.getMonth()-back,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')}
function oldKeys(){return R.retention.before(monthKey(12))}
function pruneOld(){
 var o=oldKeys();
 o.forEach(function(x){R.retention.remove(x)});
 histNote='Deleted '+o.length+' saved '+(o.length===1?'report':'reports')+' older than 12 months.';
 save();renderHome();
}
function histHTML(sc){
 var h='<details class="panel"><summary style="cursor:pointer;min-height:32px"><b>Past reports</b> <span class="note">· this month and the past 12 months</span></summary>',i;
 for(i=0;i<=12;i++){
  var m=monthKey(i),D=rvData(sc,m),tot=0,run=0,rc=0;
  D.days.forEach(function(d){tot+=d.mins;if(d.status==='run'){run++;rc++}else if(d.status==='off')rc++});
  h+='<div class="kv" style="margin-top:8px"><b>'+esc(monthLabel(m))+'</b><span style="margin:2px 0 6px">'
   +(rc?'Daily report: '+run+(run===1?' day run':' days run')+' · '+fmt(tot)+' · '+Math.round(tot/60*sc.cap).toLocaleString('en-IN')+' m³':'Daily report: none')
   +' · Utilisation: '+(R.util.has(sc.id,m)?'saved':'not saved')+'</span>'
   +'<div class="actions" style="margin-top:0"><button type="button" class="sm" data-hd="'+m+'">Daily report</button><button type="button" class="sm" data-hu="'+m+'">Utilisation</button><button type="button" class="sm" data-hr="'+m+'">Review</button></div></div>';
 }
 h+='';
 var n=oldKeys().length,lb='Delete reports older than 12 months ('+n+')';
 if(n)h+='<button type="button" class="sm dng" id="rvPrune" data-l="'+lb+'">'+lb+'</button><p class="note">Applies to every scheme. Save a backup first if you may need them.</p>';
 if(histNote){h+='<p class="note">'+esc(histNote)+'</p>';histNote=''}
 return h+'</details>';
}
function bkDate(){return S.lastBackup?new Date(S.lastBackup).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'never'}
function renderBackup(){
 $('bkBox').innerHTML='<div class="panel"><b class="ct">Backup and restore</b><p class="note" style="margin:0 0 10px">Stored on this device only. Last backup: '+bkDate()+'.</p>'
 +'<div class="actions" style="margin-top:0"><button type="button" class="pri" id="bkExport">Save backup</button><button type="button" id="bkPick">Restore from file</button></div>'
 +'<input type="file" id="bkFile" accept=".json,application/json" class="hide"><p class="note" id="bkMsg" aria-live="polite"></p></div>';
}
function bkSay(t){var x=$('bkMsg');if(x)x.textContent=t;toast(t)}
function bkExport(){
 var iso=new Date().toISOString(),blob=new Blob([JSON.stringify({app:'dpo-report',version:1,exported:iso,state:(function(){var c=JSON.parse(JSON.stringify(S));delete c.profile;return c})()})],{type:'application/json'});
 saveFile('DPO_backup_'+iso.slice(0,10)+'.json',blob).then(function(r){
  if(r==='saved'){S.lastBackup=iso;save();renderBackup();bkSay('Backup saved. Keep the file somewhere safe, such as Google Drive.')}
  else bkSay(r==='declined'?'Backup cancelled.':'Saving files is not available here.');
 });
}
function bkRead(f){
 if(!f)return;
 var rd=new FileReader();
 rd.onload=function(){
  var o;try{o=JSON.parse(rd.result)}catch(e){o=null}
  if(!o||o.app!=='dpo-report'||!o.state||!Array.isArray(o.state.schemes)||!o.state.data){pendBk=null;bkSay('That file is not a backup from this app.');return}
  pendBk=o.state;
  var n=Object.keys(o.state.data).length+Object.keys(o.state.util||{}).length,dt=new Date(o.exported);
  $('bkMsg').innerHTML=esc('Backup from '+(isNaN(dt)?'an unknown date':dt.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}))+': '+o.state.schemes.length+(o.state.schemes.length===1?' scheme, ':' schemes, ')+n+' saved reports.')+'<br><button type="button" class="sm dng" id="bkApply">Replace my current data with this backup</button>';
 };
 rd.onerror=function(){bkSay('Could not read that file.')};
 rd.readAsText(f);
}
function bkApply(){
 if(!pendBk)return;
 var kp=S.profile,kf=S.prefs;S=pendBk;pendBk=null;S.profile=kp;S.prefs=kf||S.prefs||{accent:'teal',mode:'auto',lock:'5'};
 if(!S.rv)S.rv={s:null,m:null};if(!S.ut)S.ut={s:null,m:null};R.util.ensureStore();R.dpo.ensureStore();
 R.org.ensure(orgDef());
 open=null;draft=null;err='';lastAuto=null;
 save();renderBackup();bkSay('Backup restored.');
}
function openReport(sid,m){S.cur=sid;var sc=curS();S.pt=sc.points.length?sc.points[0].id:null;S.month=m;save();go('report')}

/* import schemes */
var IMP=[],impN=0;
function impSay(t){$('mMsg').textContent=t;toast(t)}
function csvParse(t){
 if(t.charCodeAt(0)===0xFEFF)t=t.slice(1);
 var first=t.split(/\r?\n/)[0]||'',cs=(first.match(/,/g)||[]).length,sm=(first.match(/;/g)||[]).length,tb=(first.match(/\t/g)||[]).length,d=',';
 if(sm>cs&&sm>=tb)d=';';else if(tb>cs)d='\t';
 var rows=[],row=[],f='',q=false,i,c;
 for(i=0;i<t.length;i++){
  c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;
  else if(c===d){row.push(f);f=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}
  else f+=c;
 }
 if(f!==''||row.length){row.push(f);rows.push(row)}
 return rows;
}
function nrm(x){return String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function impCols(h){
 function find(ex,co){var i,j;for(i=0;i<h.length;i++)if(ex.indexOf(h[i])>-1)return i;for(i=0;i<h.length;i++)for(j=0;j<co.length;j++)if(h[i].indexOf(co[j])>-1)return i;return-1}
 return{name:find(['schemename','nameofscheme','nameofirrigationscheme','scheme','name'],['schemename','nameofscheme']),uin:find(['uin','schemeuin','uinno'],['uin']),type:find(['pumptype','type','typeofpump'],['pumptype','typeofpump']),power:find(['powersource','powertype','powertypes','power','powersupply','source'],['power']),cap:find([],['capacity','discharge']),n:find(['numberofpoints','noofpoints','points','pointcount','pointscount','nopoints','numofpoints'],['numberofpoints','noofpoints','pointcount']),names:find(['pointnames','pointname','namesofpoints','pointlist'],['pointname'])};
}
function impBuild(rows){
 rows=rows.filter(function(r){return r.some(function(c){return String(c).trim()!==''})});
 if(!rows.length)return{err:'The file is empty.'};
 var ci=impCols(rows[0].map(nrm)),out=[],seenU={},seenN={};
 if(ci.name<0)return{err:'Could not find a “Scheme name” column in the first row. Use the template for the exact headings.'};
 rows.slice(1).forEach(function(r,i){
  function g(k){return ci[k]>-1&&r[ci[k]]!==undefined?String(r[ci[k]]).trim():''}
  var o={line:i+2,name:g('name'),uin:g('uin'),warn:[],err:'',type:null,power:null,cap:null,pts:null},t=g('type'),pw=g('power'),cp=g('cap'),n=g('n'),nm=g('names'),u,x;
  if(!o.name){o.err='Missing scheme name.';out.push(o);return}
  if(t){u=t.toUpperCase().replace(/[^A-Z]/g,'');if(['STW','MDTW','DTW','LIS'].indexOf(u)>-1)o.type=u;else{o.type='Other';if(u!=='OTHER')o.warn.push('Pump type “'+t+'” saved as Other.')}}
  if(pw){if(/sol/i.test(pw))o.power='solar';else if(/elec|grid|mains|ebl|apdcl|aseb/i.test(pw))o.power='electric';else o.warn.push('Power source “'+pw+'” not recognised.')}
  if(cp){x=parseFloat(cp);if(x>0){o.cap=Math.min(60,Math.max(1,x));if(o.cap!==x)o.warn.push('Capacity limited to 1 to 60 m³/h.')}else o.warn.push('Capacity “'+cp+'” is not a number.')}
  var names=nm?nm.split(/[;,|\n]+/).map(function(z){return z.trim()}).filter(Boolean):[],k=parseInt(n,10),have={};
  if(n&&!(k>0))o.warn.push('Number of points “'+n+'” is not a number.');
  names=names.map(function(z){var l=z.toLowerCase();if(have[l])return null;have[l]=1;return z});
  if(names.length||k>0){var cnt=Math.min(50,Math.max(k>0?k:0,names.length)),j;o.pts=[];for(j=0;j<cnt;j++)o.pts.push(names[j]||null)}
  var ln=o.name.toLowerCase(),lu=o.uin.toLowerCase();
  if(seenN[ln]||(lu&&seenU[lu])){o.err='Repeats an earlier row.';out.push(o);return}
  seenN[ln]=1;if(lu)seenU[lu]=1;
  var ex=R.schemes.find(function(z){return lu&&(z.uin||'').toLowerCase()===lu})||R.schemes.find(function(z){return z.name.toLowerCase()===ln});
  o.target=ex?ex.id:null;
  if(!ex){
   if(!o.type){o.type='STW';o.warn.push('No pump type, set to STW.')}
   if(!o.power){o.power='solar';o.warn.push('No power source, set to Solar.')}
   if(!o.cap){o.cap=DEF[o.type]||15;o.warn.push('Capacity set to the usual '+o.cap+' m³/h for '+o.type+'.')}
   if(!o.pts)o.pts=[null];
  }
  out.push(o);
 });
 return{rows:out};
}
function impPreview(rows){
 var r=impBuild(rows);
 if(r.err){IMP=[];$('impBox').innerHTML='<p class="err" role="alert">'+esc(r.err)+'</p>';return}
 IMP=r.rows;
 var ok=IMP.filter(function(o){return!o.err}),nw=ok.filter(function(o){return!o.target}).length;
 var h='<p class="note" style="margin:0 0 6px"><b>'+ok.length+' ready</b> ('+nw+' new, '+(ok.length-nw)+' to update)'+(IMP.length-ok.length?', '+(IMP.length-ok.length)+' skipped':'')+'.</p><div style="max-height:420px;overflow-y:auto">';
 IMP.forEach(function(o){
  var ex=o.target?R.schemes.byId(o.target):null;
  var tp=o.type||(ex?ex.type:''),pw=o.power||(ex?ex.power:''),cp=o.cap||(ex?ex.cap:''),uin=o.uin||(ex?ex.uin:'');
  h+='<div class="kv"><b>'+esc(o.name||'(no name)')+'</b> '+(o.err?'<span class="tag" style="border-color:var(--off);color:var(--off);display:inline">Skipped</span>':'<span class="tag">'+(o.target?'Update':'New')+'</span>');
  if(o.err)h+='<span style="color:var(--off)">Row '+o.line+': '+esc(o.err)+'</span>';
  else h+='<span>'+(uin?'UIN '+esc(uin)+' · ':'')+tp+' · '+cp+' m³/h · '+(pw==='solar'?'Solar':'Electric')+' · '+(o.pts?o.pts.length+(o.pts.length===1?' point':' points'):ex.points.length+' points (unchanged)')+'</span>';
  h+=o.warn.map(function(w){return'<span style="color:var(--off)">'+esc(w)+'</span>'}).join('')+'</div>';
 });
 h+='</div><div class="actions">'+(ok.length?'<button type="button" id="impCancel">Cancel</button><button type="button" class="pri" id="impGo">Import '+ok.length+(ok.length===1?' scheme':' schemes')+'</button>':'<button type="button" id="impCancel">Close</button>')+'</div>';
 $('impBox').innerHTML=h;
}
function impFile(f){
 if(!f)return;
 var ext=(f.name.split('.').pop()||'').toLowerCase(),rd=new FileReader();
 $('impBox').innerHTML='';impSay('');
 if(ext==='xlsx'){
  if(typeof ExcelJS==='undefined'){impSay('The Excel reader did not load. Check your connection, or save the sheet as CSV.');return}
  rd.onload=function(){
   var wb=new ExcelJS.Workbook();
   wb.xlsx.load(rd.result).then(function(){
    var ws=wb.getWorksheet('Schemes')||wb.worksheets[0],rows=[],n=ws.columnCount;
    ws.eachRow({includeEmpty:false},function(row){var a=[],c;for(c=1;c<=n;c++)a.push(String(row.getCell(c).text||''));rows.push(a)});
    impPreview(rows);
   },function(){impSay('Could not read that Excel file.')});
  };
  rd.readAsArrayBuffer(f);
 }else if(ext==='csv'||ext==='txt'){
  rd.onload=function(){impPreview(csvParse(String(rd.result)))};rd.readAsText(f);
 }else impSay('Choose a .csv or .xlsx file. For an old .xls file, save it as .xlsx first.');
}
function addPts(sc,list){
 var have={};
 function pid(){return Irriga.newId('p')}
 sc.points.forEach(function(p){have[p.name.toLowerCase()]=1});
 list.forEach(function(nm){if(nm&&!have[nm.toLowerCase()]){sc.points.push({id:pid(),name:nm});have[nm.toLowerCase()]=1}});
 list.forEach(function(nm){
  if(nm||sc.points.length>=list.length)return;
  var n=sc.points.length+1;while(have['point '+n])n++;
  sc.points.push({id:pid(),name:'Point '+n});have['point '+n]=1;
 });
}
function impApply(){
 var nw=0,up=0;
 IMP.forEach(function(o){
  if(o.err)return;
  var sc;
  if(o.target){
   sc=R.schemes.byId(o.target);if(!sc)return;
   sc.name=o.name;if(o.uin)sc.uin=o.uin;if(o.type)sc.type=o.type;if(o.power)sc.power=o.power;if(o.cap)sc.cap=o.cap;up++;
  }else{sc={id:Irriga.newId('s'),name:o.name,uin:o.uin,type:o.type,cap:o.cap,power:o.power,points:[]};R.schemes.add(sc);nw++}
  if(o.pts)addPts(sc,o.pts);else if(!sc.points.length)addPts(sc,[null]);
 });
 IMP=[];$('impBox').innerHTML='';
 if(!S.cur&&R.schemes.count()){S.cur=R.schemes.first().id;S.pt=R.schemes.first().points.length?R.schemes.first().points[0].id:null}
 save();renderManage();impSay('Imported '+nw+' new and updated '+up+' '+(up===1?'scheme':'schemes')+'.');
}
function impTemplate(){
 if(typeof ExcelJS==='undefined'){impSay('The Excel tool did not load. Check your connection and try again.');return}
 var wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Schemes'),g=wb.addWorksheet('Guide'),r;
 ws.columns=[{header:'Scheme name',width:30},{header:'UIN',width:18},{header:'Pump type',width:14},{header:'Power source',width:16},{header:'Capacity (m³/h)',width:16},{header:'Number of points',width:16},{header:'Point names (optional)',width:34}];
 ws.getRow(1).font={bold:true};
 for(r=2;r<=300;r++){
  ws.getCell('C'+r).dataValidation={type:'list',allowBlank:true,formulae:['"STW,MDTW,DTW,LIS,Other"']};
  ws.getCell('D'+r).dataValidation={type:'list',allowBlank:true,formulae:['"Solar,Electric"']};
 }
 g.columns=[{width:26},{width:84}];
 [['Column','What to enter'],['Scheme name','Required. One row per scheme.'],['UIN','Optional. A scheme with the same UIN is updated instead of added.'],['Pump type','STW, MDTW, DTW, LIS or Other.'],['Power source','Solar or Electric. Solar pumps can run only between 7:00 am and 5:00 pm.'],['Capacity (m³/h)','Discharge in cubic metres per hour, 1 to 60. If blank, the usual figure for the pump type is used (STW 10, MDTW 16, DTW 25, LIS 30).'],['Number of points','How many points (pumps) the scheme has. Every point shares the scheme’s type, power source and capacity.'],['Point names (optional)','Separate names with semicolons, for example: Point 1; Point 2. If blank, points are named Point 1, Point 2 and so on.'],['',''],['Example','Rampur Irrigation Scheme | UIN-001 | DTW | Solar | 25 | 2 | Point 1; Point 2'],['',''],['Updating','A scheme with the same UIN or name is updated. Its existing points are never removed.']].forEach(function(x,i){var row=g.addRow(x);if(i===0)row.font={bold:true}});
 wb.xlsx.writeBuffer().then(function(buf){
  return saveFile('Schemes_import_template.xlsx',new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 }).then(function(x){impSay(x==='saved'?'Template saved. Fill it in, then choose it with Choose file.':x==='declined'?'Download cancelled.':'Saving files is not available here.')},function(){impSay('Could not create the template.')});
}

/* profile, PIN and personalisation */
var pfMode='view',stMode='view',gMode='',gPin='',gFirst='',gTmp={},gTimer=null,hiddenAt=0,gReset=false;
function normPhone(v){var d=String(v||'').replace(/\D/g,'');if(d.length===12&&d.indexOf('91')===0)d=d.slice(2);if(d.length===11&&d[0]==='0')d=d.slice(1);return d}
function last4(ph){return String(ph||'').replace(/\D/g,'').slice(-4)}
function blankState(){var d=new Date();return{schemes:[],cur:null,pt:null,month:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),data:{},rv:{s:null,m:null},ut:{s:null,m:null},util:{},org:{sub:'Duliajan Sub Division(Irrigation)Duliajan',div:'Naharkatia Duliajan Division(Irrigation) Naharkatia'},prefs:{accent:'teal',mode:'auto',lock:'5'}}}
function fixState(){
 var b=blankState();
 ['schemes','data','rv','ut','util','org','prefs'].forEach(function(k){if(!S[k])S[k]=b[k]});
 if(!S.month)S.month=b.month;
}
function initials(n){var w=String(n||'').trim().split(/\s+/).filter(Boolean);return w.length?(w[0][0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase():'?'}
function firstName(n){return String(n||'').trim().split(/\s+/)[0]||''}
function homeTitle(){var p=S.profile;if(!p)return'Home';var h=new Date().getHours();return(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+', '+firstName(p.name)}
function homeSub(){var p=S.profile;$('hSub').textContent=p?p.role+(R.org.sub()?' · '+R.org.sub():''):'';show('phBanner',!!p&&!p.phone)}
function applyPrefs(){
 var p=S.prefs||{},r=document.documentElement;
 if(p.accent&&p.accent!=='teal')r.dataset.accent=p.accent;else delete r.dataset.accent;
 if(p.mode==='light'||p.mode==='dark')r.dataset.theme=p.mode;else delete r.dataset.theme;
}
function renderAvatar(){var b=$('avatar');if(S.profile){b.textContent=initials(S.profile.name);show('avatar',true)}else show('avatar',false)}
function rndSalt(){var a=new Uint8Array(8),i;try{crypto.getRandomValues(a)}catch(e){for(i=0;i<8;i++)a[i]=Math.floor(Math.random()*256)}return Array.prototype.map.call(a,function(x){return('0'+x.toString(16)).slice(-2)}).join('')}
function hashPin(pin,salt,alg){
 var txt=salt+':'+pin;
 function c53(){var h1=0xdeadbeef,h2=0x41c6ce57,i,ch;for(i=0;i<txt.length;i++){ch=txt.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return{alg:'c53',hash:String(4294967296*(2097151&h2)+(h1>>>0))}}
 var want=alg||(window.crypto&&window.crypto.subtle?'s256':'c53');
 if(want==='s256'&&window.crypto&&window.crypto.subtle&&window.TextEncoder){
  return window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt)).then(function(b){return{alg:'s256',hash:Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('')}},function(){return c53()});
 }
 return Promise.resolve(c53());
}
function gateOn(on){show('gate',on);document.body.classList.toggle('locked',on);if(!on&&gTimer){clearInterval(gTimer);gTimer=null}}
function gHero(t,sub,av){
 var ic=av?'<div class="gav">'+esc(av)+'</div>':'<div class="gav"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z"/></svg></div>';
 return'<div class="ghero">'+ic+'<h1>'+t+'</h1><p>'+sub+'</p></div>';
}
function dotsHTML(){return'<div class="dots" id="gDots" role="img" aria-label="0 of 4 digits entered"><i></i><i></i><i></i><i></i></div>'}
function padHTML(){
 var h='<div class="pad">';
 '123456789'.split('').forEach(function(d){h+='<button type="button" class="k" data-k="'+d+'">'+d+'</button>'});
 return h+'<span></span><button type="button" class="k" data-k="0">0</button><button type="button" class="k" data-k="b" aria-label="Delete last digit">⌫</button></div>';
}
function upDots(){document.querySelectorAll('#gDots i').forEach(function(d,i){d.classList.toggle('on',i<gPin.length)});var x=$('gDots');if(x)x.setAttribute('aria-label',gPin.length+' of 4 digits entered')}
function gNote(t){var n=$('gNote');if(n)n.textContent=t||''}
function shake(){var d=$('gDots');if(!d)return;d.classList.remove('shake');void d.offsetWidth;d.classList.add('shake')}
function renderSetup(note){
 gMode='setup';gPin='';
 $('gate').innerHTML=gHero('Set up your profile','Everything stays on this phone. No account or internet needed.')+'<div class="gin"><div class="panel">'
  +(note?'<p class="note" style="margin:0 0 10px">'+esc(note)+'</p>':'')
  +'<label for="gName">Your name</label><input id="gName" autocomplete="name" value="'+esc(gTmp.name||'')+'">'
  +'<div style="margin-top:12px"><label id="gdL">Designation</label><div class="seg" role="radiogroup" aria-labelledby="gdL"><label><input type="radio" name="gdes" value="SA"'+(gTmp.role==='SO'?'':' checked')+'><span>SA</span></label><label><input type="radio" name="gdes" value="SO"'+(gTmp.role==='SO'?' checked':'')+'><span>SO</span></label></div></div>'
  +'<div style="margin-top:12px"><label for="gDiv">Division</label><input id="gDiv" value="'+esc(gTmp.division!==undefined?gTmp.division:R.org.div())+'"></div>'
  +'<div style="margin-top:12px"><label for="gSub">Sub division</label><input id="gSub" value="'+esc(gTmp.sub!==undefined?gTmp.sub:R.org.sub())+'"></div>'
  +'<div style="margin-top:12px"><label for="gPhone">Mobile number</label><input id="gPhone" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel" placeholder="10-digit number" value="'+esc(gTmp.phone||'')+'"><p class="note">Used to reset a forgotten PIN.</p></div>'
  +'<p class="err hide" id="gErr" role="alert"></p>'
  +'<button type="button" class="pri" id="gNext" style="width:100%;margin-top:16px">Continue</button></div>'
  +'<div class="panel"><b class="ct">Already have a backup?</b><button type="button" id="gRest" style="width:100%">Restore from backup file</button><input type="file" id="gFile" accept=".json,application/json" class="hide"><p class="note" id="gMsg" aria-live="polite"></p></div></div>';
 gateOn(true);
}
function setupNext(){
 var nm=$('gName').value.trim(),ph=normPhone($('gPhone').value),er=$('gErr');
 function bad(t,id){er.textContent=t;show('gErr',true);$(id).focus()}
 if(!nm)return bad('Enter your name.','gName');
 if(!/^\d{10}$/.test(ph))return bad('Enter a 10-digit mobile number.','gPhone');
 gTmp={name:nm,role:document.querySelector('input[name=gdes]:checked').value,division:$('gDiv').value.trim(),sub:$('gSub').value.trim(),phone:ph};
 renderPin('create');
}
function renderPin(mode,note){
 gMode=mode;gPin='';
 var create=mode==='create';
 $('gate').innerHTML=gHero(create?(gReset?'Choose a new PIN':'Create a 4-digit PIN'):'Confirm your PIN',create?'You’ll enter it each time you open the app.':'Enter the same PIN again.')
  +'<div class="gin">'+dotsHTML()+'<p class="gnote" id="gNote" aria-live="polite">'+esc(note||'')+'</p>'+padHTML()+'<button type="button" id="gBack" style="width:100%;margin-top:14px">'+(create?(gReset?'Back':'Back to details'):'Back')+'</button></div>';
 gateOn(true);
}
function lockWait(){var p=S.profile,u=p?(gMode==='verify'?p.runtil:p.until):0;return u&&u>Date.now()?Math.ceil((u-Date.now())/1000):0}
function lockTick(){
 var w=lockWait();
 if(gTimer){clearInterval(gTimer);gTimer=null}
 document.querySelectorAll('#gate .k').forEach(function(b){b.disabled=w>0});
 if(w>0){gNote('Too many wrong attempts. Try again in '+w+' s.');gTimer=setInterval(lockTick,1000)}
 else if($('gNote')&&/Too many/.test($('gNote').textContent))gNote('');
}
function renderLock(note){
 if(!S.profile)return renderSetup();
 var p=S.profile;gMode='lock';gPin='';gReset=false;
 $('gate').innerHTML=gHero('Welcome back, '+esc(firstName(p.name)),esc(p.role+(R.org.sub()?' · '+R.org.sub():'')),initials(p.name))
  +'<div class="gin">'+dotsHTML()+'<p class="gnote" id="gNote" aria-live="polite">'+esc(note||'')+'</p>'+padHTML()+'<button type="button" id="gForgot" style="width:100%;margin-top:14px">Forgot PIN?</button></div>';
 gateOn(true);lockTick();
}
function renderForgot(){
 var p=S.profile;
 if(!p||last4(p.phone).length<4){
  gMode='forgot';
  $('gate').innerHTML=gHero('Forgot your PIN?','No phone number is saved on this profile.')+'<div class="gin"><div class="panel"><p style="margin:0 0 10px">Without a saved phone number, the only way back in is to erase this phone’s data and set up again. Saved reports, schemes and settings on this device will be deleted.</p>'
   +'<button type="button" class="dng" id="gWipe" style="width:100%;margin-top:0">Erase everything and start over</button><button type="button" id="gCancel" style="width:100%;margin-top:10px">Cancel</button></div></div>';
  gateOn(true);return;
 }
 gMode='verify';gPin='';
 $('gate').innerHTML=gHero('Reset your PIN','Enter the last 4 digits of the phone number saved in your profile.')+'<div class="gin">'+dotsHTML()+'<p class="gnote" id="gNote" aria-live="polite"></p>'+padHTML()
  +'<button type="button" id="gCancel" style="width:100%;margin-top:14px">Back to PIN</button><button type="button" class="dng" id="gWipe" style="width:100%;margin-top:10px">Erase everything instead</button></div>';
 gateOn(true);lockTick();
}
function verifyPhone(pin){
 var p=S.profile;
 if(pin===last4(p.phone)){p.rfails=0;p.runtil=0;save();gReset=true;renderPin('create');return}
 p.rfails=(p.rfails||0)+1;
 if(p.rfails%5===0)p.runtil=Date.now()+Math.min(1800000,60000*Math.pow(2,p.rfails/5-1));
 save();shake();gPin='';
 setTimeout(function(){upDots();lockTick();var l=5-p.rfails%5;if(!lockWait())gNote('That doesn’t match. '+l+(l===1?' try':' tries')+' left before a wait.')},350);
}
function lockNow(){if(!S.profile)return;pfMode='view';stMode='view';rcMode='view';rcEditId=null;pfRefresh();renderLock()}
function unlocked(nav){gPin='';gateOn(false);if(nav){applyPrefs();renderAvatar();go('home')}else if(!$('vHome').classList.contains('hide'))renderWeather()}
function pinKey(k){
 if(gMode!=='create'&&gMode!=='confirm'&&gMode!=='lock'&&gMode!=='verify')return;
 if((gMode==='lock'||gMode==='verify')&&lockWait()>0)return;
 if(k==='b')gPin=gPin.slice(0,-1);else if(gPin.length<4)gPin+=k;
 upDots();
 if(gPin.length===4)setTimeout(pinDone,140);
}
function pinDone(){
 var pin=gPin;
 if(gPin.length!==4)return;
 if(gMode==='create'){gFirst=pin;renderPin('confirm')}
 else if(gMode==='confirm'){
  if(pin===gFirst)finishSetup(pin);
  else{shake();gNote('PINs didn’t match. Choose your PIN again.');gFirst='';setTimeout(function(){renderPin('create','PINs didn’t match. Try again.')},800)}
 }else if(gMode==='lock')tryUnlock(pin);
 else if(gMode==='verify')verifyPhone(pin);
}
function finishSetup(pin){
 var salt=rndSalt();
 hashPin(pin,salt).then(function(h){
  if(gReset&&S.profile){
   var q=S.profile;q.salt=salt;q.alg=h.alg;q.hash=h.hash;q.fails=0;q.until=0;q.rfails=0;q.runtil=0;
   gReset=false;gFirst='';save();unlocked(true);return;
  }
  S.profile={name:gTmp.name,role:gTmp.role,phone:gTmp.phone,salt:salt,alg:h.alg,hash:h.hash,fails:0,until:0,rfails:0,runtil:0};
  if(!S.prefs)S.prefs={accent:'teal',mode:'auto',lock:'5'};
  R.org.setBoth(gTmp.division,gTmp.sub);
  save();gTmp={};gFirst='';unlocked(true);
 });
}
function tryUnlock(pin){
 var p=S.profile;
 hashPin(pin,p.salt,p.alg).then(function(h){
  if(h.hash===p.hash){p.fails=0;p.until=0;save();unlocked(false);return}
  p.fails=(p.fails||0)+1;
  if(p.fails%5===0)p.until=Date.now()+Math.min(900000,30000*Math.pow(2,p.fails/5-1));
  save();shake();gPin='';
  setTimeout(function(){upDots();lockTick();if(!lockWait())gNote('Wrong PIN. '+(5-p.fails%5)+(5-p.fails%5===1?' attempt':' attempts')+' left before a short wait.')},350);
 });
}
function wipe(){
 Irriga.LocalStore.remove(K);
 S=blankState();open=null;draft=null;err='';lastAuto=null;gTmp={};
 applyPrefs();renderAvatar();go('home');renderSetup('Everything was erased. Set up a new profile.');
 if(Irriga.persist)Irriga.persist.schedule(0);
}
function gateRestore(f){
 if(!f)return;
 var rd=new FileReader();
 rd.onload=function(){
  var o;try{o=JSON.parse(rd.result)}catch(e){o=null}
  var m=$('gMsg');
  if(!o||o.app!=='dpo-report'||!o.state||!Array.isArray(o.state.schemes)||!o.state.data){if(m)m.textContent='That file is not a backup from this app.';return}
  delete o.state.profile;S=o.state;fixState();save();applyPrefs();go('home');
  renderSetup('Backup restored. Now set up your profile.');
 };
 rd.onerror=function(){var m=$('gMsg');if(m)m.textContent='Could not read that file.'};
 rd.readAsText(f);
}
function pmsg(t){var x=$('pfMsg');if(x)x.textContent=t;toast(t)}
function seg(name,vals,cur,label){
 return'<div class="seg" role="radiogroup" aria-label="'+label+'">'+vals.map(function(v){return'<label><input type="radio" name="'+name+'" value="'+v[0]+'"'+(v[0]===cur?' checked':'')+'><span>'+v[1]+'</span></label>'}).join('')+'</div>';
}
function renderProfile(){
 var p=S.profile;if(!p)return;
 $('pfBody').innerHTML='<button type="button" class="sm" data-go="settings" style="margin-bottom:10px">← Settings</button>'
  +'<div class="panel" style="display:flex;gap:14px;align-items:center"><div class="pfav">'+esc(initials(p.name))+'</div><div><b class="ct" style="margin:0">'+esc(p.name)+'</b><div class="note" style="margin:2px 0 0">'+esc(p.role+(R.org.div()?' · '+R.org.div():''))+'</div></div></div>'
  +pfDetails(p)+'<p class="note" id="pfMsg" aria-live="polite" style="text-align:center"></p>';
}
function pfRefresh(){if(!$('vSettings').classList.contains('hide'))renderSettings();else if(!$('vProfile').classList.contains('hide'))renderProfile()}
function secPanel(pr){
 var lab={now:'Right away','5':'After 5 minutes',restart:'On restart'}[pr.lock||'5'];
 if(stMode==='auth')return'<div class="panel"><b class="ct">Confirm it’s you</b><input id="stAuth" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="PIN" aria-label="PIN"><p class="err hide" id="stAErr" role="alert"></p><div class="actions"><button type="button" id="stACancel">Cancel</button><button type="button" class="pri" id="stAGo">Continue</button></div></div>';
 if(stMode==='edit')return'<div class="panel"><b class="ct">Security</b><label>Lock the app</label>'+seg('pfl',[['now','Right away'],['5','After 5 min'],['restart','On restart']],pr.lock||'5','When to lock')
  +''
  +'<div style="margin-top:14px"><label for="pfNew">Change PIN</label><input id="pfNew" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="New 4-digit PIN"></div>'
  +'<div style="margin-top:8px"><input id="pfNew2" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="Repeat new PIN" aria-label="Repeat new PIN"></div>'
  +'<p class="err hide" id="pfErr" role="alert"></p>'
  +'<button type="button" id="pfPin" style="width:100%;margin-top:12px">Change PIN</button>'
  +sgSection()+'<div class="kv" style="margin-top:16px"><span>Reset</span>Erase this phone’s profile, schemes and reports. Save a backup first if you may need them.</div>'
  +'<button type="button" class="dng" id="pfWipe" style="width:100%;margin-top:8px">Erase all data</button>'
  +'<button type="button" class="pri" id="stDone" style="width:100%;margin-top:14px">Done</button></div>';
 return'<div class="panel"><div class="row sp"><b class="ct" style="margin:0">Security</b><button type="button" class="sm" id="stOpen">Manage</button></div><div style="margin-top:8px"><div class="kv"><span>App lock</span>'+lab+'</div><div class="kv"><span>PIN</span>••••</div><div class="kv"><span>SA signature</span>'+(S.sign?'Saved':'Not added')+'</div><div class="kv"><span>Fingerprint</span>'+(S.profile.cred?'On':'Off')+'</div></div><button type="button" class="pri" id="pfLock" style="width:100%;margin-top:12px">Lock now</button></div>';
}
function storageRows(){
 var b=Irriga.boot,h='<div class="kv"><span>Saved in</span>'+(b.backend==='idb'?'Device database':'Browser storage')+'</div>';
 if(b.migration&&b.migration.from)h+='<div class="kv"><span>Moved from old storage</span>'+fd(b.migration.at.slice(0,10))+'</div>';
 var lg=null;try{lg=localStorage.getItem('dpo.v1.legacy')}catch(e){}
 if(lg!==null){var age=b.migration&&b.migration.at?(Date.now()-Date.parse(b.migration.at))/864e5:0;
  h+='<div class="kv"><span>Old copy kept</span>'+Math.max(1,Math.round(lg.length/1024))+' KB '+(age>=30?'<button type="button" class="sm" id="legacyDel" data-l="Delete old copy">Delete old copy</button>':'(kept for 30 days as a safety copy)')+'</div>'}
 if(b.note)h+='<div class="kv"><span>Note</span>'+esc(b.note)+'</div>';
 return h}
function deleteLegacy(){try{localStorage.removeItem('dpo.v1.legacy')}catch(e){}renderSettings();toast('Old copy deleted')}
function renderSettings(){
 var p=S.profile;if(!p)return;
 var pr=S.prefs||(S.prefs={accent:'teal',mode:'auto',lock:'5'}),sw=[['teal','Canal','#0b7a8a'],['green','Paddy','#2f7d3a'],['indigo','Indigo','#4458c7'],['plum','Plum','#8a3f8f'],['mustard','Mustard','#d4a20c']];
 var h='<button type="button" class="prow" data-go="profile"><span class="pfav">'+esc(initials(p.name))+'</span><span><b>'+esc(p.name)+'</b><span class="note">'+esc(p.role+(R.org.div()?' · '+R.org.div():''))+'</span></span><span aria-hidden="true">›</span></button>';
 h+='<div class="panel"><b class="ct">Appearance</b><div class="swr" role="radiogroup" aria-label="Colour">'+sw.map(function(x){return'<label class="sw"><input type="radio" name="pfa" value="'+x[0]+'"'+((pr.accent||'teal')===x[0]?' checked':'')+'><span style="background:'+x[2]+'"></span><em>'+x[1]+'</em></label>'}).join('')+'</div>'
  +'<div style="margin-top:14px"><label>Theme</label>'+seg('pfm',[['auto','Auto'],['light','Light'],['dark','Dark']],pr.mode||'auto','Theme')+'</div></div>';
 h+=rcPanel();h+=secPanel(pr);
 $('stTop').innerHTML=h;
 renderBackup();
 var kb=Math.max(1,Math.round(JSON.stringify(S).length/1024));
 $('stBot').innerHTML='<div class="panel"><b class="ct">Storage</b><div class="kv"><span>Used on this device</span>'+kb+' KB</div><div class="kv"><span>Saved daily reports</span>'+R.dpo.countMonths()+' point-months</div><div class="kv"><span>Utilisation statements</span>'+R.util.count()+'</div>'+storageRows()+'</div>'
  +'<div class="panel"><b class="ct">About</b><p class="note" style="margin:0">Daily Pump Operation · v1.0</p></div>'
  +'<p class="note" id="pfMsg" aria-live="polite" style="text-align:center"></p>';
 if(Irriga.AccountPanel)Irriga.AccountPanel.mount($('stAcct'));
}
function waitUntil(u){return u&&u>Date.now()?Math.ceil((u-Date.now())/1000):0}
function pfDetails(p){
 if(pfMode==='auth')return'<div class="panel"><b class="ct">Confirm it’s you</b><input id="pfAuth" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="PIN" aria-label="PIN"><p class="err hide" id="pfAErr" role="alert"></p><div class="actions"><button type="button" id="pfACancel">Cancel</button><button type="button" class="pri" id="pfAGo">Continue</button></div></div>';
 if(pfMode==='edit')return'<div class="panel"><b class="ct">Edit your details</b><label for="pfName">Name</label><input id="pfName" value="'+esc(p.name)+'">'
  +'<div style="margin-top:12px"><label>Designation</label>'+seg('pfd',[['SA','SA'],['SO','SO']],p.role,'Designation')+'</div>'
  +'<div style="margin-top:12px"><label for="pfDiv">Division</label><input id="pfDiv" value="'+esc(R.org.div()||'')+'"'+(Irriga.Policy.canEditOrg(p)?'':' disabled')+'></div>'
  +'<div style="margin-top:12px"><label for="pfSub">Sub division</label><input id="pfSub" value="'+esc(R.org.sub()||'')+'"'+(Irriga.Policy.canEditOrg(p)?'':' disabled')+'></div>'
  +'<div style="margin-top:12px"><label for="pfPhone">Mobile number</label><input id="pfPhone" type="tel" inputmode="numeric" maxlength="10" data-ph="1" placeholder="10-digit number" value="'+esc(p.phone||'')+'"></div>'
  +'<div class="actions"><button type="button" id="pfCancel">Cancel</button><button type="button" class="pri" id="pfSave">Save changes</button></div></div>';
 function row(k,v){return'<div class="kv"><span>'+k+'</span>'+(v?esc(v):'<i style="color:var(--muted)">Not set</i>')+'</div>'}
 return'<div class="panel"><div class="row sp"><b class="ct" style="margin:0">Your details</b><button type="button" class="sm" id="pfEdit">Edit</button></div><div style="margin-top:8px">'+row('Name',p.name)+row('Designation',p.role)+row('Division',R.org.div())+row('Sub division',R.org.sub())+row('Mobile number',p.phone?'•••••• '+last4(p.phone):'')+'</div></div>';
}
function reauth(inId,errId,ok){
 var p=S.profile,v=$(inId).value,er=$(errId),w=waitUntil(p.until);
 function bad(t){er.textContent=t;show(errId,true)}
 if(!/^\d{4}$/.test(v)){bad('Enter your 4-digit PIN.');return}
 if(w){bad('Too many wrong attempts. Try again in '+w+' s.');return}
 hashPin(v,p.salt,p.alg).then(function(h){
  if(h.hash===p.hash){p.fails=0;p.until=0;save();ok();return}
  p.fails=(p.fails||0)+1;
  if(p.fails%5===0)p.until=Date.now()+Math.min(900000,30000*Math.pow(2,p.fails/5-1));
  save();$(inId).value='';bad('That PIN isn’t right.');
 });
}
function pfAuthGo(){reauth('pfAuth','pfAErr',function(){pfMode='edit';renderProfile();var n=$('pfName');if(n)n.focus()})}
function stAuthGo(){reauth('stAuth','stAErr',function(){stMode='edit';renderSettings()})}
function pfErr(t){var e=$('pfErr');e.textContent=t;show('pfErr',!!t)}
function pfSave(){
 var nm=$('pfName').value.trim(),ph=normPhone($('pfPhone').value),p=S.profile;
 if(!nm){pmsg('Enter your name.');return}
 if(!/^\d{10}$/.test(ph)){pmsg('Enter a 10-digit mobile number.');return}
 p.name=nm;p.role=document.querySelector('input[name=pfd]:checked').value;p.phone=ph;
 if(Irriga.Policy.canEditOrg(p))R.org.setBoth($('pfDiv').value.trim(),$('pfSub').value.trim());save();renderAvatar();homeSub();
 toast('Details saved');
 setTimeout(function(){pfMode='view';renderProfile()},750);
}
function pfChangePin(){
 var p=S.profile,n=$('pfNew').value,n2=$('pfNew2').value;
 pfErr('');
 if(!/^\d{4}$/.test(n)){pfErr('The new PIN must be exactly 4 digits.');return}
 if(n!==n2){pfErr('The new PINs don’t match.');return}
 var salt=rndSalt();
 hashPin(n,salt).then(function(x){p.salt=salt;p.alg=x.alg;p.hash=x.hash;p.fails=0;p.until=0;save();stMode='view';pfRefresh();pmsg('PIN changed.')});
}

/* feedback */
var toastT=null,lastClick={id:'',t:0};
var ICK='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
var IIN='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>';
function mSay(t){$('mMsg').textContent=t;toast(t)}
function pulse(id){
 var b=document.getElementById(id);if(!b)return;
 b.classList.remove('done');void b.offsetWidth;b.classList.add('done');
 setTimeout(function(){b.classList.remove('done')},1300);
}
function toast(msg,kind){
 if(!msg)return;
 var el=$('toast'),ok=kind?kind==='ok':(/\b(saved|exported|copied|restored|deleted|removed|imported|filled|changed|updated|undone|erased|set as off)\b/i.test(msg)&&!/(not available|can’t|cannot|couldn’t|failed|blocked|wrong|didn’t|isn’t|nothing)/i.test(msg));
 el.classList.toggle('ok',ok);
 el.innerHTML=(ok?ICK:IIN)+'<span>'+esc(msg)+'</span>';
 el.classList.add('on');
 clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on')},ok?2200:3400);
 if(ok&&lastClick.id&&Date.now()-lastClick.t<2500)pulse(lastClick.id);
}

/* weather log */
var wxPop='',wlMonth='',WX=[['sunny','Sunny'],['cloudy','Cloudy'],['rainy','Rainy']];
function dkey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function capw(w){return w.charAt(0).toUpperCase()+w.slice(1)}
function wxIcon(k,sz){
 var a='<svg width="'+(sz||22)+'" height="'+(sz||22)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
 if(k==='sunny')return a+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
 if(k==='cloudy')return a+'<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5a4.25 4.25 0 0 1 .5 8.5z"/></svg>';
 return a+'<path d="M7 14a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 5.5a4.25 4.25 0 0 1 .5 8.5"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/></svg>';
}
function renderWeather(){
 var box=$('wxBox');if(!box)return;
 if(!S.weather)S.weather={};
 var now=new Date(),today=dkey(now),h='',i;
 for(i=13;i>=0;i--){
  var d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i),k=dkey(d),w=S.weather[k];
  h+='<div class="wd'+(k===today?' today':'')+'" role="listitem" aria-label="'+d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})+', '+(w||'not logged')+'"><small>'+d.toLocaleDateString('en-GB',{weekday:'short'})+'</small><b>'+String(d.getDate()).padStart(2,'0')+'</b><span class="wi '+(w||'')+'">'+(w?wxIcon(w):'<span class="wdot"></span>')+'</span></div>';
 }
 box.innerHTML='<div class="row sp wxh"><span class="wxt">'+wxIcon('cloudy',20)+'<b>Weather</b></span><button type="button" class="wxl" data-go="weather">Weather log <span aria-hidden="true">›</span></button></div><div class="wxd" id="wxScroll" role="list" tabindex="0" aria-label="Last 14 days of weather, scroll sideways">'+h+'</div>';
 var sc=$('wxScroll');sc.scrollLeft=sc.scrollWidth;
}
function renderWeatherLog(){
 var body=$('wlBody');
 if(!S.weather)S.weather={};
 var today=dkey(new Date()),cm=today.slice(0,7);
 if(!wlMonth)wlMonth=cm;
 var q=wlMonth.split('-'),Y=+q[0],M=+q[1],n=new Date(Y,M,0).getDate(),off=(new Date(Y,M-1,1).getDay()+6)%7,cnt={sunny:0,cloudy:0,rainy:0},unl=0,h='',d,i;
 h='<div class="row sp" style="margin-bottom:12px"><button type="button" class="sm" data-wm="-1" aria-label="Previous month" style="padding:8px 16px">‹</button><b class="ct" style="margin:0">'+esc(monthLabel(wlMonth))+'</b><button type="button" class="sm" data-wm="1" aria-label="Next month" style="padding:8px 16px"'+(wlMonth>=cm?' disabled':'')+'>›</button></div><div class="wcal">';
 'MTWTFSS'.split('').forEach(function(c){h+='<div class="ch">'+c+'</div>'});
 for(i=0;i<off;i++)h+='<div></div>';
 for(d=1;d<=n;d++){
  var k=wlMonth+'-'+String(d).padStart(2,'0'),w=S.weather[k],fut=k>today;
  if(w&&cnt[w]!==undefined)cnt[w]++;else if(!fut)unl++;
  h+='<button type="button" class="wc'+(k===today?' today':'')+'" data-wcd="'+k+'"'+(fut?' disabled':'')+' aria-label="'+d+' '+esc(monthLabel(wlMonth))+', '+(w||(fut?'upcoming':'not logged'))+'"><b>'+d+'</b><span class="wi '+(w||'')+(wxPop===k?' pop':'')+'">'+(w?wxIcon(w,18):'')+'</span></button>';
 }
 h+='</div><div class="tags" style="margin-top:14px">'+WX.map(function(x){return'<span class="tg" style="display:inline-flex;align-items:center;gap:5px">'+wxIcon(x[0],14)+cnt[x[0]]+' '+x[1]+'</span>'}).join('')+'<span class="tg">'+unl+' not logged</span></div>';
 var out='<div class="panel">'+h+'</div>';
 body.innerHTML=out;wxPop='';
}

/* notes */
var ntEditId=null;
function ntWhen(iso){var d=new Date(iso);return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})+', '+d.toLocaleTimeString('en-GB',{hour:'numeric',minute:'2-digit',hour12:true})}
function schName(id){var x=R.schemes.byId(id);return x?x.name:''}
function renderNotes(){
 if(!S.notes)S.notes=[];
 var fs=$('ntF'),keep=fs.value||'',q=($('ntQ').value||'').trim().toLowerCase();
 fs.innerHTML='<option value="">All schemes</option><option value="_g">General</option>'+R.schemes.all().map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+'</option>'}).join('');
 if(Array.prototype.some.call(fs.options,function(o){return o.value===keep}))fs.value=keep;
 var f=fs.value;
 var all=S.notes.slice().sort(function(a,b){return(b.pin?1:0)-(a.pin?1:0)||(b.updated>a.updated?1:-1)});
 var list=all.filter(function(n){
  if(f==='_g'&&n.scheme)return false;
  if(f&&f!=='_g'&&n.scheme!==f)return false;
  return!q||(n.text+' '+schName(n.scheme)).toLowerCase().indexOf(q)>-1;
 });
 $('ntCount').textContent=S.notes.length?'Notes · '+S.notes.length:'Notes';
 if(!S.notes.length){$('ntList').innerHTML='<div class="panel" style="text-align:center;padding:28px 16px"><b class="ct">No notes yet</b><button type="button" class="pri" id="ntNew2">Add a note</button></div>';return}
 if(!list.length){$('ntList').innerHTML='<p class="note" style="text-align:center">No notes match.</p>';return}
 $('ntList').innerHTML=list.map(function(n){
  var sn=schName(n.scheme);
  return'<button type="button" class="nt" data-nid="'+n.id+'">'+(n.pin?'<span class="pin" aria-label="Pinned">★</span>':'')+'<span class="ntx">'+esc(n.text)+'</span><span class="ntm">'+ntWhen(n.updated)+(sn?' · '+esc(sn):'')+'</span></button>';
 }).join('');
}
function openNote(id){
 if(!S.notes)S.notes=[];
 var n=id==='new'?null:S.notes.filter(function(z){return z.id===id})[0];
 if(id!=='new'&&!n)return;
 ntEditId=id;
 $('ntEdit').innerHTML='<h2 class="h2">'+(n?'Edit note':'New note')+'</h2><div class="panel"><label for="neText">Note</label><textarea id="neText" placeholder="Write your note…">'+esc(n?n.text:'')+'</textarea>'
  +'<div style="margin-top:12px"><label for="neSch">Related scheme (optional)</label><select id="neSch"><option value="">General</option>'+R.schemes.all().map(function(x){return'<option value="'+x.id+'"'+(n&&n.scheme===x.id?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></div>'
  +'<label class="chk2"><input type="checkbox" id="nePin"'+(n&&n.pin?' checked':'')+'> Pin to the top</label>'
  +'<p class="err hide" id="neErr" role="alert"></p>'
  +'<div class="actions"><button type="button" id="neCancel">Cancel</button><button type="button" class="pri" id="neSave">Save note</button></div>'
  +(n?'<button type="button" class="dng" id="neDel" style="width:100%">Delete note</button>':'')+'</div>';
 show('ntHome',false);show('ntEdit',true);window.scrollTo(0,0);$('neText').focus();
}
function viewNote(id){
 var n=S.notes.filter(function(z){return z.id===id})[0];if(!n)return;
 ntEditId=id;var sn=schName(n.scheme);
 $('ntEdit').innerHTML='<div class="panel"><div class="row sp"><span class="note" style="margin:0">'+ntWhen(n.updated)+(sn?' · '+esc(sn):'')+'</span>'+(n.pin?'<span style="color:var(--sol);font-weight:600" aria-label="Pinned">★ Pinned</span>':'')+'</div><p style="margin:12px 0 0;white-space:pre-wrap;word-break:break-word;line-height:1.5">'+esc(n.text)+'</p></div><div class="actions"><button type="button" id="neBack">Back</button><button type="button" class="pri" id="neEditBtn">Edit</button></div>';
 show('ntHome',false);show('ntEdit',true);window.scrollTo(0,0);
}
function closeNote(){ntEditId=null;show('ntEdit',false);show('ntHome',true);renderNotes()}
function saveNote(){
 var t=$('neText').value.trim(),er=$('neErr');
 if(!t){er.textContent='Write something first.';show('neErr',true);$('neText').focus();return}
 var now=new Date().toISOString(),sc=$('neSch').value,pin=$('nePin').checked;
 if(ntEditId==='new')S.notes.push({id:'n'+Date.now()+Math.random().toString(36).slice(2,6),text:t,scheme:sc,pin:pin,created:now,updated:now});
 else{var n=S.notes.filter(function(z){return z.id===ntEditId})[0];if(n){n.text=t;n.scheme=sc;n.pin=pin;n.updated=now}}
 save();toast('Note saved');if(ntEditId!=='new')viewNote(ntEditId);else closeNote();
}
function deleteNote(){
 S.notes=S.notes.filter(function(z){return z.id!==ntEditId});
 save();toast('Note deleted');closeNote();
}

/* beneficiaries */
var bnEditId=null,bnCrops=[];
function beneCounts(sid){var c={gen:0,sc:0,st:0,obc:0,total:0},m={General:'gen',SC:'sc',ST:'st',OBC:'obc'};(S.bene||[]).forEach(function(b){if(b.kind==='actual'&&b.scheme===sid&&m[b.caste]){c[m[b.caste]]++;c.total++}});return c}
function benLine(){var c=beneCounts(S.ut.s);return c.total?'<div class="kv" style="margin-top:12px"><span>From your beneficiary list for this scheme</span>General '+c.gen+' · SC '+c.sc+' · ST '+c.st+' · OBC '+c.obc+'<br><button type="button" class="sm" id="utUseBen" style="margin-top:8px">Use these numbers</button></div>':''}
function useBen(){var c=beneCounts(S.ut.s),r=utSave();r.c.gen=String(c.gen);r.c.sc=String(c.sc);r.c.st=String(c.st);r.c.obc=String(c.obc);save();renderUtil();toast('Cultivator numbers filled from the beneficiary list')}
function pointName(sid,pid){var p=R.schemes.point(sid,pid);return p?p.name:''}
function bnKind(){return document.querySelector('input[name=bnk]:checked').value}
var IPH='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>';
var IWA='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/></svg>';
var IMS='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>';
function renderBene(){
 if(!S.bene)S.bene=[];
 var kind=bnKind(),fs=$('bnF'),keep=fs.value||'',q=($('bnQ').value||'').trim().toLowerCase();
 fs.innerHTML='<option value="">All schemes</option><option value="_n">Not assigned</option>'+R.schemes.all().map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+'</option>'}).join('');
 if(Array.prototype.some.call(fs.options,function(o){return o.value===keep}))fs.value=keep;
 var f=fs.value,na=S.bene.filter(function(b){return b.kind==='actual'}).length,np=S.bene.length-na;
 $('bnLa').textContent='Beneficiaries ('+na+')';$('bnLp').textContent='Petitioners ('+np+')';
 $('bnCount').textContent=kind==='actual'?'Beneficiaries':'Petitioners';
 var all=S.bene.filter(function(b){return b.kind===kind}).sort(function(a,b){return a.name.toLowerCase()>b.name.toLowerCase()?1:-1});
 var list=all.filter(function(b){
  if(f==='_n'&&b.scheme)return false;
  if(f&&f!=='_n'&&b.scheme!==f)return false;
  return!q||[b.name,b.guardian,b.village,b.phone,schName(b.scheme)].join(' ').toLowerCase().indexOf(q)>-1;
 });
 if(!all.length){$('bnList').innerHTML='<div class="panel" style="text-align:center;padding:28px 16px"><b class="ct">No '+(kind==='actual'?'beneficiaries':'petitioners')+' yet</b><button type="button" class="pri" id="bnNew2">Add a person</button></div>';return}
 if(!list.length){$('bnList').innerHTML='<p class="note" style="text-align:center">No one matches.</p>';return}
 $('bnList').innerHTML=list.map(function(b){
  var sn=schName(b.scheme),pn=pointName(b.scheme,b.point),ph=b.phone,cr=(b.crops||[]).map(function(c){return esc(c.c)+(c.a?' '+esc(c.a)+' Ha':'')}).join(' · ');
  var act=ph?'<a class="bl call" href="tel:+91'+ph+'" aria-label="Call '+esc(b.name)+'">'+IPH+'Call</a><a class="bl wa" href="https://wa.me/91'+ph+'" target="_blank" rel="noopener" aria-label="WhatsApp '+esc(b.name)+'">'+IWA+'</a>':'';
  return'<div class="panel bcard blist"><button type="button" class="bmain" data-bid="'+b.id+'"><span class="bav" aria-hidden="true">'+esc(initials(b.name))+'</span><span class="bbody"><b class="sn">'+esc(b.name)+'</b>'+((b.guardian||b.village)?'<span class="bsub">'+esc([b.guardian,b.village].filter(Boolean).join(' · '))+'</span>':'')
   +'<span class="tags"><span class="tg">'+esc(b.caste)+'</span>'+(b.area?'<span class="tg">'+esc(b.area)+' Ha</span>':'')+(sn&&b.kind==='actual'?'<span class="tg el">'+esc(sn)+(pn?' · '+esc(pn):'')+'</span>':'')+'</span>'
   +(cr?'<span class="bcr">'+cr+'</span>':'')+'</span></button>'+(act?'<div class="bact">'+act+'</div>':'')+'</div>';
 }).join('');
}
function cropOpts(v){return'<option value="">Choose crop</option>'+CROPS.map(function(c){return'<option'+(c===v?' selected':'')+'>'+c+'</option>'}).join('')}
function renderCrops(){
 $('beCrops').innerHTML=bnCrops.map(function(r,i){return'<div class="crow2" data-ci="'+i+'"><select data-cf="c" aria-label="Crop">'+cropOpts(r.c)+'</select><input data-cf="a" type="number" inputmode="decimal" min="0" step="any" placeholder="Ha" aria-label="Area in hectares" value="'+esc(r.a||'')+'"><button type="button" data-crm="'+i+'" aria-label="Remove crop">✕</button></div>'}).join('');
}
function fillPts(sid,pid){
 var sc=R.schemes.byId(sid);
 $('bePt').innerHTML='<option value="">Not assigned</option>'+(sc?sc.points.map(function(p){return'<option value="'+p.id+'"'+(p.id===pid?' selected':'')+'>'+esc(p.name)+'</option>'}).join(''):'');
 $('bePt').disabled=!sc;
}
function openBene(id){
 if(!S.bene)S.bene=[];
 var b=id==='new'?null:S.bene.filter(function(z){return z.id===id})[0];
 if(id!=='new'&&!b)return;
 bnEditId=id;bnCrops=b&&b.crops&&b.crops.length?JSON.parse(JSON.stringify(b.crops)):[{c:'',a:''}];
 function fld(i,l,v,x){return'<div style="margin-top:12px"><label for="'+i+'">'+l+'</label><input id="'+i+'" value="'+esc(v||'')+'"'+(x||'')+'></div>'}
 $('bnEdit').innerHTML='<h2 class="h2">'+(b?'Edit details':'Add a person')+'</h2><div class="panel"><label>Type</label>'+seg('bekind',[['actual','Beneficiary'],['petitioner','Petitioner']],b?b.kind:bnKind(),'Type')
  +fld('beName','Full name',b&&b.name,' autocomplete="off"')+fld('beGuard','Father’s or husband’s name',b&&b.guardian)+fld('beVil','Village',b&&b.village)
  +'<div style="margin-top:12px"><label>Caste category</label>'+seg('becaste',[['General','General'],['SC','SC'],['ST','ST'],['OBC','OBC']],b?b.caste:'General','Caste category')+'</div>'
  +fld('beArea','Agricultural area (Ha)',b&&b.area,' type="number" inputmode="decimal" min="0" step="any"')+'</div>'
  +'<div class="panel'+((b?b.kind:bnKind())==='petitioner'?' hide':'')+'" id="bePump"><b class="ct">Pump benefited from</b><label for="beSch">Scheme</label><select id="beSch"><option value="">Not assigned</option>'+R.schemes.all().map(function(x){return'<option value="'+x.id+'"'+(b&&b.scheme===x.id?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select><div style="margin-top:12px"><label for="bePt">Point</label><select id="bePt"></select></div></div>'
  +'<div class="panel"><b class="ct">Crops</b><div id="beCrops"></div><button type="button" class="sm" id="beAddCrop" style="margin-top:10px">+ Add crop</button></div>'
  +'<div class="panel"><b class="ct">Contact</b><label for="bePhone">Mobile number</label><input id="bePhone" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit number" value="'+esc(b&&b.phone||'')+'">'
  +'<div style="margin-top:12px"><label for="beRem">Remarks (optional)</label><textarea id="beRem" style="min-height:90px">'+esc(b&&b.remarks||'')+'</textarea></div></div>'
  +'<div class="panel"><b class="ct">ID details (optional)</b><label for="beVot">Voter ID (EPIC)</label><input id="beVot" maxlength="10" autocapitalize="characters" autocomplete="off" placeholder="ABC1234567" value="'+esc(b&&b.voter||'')+'"><div style="margin-top:12px"><label for="beAad">Aadhaar number</label><input id="beAad" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="1234 5678 9012" value="'+esc(String(b&&b.aadhaar||'').replace(/(\d{4})(?=\d)/g,'$1 '))+'"></div><div style="margin-top:12px"><label for="beAlt">Alternate mobile number</label><input id="beAlt" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit number" value="'+esc(b&&b.alt||'')+'"></div></div>'
  +'<div class="panel"><b class="ct">Location (optional)</b><label for="beLink">Google Maps link</label><input id="beLink" type="url" inputmode="url" autocomplete="off" placeholder="https://maps.app.goo.gl/…" value="'+esc(b&&b.link||'')+'"><div style="margin-top:12px"><label for="beCo">Coordinates</label><input id="beCo" autocomplete="off" placeholder="26.7271, 94.6372" value="'+esc(b&&b.co||'')+'"></div></div>'
  +'<p class="err hide" id="beErr" role="alert"></p><div class="actions"><button type="button" id="beCancel">Cancel</button><button type="button" class="pri" id="beSave">Save</button></div>'
  +(b&&b.kind==='petitioner'?'<button type="button" id="beConv" style="width:100%;margin-top:10px">Mark as beneficiary</button>':'')
  +(b?'<button type="button" class="dng" id="beDel" style="width:100%">Delete</button>':'');
 fillPts(b?b.scheme:'',b?b.point:'');renderCrops();
 show('bnHome',false);show('bnEdit',true);window.scrollTo(0,0);$('beName').focus();
}
var sheetPrev=null;
function openSheet(){
 var w=$('bnSheetWrap');sheetPrev=document.activeElement;
 w.classList.add('open');w.setAttribute('aria-hidden','false');$('bnSheet').scrollTop=0;
 var c=$('bvClose');if(c)c.focus();
}
function closeSheet(){
 var w=$('bnSheetWrap');if(!w.classList.contains('open'))return;
 w.classList.remove('open');w.setAttribute('aria-hidden','true');
 if(sheetPrev&&sheetPrev.focus)sheetPrev.focus();
}
function viewBene(id){
 var b=S.bene.filter(function(z){return z.id===id})[0];if(!b)return;
 bnEditId=id;
 var sn=schName(b.scheme),pn=pointName(b.scheme,b.point),mu=mapUrl(b.link,b.co),ph=b.phone;
 function row(k,v){return v?'<div class="kv"><span>'+k+'</span>'+esc(v)+'</div>':''}
 var aad=b.aadhaar||'',af=aad.replace(/(\d{4})(?=\d)/g,'$1 '),am=aad?'XXXX XXXX '+aad.slice(-4):'';
 var act=ph?'<a class="bl" href="tel:+91'+ph+'" aria-label="Call">'+IPH+'Call</a><a class="bl" href="https://wa.me/91'+ph+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IWA+'WhatsApp</a><a class="bl" href="sms:+91'+ph+'" aria-label="Message">'+IMS+'Message</a>':'';
 if(mu)act+='<a class="bl" href="'+esc(mu)+'" target="_blank" rel="noopener" aria-label="Open location in Google Maps">'+IPIN+'Map</a>';
 var crops=(b.crops||[]).map(function(c){return esc(c.c)+(c.a?' · '+esc(c.a)+' Ha':'')}).join('<br>');
 var h='<div class="panel"><div class="row sp"><div style="min-width:0"><b class="sn">'+esc(b.name)+'</b><span class="bsub">'+(b.kind==='actual'?'Beneficiary':'Petitioner')+'</span></div><button type="button" class="pri sm" id="bvEdit" style="padding:8px 18px">Edit</button></div>'
  +'<div class="tags"><span class="tg">'+esc(b.caste)+'</span>'+(b.area?'<span class="tg">'+esc(b.area)+' Ha</span>':'')+(b.kind==='actual'&&sn?'<span class="tg el">'+esc(sn)+(pn?' · '+esc(pn):'')+'</span>':'')+'</div></div>';
 var pd=row('Father’s or husband’s name',b.guardian)+row('Village',b.village);
 if(pd)h+='<div class="panel"><b class="ct">Personal</b>'+pd+'</div>';
 if(crops)h+='<div class="panel"><b class="ct">Crops</b><div class="kv" style="border-top:0">'+crops+'</div></div>';
 if(ph||b.alt||act)h+='<div class="panel bcard"><div style="padding:14px 16px 6px"><b class="ct" style="margin-bottom:4px">Contact</b>'+row('Mobile number',ph)+row('Alternate number',b.alt)+'</div>'+(act?'<div class="bact">'+act+'</div>':'')+'</div>';
 if(b.voter||aad)h+='<div class="panel"><b class="ct">ID details</b>'+row('Voter ID',b.voter)+(aad?'<div class="kv"><span>Aadhaar number</span><span id="bvAad" data-m="'+am+'" data-f="'+af+'" data-shown="0" style="display:inline;font-size:inherit;color:inherit">'+am+'</span><button type="button" class="sm" id="bvShow" style="margin-left:10px;min-height:34px;padding:2px 12px">Show</button></div>':'')+'</div>';
 if(b.remarks)h+='<div class="panel"><b class="ct">Remarks</b><p style="margin:0;white-space:pre-wrap;word-break:break-word">'+esc(b.remarks)+'</p></div>';
 h+='<button type="button" id="bvClose" style="width:100%">Close</button>';
 $('bnSheetBody').innerHTML=h;openSheet();
}
function closeBene(){bnEditId=null;show('bnEdit',false);show('bnHome',true);renderBene()}
function saveBene(){
 var er=$('beErr'),name=$('beName').value.trim(),pr=$('bePhone').value.trim(),ph=pr?normPhone(pr):'',ar=$('beArea').value.trim();
 function bad(t,id){er.textContent=t;show('beErr',true);$(id).focus()}
 if(!name)return bad('Enter the full name.','beName');
 if(pr&&!/^\d{10}$/.test(ph))return bad('Enter a 10-digit mobile number, or leave it blank.','bePhone');
 if(ar&&!(parseFloat(ar)>=0))return bad('Enter the area as a number.','beArea');
 var vt=$('beVot').value.trim(),aa=$('beAad').value.replace(/\D/g,''),al=$('beAlt').value.trim(),lk=$('beLink').value.trim(),co=$('beCo').value.trim();
 if(vt&&!/^[A-Z]{3}[0-9]{7}$/.test(vt))return bad('Voter ID is 3 letters followed by 7 digits, for example ABC1234567.','beVot');
 if(aa&&!/^\d{12}$/.test(aa))return bad('Aadhaar number must be exactly 12 digits.','beAad');
 if(al&&!/^\d{10}$/.test(normPhone(al)))return bad('Enter a 10-digit alternate number, or leave it blank.','beAlt');
 if(lk&&!okLink(lk))return bad('Paste a Google Maps link, or leave it blank.','beLink');
 if(co&&!parseCo(co))return bad('Coordinates look like 26.7271, 94.6372 (latitude, longitude).','beCo');
 var rec={kind:document.querySelector('input[name=bekind]:checked').value,name:name,guardian:$('beGuard').value.trim(),village:$('beVil').value.trim(),caste:document.querySelector('input[name=becaste]:checked').value,area:ar,scheme:document.querySelector('input[name=bekind]:checked').value==='petitioner'?'':$('beSch').value,point:document.querySelector('input[name=bekind]:checked').value==='petitioner'?'':$('bePt').value,phone:ph,voter:vt,aadhaar:aa,alt:al?normPhone(al):'',link:lk,co:co,remarks:$('beRem').value.trim(),
  crops:bnCrops.filter(function(r){return r.c}).map(function(r){return{c:r.c,a:r.a&&parseFloat(r.a)>=0?String(parseFloat(r.a)):''}}),updated:new Date().toISOString()};
 if(bnEditId==='new'){rec.id='b'+Date.now()+Math.random().toString(36).slice(2,6);rec.created=rec.updated;S.bene.push(rec)}
 else{var b=S.bene.filter(function(z){return z.id===bnEditId})[0];if(b)Object.keys(rec).forEach(function(k){b[k]=rec[k]})}
 save();document.querySelector('input[name=bnk][value='+rec.kind+']').checked=true;toast('Details saved');var vid=bnEditId;closeBene();if(vid!=='new')viewBene(vid);
}
function deleteBene(){S.bene=S.bene.filter(function(z){return z.id!==bnEditId});save();toast('Entry deleted');closeBene()}

/* customise form */
var tplDraft=null,tplEditId=null;
function setp(o,p,v){var k=p.split('.'),i;for(i=0;i<k.length-1;i++)o=o[k[i]];o[k[k.length-1]]=v}
function tin(path,label,val){return'<div style="margin-top:10px"><label>'+label+'</label><input data-t="'+path+'" value="'+esc(val||'')+'"></div>'}
function tsum(t){return'<summary style="cursor:pointer;min-height:32px"><b>'+t+'</b></summary>'}
function openTpl(){
 var t=tplById(utRec().tpl);
 tplDraft=JSON.parse(JSON.stringify(t));
 if(t.builtin){tplEditId='new';tplDraft.name=t.name+' (edited)';delete tplDraft.builtin;tplDraft.id=Irriga.newId('tpl')}
 else tplEditId=t.id;
 go('tpl');
}
function renderTpCrops(){
 var d=tplDraft;
 $('tpCrops').innerHTML=d.crops.map(function(c,i){return'<div class="crow3" data-ci="'+i+'"><input data-tcn="1" value="'+esc(c.name)+'" aria-label="Crop name" placeholder="Crop name"><button type="button" data-tup="'+i+'" aria-label="Move up">↑</button><button type="button" data-tdn="'+i+'" aria-label="Move down">↓</button><button type="button" data-trm="'+i+'" aria-label="Remove crop">✕</button></div>'}).join('');
 $('tpCount').textContent='Crops ('+d.crops.length+')';
}
function renderTpl(){
 var d=tplDraft;if(!d){go('util');return}
 var Ls=[['month','Month line'],['date','Date line'],['scheme','Scheme name line'],['uin','UIN line'],['sub','Sub division line'],['div','Division line'],['pot','Irrigation potential line'],['prog','Programme line'],['vol','Volume line']];
 var Hs=[['crop','Crop column'],['fresh','Fresh area column'],['rew','Re-watered area column'],['cult','Cultivators heading'],['cat','Category heading'],['nos','Numbers heading'],['total','Crop table total row'],['ctotal','Cultivators total row']];
 var h='<button type="button" class="sm" data-go="util" style="margin-bottom:10px">← Back to Utilisation</button><h2 class="h2">'+(tplEditId==='new'?'New form':'Edit form')+'</h2>'
  +'<div class="panel"><label for="tpName">Form name</label><input id="tpName" data-t="name" value="'+esc(d.name)+'" placeholder="Form name"><p class="note">'+(tplEditId==='new'?'':'Changes apply to every statement that uses this form.')+'</p></div>'
  +'<details class="panel">'+tsum('Title and field labels')+tin('title','Title',d.title)+Ls.map(function(x){return tin('L.'+x[0],x[1],d.L[x[0]])}).join('')+tin('U.area','Area unit',d.U.area)+tin('U.vol','Volume unit',d.U.vol)+'</details>'
  +'<details class="panel">'+tsum('Table headings')+Hs.map(function(x){return tin('H.'+x[0],x[1],d.H[x[0]])}).join('')+d.cats.map(function(c,i){return'<div style="margin-top:10px"><label>Cultivator category '+(i+1)+'</label><input data-tc="'+i+'" value="'+esc(c[1])+'"></div>'}).join('')+'</details>'
  +'<details class="panel" open><summary style="cursor:pointer;min-height:32px"><b id="tpCount"></b></summary><div id="tpCrops"></div><button type="button" class="sm" id="tpAddCrop" style="margin-top:10px">+ Add crop</button></details>'
  +'<details class="panel">'+tsum('Footnotes and signatures')+d.notes.map(function(n,i){return'<div style="margin-top:10px"><label>Footnote '+(i+1)+'</label><input data-tn="'+i+'" value="'+esc(n)+'"></div>'}).join('')+d.sig.map(function(n,i){return'<div style="margin-top:10px"><label>Signature line '+(i+1)+'</label><input data-ts="'+i+'" value="'+esc(n)+'"></div>'}).join('')+'</details>'
  +'<p class="err hide" id="tpErr" role="alert"></p><div class="actions"><button type="button" id="tpCancel">Cancel</button><button type="button" class="pri" id="tpSave">Save form</button></div>'
  +(tplEditId!=='new'?'<button type="button" class="dng" id="tpDel" style="width:100%">Delete this form</button>':'');
 $('tpBody').innerHTML=h;renderTpCrops();window.scrollTo(0,0);
}
function saveTpl(){
 var d=tplDraft,er=$('tpErr');
 function bad(t){er.textContent=t;show('tpErr',true);er.scrollIntoView({block:'center'})}
 d.name=(d.name||'').trim();if(!d.name)return bad('Give the form a name.');
 d.crops=d.crops.filter(function(c){return(c.name||'').trim()});
 if(!d.crops.length)return bad('Add at least one crop.');
 d.crops.forEach(function(c){c.name=c.name.trim()});
 if(tplEditId==='new'){R.templates.add(d);var r=utSave();r.tpl=d.id}
 else R.templates.replace(d);
 save();toast('Form saved');tplDraft=null;go('util');
}
function delTpl(){
 var id=tplDraft.id,n=R.util.countUsingTemplate(id,S.ut.s,S.ut.m);
 if(n){toast('This form is used by '+n+' other saved '+(n===1?'statement':'statements')+', so it can’t be deleted.','info');return}
 R.templates.remove(id);
 var cs=R.util.get(S.ut.s,S.ut.m);if(cs&&cs.tpl===id)cs.tpl=defTpl().id;
 save();toast('Form deleted. This statement now uses the standard form.');tplDraft=null;go('util');
}

/* ids and location */
var IPIN='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
function parseCo(v){var m=String(v||'').match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);if(!m)return null;var a=+m[1],b=+m[2];return(a>=-90&&a<=90&&b>=-180&&b<=180)?[a,b]:null}
function okLink(v){return /^https?:\/\/((www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps|share\.google)/i.test(v)}
function mapUrl(link,co){
 if(link&&okLink(link))return link;
 var c=parseCo(co);
 return c?'https://www.google.com/maps/search/?api=1&query='+c[0]+','+c[1]:'';
}
function fmtId(t){
 if(t.id==='beAad'){var d=t.value.replace(/\D/g,'').slice(0,12);t.value=d.replace(/(\d{4})(?=\d)/g,'$1 ')}
 else if(t.id==='beVot'){var raw=t.value.toUpperCase().replace(/[^A-Z0-9]/g,''),o='',i;for(i=0;i<raw.length&&o.length<10;i++){var ch=raw[i];if(o.length<3){if(/[A-Z]/.test(ch))o+=ch}else if(/[0-9]/.test(ch))o+=ch}t.value=o}
 else if(t.id==='beAlt')t.value=t.value.replace(/\D/g,'').slice(0,10);
}

/* send contacts and sending */
var rcMode='view',rcEditId=null,ROLES=['JA','SO','SDO','EE','Other'],sendCtx=null,XLM='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function rcList(){S.recips=(S.recips||[]).filter(function(r){return r.kind!=='group'});return S.recips}
function rcMask(r){
 var o=[];
 if(r.email)o.push(r.email.replace(/^(.).*(@.*)$/,'$1•••$2'));
 if(r.wa)o.push('WhatsApp •••• '+r.wa.slice(-4));
 return o.join(' · ');
}
function rcTag(r){return'<span class="tg">'+esc(r.role||'Official')+'</span>'}
function rcPanel(){
 var L=rcList();
 if(rcMode==='auth')return'<div class="panel"><b class="ct">Confirm it’s you</b><input id="rcAuth" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="PIN" aria-label="PIN"><p class="err hide" id="rcAErr" role="alert"></p><div class="actions"><button type="button" id="rcACancel">Cancel</button><button type="button" class="pri" id="rcAGo">Continue</button></div></div>';
 var ed=rcMode==='edit',rows=L.length?L.map(function(r){
  return'<div class="kv"><div class="row sp"><div style="min-width:0"><b>'+esc(r.name)+'</b> '+rcTag(r)+'</div>'+(ed?'<div style="display:flex;gap:6px"><button type="button" class="sm" data-rce="'+r.id+'">Edit</button><button type="button" class="sm dng" style="margin-top:0" data-rcd="'+r.id+'">Remove</button></div>':'')+'</div><span style="margin-top:2px">'+esc(rcMask(r))+'</span></div>';
 }).join(''):'<p class="note" style="margin:8px 0 0">No contacts yet.</p>';
 var h='<div class="panel"><div class="row sp"><b class="ct" style="margin:0">Official Contacts</b>'+(ed?'<button type="button" class="pri sm" id="rcDone" style="padding:8px 18px">Done</button>':'<button type="button" class="sm" id="rcManage">Manage</button>')+'</div>'
  +'<div style="margin-top:8px">'+rows+'</div></div>';
 if(!ed)return h;
 var e=rcEditId?L.filter(function(x){return x.id===rcEditId})[0]:null,kind=e?e.kind:'person';
 return h+'<div class="panel"><b class="ct">'+(e?'Edit contact':'Add a contact')+'</b>'
  +'<div style="margin-top:12px"><label for="rcName">Name</label><input id="rcName" autocomplete="off" placeholder="Name" value="'+esc(e?e.name:'')+'"></div>'
  +'<div id="rcPerson"><div style="margin-top:12px"><label for="rcRole">Designation</label><select id="rcRole">'+ROLES.map(function(r){return'<option'+(e&&e.role===r?' selected':'')+'>'+r+'</option>'}).join('')+'</select></div>'
  +'<div style="margin-top:12px"><label for="rcEmail">Email</label><input id="rcEmail" type="email" inputmode="email" autocomplete="off" placeholder="Email" value="'+esc(e?e.email:'')+'"></div>'
  +'<div style="margin-top:12px"><label for="rcWa">WhatsApp number</label><input id="rcWa" type="tel" inputmode="numeric" maxlength="10" data-ph="1" placeholder="10-digit number" value="'+esc(e?e.wa:'')+'"></div></div>'
  +'<p class="err hide" id="rcErr" role="alert"></p><div class="actions"><button type="button" id="rcNew">'+(e?'Cancel edit':'Clear')+'</button><button type="button" class="pri" id="rcSave">Save contact</button></div></div>';
}
function rcAuthGo(){reauth('rcAuth','rcAErr',function(){rcMode='edit';renderSettings()})}
function rcSave(){
 var kind='person',name=$('rcName').value.trim(),er=$('rcErr');
 function bad(t,id){er.textContent=t;show('rcErr',true);$(id).focus()}
 if(!name)return bad('Enter a name.','rcName');
 var rec={id:rcEditId||('r'+Date.now()+Math.random().toString(36).slice(2,6)),kind:kind,name:name,role:'',email:'',wa:'',link:''};
   var em=$('rcEmail').value.trim(),raw=$('rcWa').value.trim(),wa=normPhone(raw);
  if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return bad('Enter a valid email address, or leave it blank.','rcEmail');
  if(raw&&!/^\d{10}$/.test(wa))return bad('Enter a 10-digit WhatsApp number, or leave it blank.','rcWa');
  if(!em&&!raw)return bad('Add an email address or a WhatsApp number.','rcEmail');
  rec.role=$('rcRole').value;rec.email=em;rec.wa=raw?wa:'';
 var L=rcList(),i=-1,k;
 for(k=0;k<L.length;k++)if(L[k].id===rec.id)i=k;
 if(i>-1)L[i]=rec;else L.push(rec);
 save();toast('Contact saved');rcEditId=null;renderSettings();
}

/* sending a report */
function sendMsg(title){var p=S.profile||{};return title+'\nFrom: '+(p.name||'')+(p.role?' ('+p.role+')':'')+(R.org.sub()?', '+R.org.sub():'')}
function dpoBlob(all){
 var sc=curS(),p=cur(),list=all?sc.points:[p],used={},wb=new ExcelJS.Workbook(),n=days();
 list.forEach(function(q){
  var items=[],i,k;
  for(i=1;i<=n;i++){var r=recFor(q.id,i)||blank();if(!r.x)items.push({d:i,r:r})}
  var pages=Math.max(1,Math.ceil(items.length/PER));
  for(k=0;k<pages;k++)addSheet(wb,sheetName(q.name.slice(0,22)+(pages>1?' - '+(k+1):''),used),sc,q,items.slice(k*PER,k*PER+PER));
 });
 return wb.xlsx.writeBuffer().then(function(buf){return new Blob([buf],{type:XLM})});
}
function fileSafe(t,fb){var f=t.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'_');return(f.length>8?f:fb)+'.xlsx'}
function openSend(type){
 if(typeof ExcelJS==='undefined'){say('The Excel tool did not load. Check your connection and try again.');return}
 var sc,pt,label,month,title,name,pr;
 if(type==='dpo'){
  sc=curS();pt=cur();
  if(!pt){say('Add a scheme and a point first.');return}
  var all=document.querySelector('input[name=xs]:checked').value==='all';
  month=monthName();label=sc.name+(all?'':' / '+pt.name);
  title='Daily Pump Operation report: '+label+', '+month;
  name=fileSafe('DPO '+sc.name+(all?'':' '+pt.name)+' '+S.month,'DPO_report_'+S.month);
  pr=dpoBlob(all);
 }else{
  sc=utScheme();
  if(!sc){say('Add a scheme first.');return}
  month=monthLabel(S.ut.m);label=sc.name;
  title='Monthly Utilisation statement: '+label+', '+month;
  name=fileSafe('Utilisation '+sc.name+' '+S.ut.m,'Utilisation_'+S.ut.m);
  pr=utExcel(utModel()).xlsx.writeBuffer().then(function(buf){return new Blob([buf],{type:XLM})});
 }
 sendCtx={blob:null,name:name,subject:title,msg:sendMsg(title)};
 $('bnSheetBody').innerHTML='<p class="note" style="text-align:center;padding:20px 0">Preparing the file…</p>';openSheet();
 pr.then(function(b){sendCtx.blob=b;renderSend()},function(){$('bnSheetBody').innerHTML='<p class="err">Could not prepare the file. Close this and try again.</p><button type="button" id="sdClose" style="width:100%;margin-top:10px">Close</button>'});
}
function renderSend(){
 var c=sendCtx,L=rcList(),people=L.filter(function(k){return k.kind==='person'}),f=null,can=false;
 try{f=new File([c.blob],c.name,{type:c.blob.type});can=!!(navigator.canShare&&navigator.canShare({files:[f]}))}catch(e){}
 var body=encodeURIComponent(c.msg+'\n\n(Please attach the file: '+c.name+')'),sub=encodeURIComponent(c.subject),wam=encodeURIComponent(c.msg+'\nReport file: '+c.name);
 var h='<div class="panel"><b class="ct">Send report</b><p class="note" style="margin:0;word-break:break-word">'+esc(c.name)+'</p><div class="actions">'+(can?'<button type="button" class="pri" id="sdShare">Share file…</button>':'')+'<button type="button"'+(can?'':' class="pri"')+' id="sdSave">Save file</button></div><p class="note">'+(can?'':'Sharing the file directly isn’t available here. Save the file, use the shortcuts below, and attach it in the message.')+'</p></div>';
 if(!L.length)h+='<div class="panel"><p class="note" style="margin:0 0 10px">No contacts yet. Add officials in Settings.</p><button type="button" class="pri" id="sdSettings">Open Settings</button></div>';
 if(people.length){
  var em=people.filter(function(k){return k.email}).map(function(k){return k.email});
  h+='<div class="panel"><div class="row sp"><b class="ct" style="margin:0">Officials</b>'+(em.length>1?'<a class="lk" href="mailto:'+em.join(',')+'?subject='+sub+'&body='+body+'">Email all</a>':'')+'</div>'
   +people.map(function(k){return'<div class="kv"><div class="row sp"><div style="min-width:0"><b>'+esc(k.name)+'</b> '+rcTag(k)+'</div><div style="display:flex;gap:6px">'
    +(k.email?'<a class="lkb" href="mailto:'+esc(k.email)+'?subject='+sub+'&body='+body+'">Email</a>':'')
    +(k.wa?(can?'<button type="button" class="lkb" data-sdwa="'+k.id+'">WhatsApp</button>':'<a class="lkb" href="https://wa.me/91'+k.wa+'?text='+wam+'" target="_blank" rel="noopener">WhatsApp</a>'):'')+'</div></div></div>'}).join('')+'</div>';
 }
 if(people.some(function(k){return k.wa}))h+='<p class="note">'+(can?'':'Sharing the file directly isn’t available here, so WhatsApp opens with the message only. Save the file and attach it in the chat.')+'</p>';
 h+='<button type="button" id="sdClose" style="width:100%">Close</button>';
 $('bnSheetBody').innerHTML=h;
}
function shareNow(){
 var c=sendCtx;if(!c||!c.blob)return;
 var f=new File([c.blob],c.name,{type:c.blob.type});
 navigator.share({files:[f],title:c.subject,text:c.msg}).then(function(){toast('Report shared','ok')},function(e){if(e&&e.name==='AbortError')return;toast('Sharing isn’t available here. Save the file instead.','info')});
}

/* tasks */
var tkEditId=null,tkPop='';
var IDOC='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
var ICHK='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>';
var ITICK='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
var TKT=[['call','Call'],['visit','Visit'],['report','Report'],['other','Other']];
function tkList(){return S.tasks||(S.tasks=[])}
function tkIcon(t){return t==='call'?IPH:t==='visit'?IPIN:t==='report'?IDOC:ICHK}
function tkTypeName(t){return TKT.filter(function(x){return x[0]===t})[0][1]}
function tkState(t){
 if(t.done)return'done';
 if(!t.due)return'none';
 var td=dkey(new Date());
 if(t.due<td)return'over';
 if(t.due===td){var hm=new Date().toTimeString().slice(0,5);return t.time&&t.time<hm?'over':'today'}
 return'up';
}
function tkDue(t){
 if(!t.due)return'No date';
 var d=new Date(t.due+'T00:00:00'),n=new Date();n.setHours(0,0,0,0);
 var diff=Math.round((d-n)/86400000),l=diff===0?'Today':diff===1?'Tomorrow':d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
 return l+(t.time?', '+ap(tm(t.time)):'');
}
function tkSort(a,b){return((a.due||'9999')+(a.time||'99:99'))>((b.due||'9999')+(b.time||'99:99'))?1:-1}
function renderNtTabs(a){
 var open=tkList().filter(function(t){return!t.done}).length;
 function h(n){return'<div class="seg" role="radiogroup" aria-label="Show" style="margin-bottom:12px"><label><input type="radio" name="ntk'+n+'" value="notes"'+(a==='notes'?' checked':'')+'><span>Notes</span></label><label><input type="radio" name="ntk'+n+'" value="tasks"'+(a==='tasks'?' checked':'')+'><span>Tasks'+(open?' ('+open+')':'')+'</span></label></div>'}
 $('ntTabs1').innerHTML=h(1);$('ntTabs2').innerHTML=h(2);
}
function switchNt(k){
 var t=k==='tasks';
 show('ntHome',!t);show('tkHome',t);show('ntEdit',false);show('tkEdit',false);
 renderNtTabs(k);
 if(t)renderTasks();else renderNotes();
}
function tkBadge(){
 var n=tkList().filter(function(t){var s=tkState(t);return s==='over'||s==='today'}).length,b=$('ntBadge');
 if(!b)return;
 b.textContent=n;b.setAttribute('aria-label',n+' tasks due');show('ntBadge',n>0);
}
function tkRow(t){
 var st=tkState(t),sn=schName(t.scheme),per=(S.bene||[]).filter(function(b){return b.id===t.person})[0];
 return'<div class="tk'+(t.done?' done':'')+'"><button type="button" class="tkc'+(tkPop===t.id?' pop':'')+'" data-tdone="'+t.id+'" role="checkbox" aria-checked="'+(t.done?'true':'false')+'" aria-label="Mark '+esc(t.title)+' done">'+ITICK+'</button>'
  +'<button type="button" class="tkm" data-tid="'+t.id+'"><span class="tkt">'+esc(t.title)+'</span><span class="tkd '+st+'">'+tkIcon(t.type)+esc(tkDue(t))+(sn?' · '+esc(sn):'')+(per?' · '+esc(per.name):'')+'</span></button></div>';
}
function renderTasks(){
 var L=tkList(),open=L.filter(function(t){return!t.done}).length;
 $('tkCount').textContent=open?'Tasks · '+open+' open':'Tasks';
 renderNtTabs('tasks');
 if(!L.length){$('tkList').innerHTML='<div class="panel" style="text-align:center;padding:28px 16px"><b class="ct">No tasks yet</b><button type="button" class="pri" id="tkNew2" style="margin-top:6px">Add a task</button></div>';return}
 var g={over:[],today:[],up:[],none:[],done:[]};
 L.slice().sort(tkSort).forEach(function(t){g[tkState(t)].push(t)});
 g.done.sort(function(a,b){return(b.doneAt||'')>(a.doneAt||'')?1:-1});
 var h='';
 [['over','Overdue'],['today','Today'],['up','Upcoming'],['none','No date']].forEach(function(x){
  if(g[x[0]].length)h+='<div class="tks'+(x[0]==='over'?' over':'')+'">'+x[1]+' · '+g[x[0]].length+'</div>'+g[x[0]].map(tkRow).join('');
 });
 if(g.done.length)h+='<details><summary class="tks" style="cursor:pointer">Done · '+g.done.length+'</summary>'+g.done.map(tkRow).join('')+'</details>';
 $('tkList').innerHTML=h;
}
function toggleTask(id){
 var t=tkList().filter(function(z){return z.id===id})[0];if(!t)return;
 t.done=!t.done;t.doneAt=t.done?new Date().toISOString():'';tkPop=t.done?id:'';
 save();renderTasks();tkBadge();
}
function viewTask(id){
 var t=tkList().filter(function(z){return z.id===id})[0];if(!t)return;
 tkEditId=id;
 var sn=schName(t.scheme),per=(S.bene||[]).filter(function(b){return b.id===t.person})[0],acts='';
 if(per&&per.phone)acts+='<a class="bl" href="tel:+91'+per.phone+'" aria-label="Call">'+IPH+'Call</a><a class="bl" href="https://wa.me/91'+per.phone+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+IWA+'WhatsApp</a>';
 var mu=per?mapUrl(per.link,per.co):'';
 if(mu)acts+='<a class="bl" href="'+esc(mu)+'" target="_blank" rel="noopener" aria-label="Open location in Google Maps">'+IPIN+'Map</a>';
 $('bnSheetBody').innerHTML='<div class="panel"><b class="sn">'+esc(t.title)+'</b><span class="bsub">'+tkTypeName(t.type)+' · '+esc(tkDue(t))+(t.done?' · Done':'')+'</span>'
  +((sn||per)?'<div class="tags">'+(sn?'<span class="tg el">'+esc(sn)+'</span>':'')+(per?'<span class="tg">'+esc(per.name)+'</span>':'')+'</div>':'')
  +(t.details?'<p style="margin:12px 0 0;white-space:pre-wrap;word-break:break-word;line-height:1.5">'+esc(t.details)+'</p>':'')+'</div>'
  +(acts?'<div class="panel bcard"><div class="bact">'+acts+'</div></div>':'')
  +'<div class="actions"><button type="button" id="tkvDone">'+(t.done?'Reopen':'Mark done')+'</button><button type="button" class="pri" id="tkvEdit">Edit</button></div><button type="button" id="tkvClose" style="width:100%;margin-top:8px">Close</button>';
 openSheet();
}
function openTask(id){
 var t=id==='new'?null:tkList().filter(function(z){return z.id===id})[0];
 if(id!=='new'&&!t)return;
 tkEditId=id;
 var people=(S.bene||[]).slice().sort(function(a,b){return a.name.toLowerCase()>b.name.toLowerCase()?1:-1});
 $('tkEdit').innerHTML='<h2 class="h2">'+(t?'Edit task':'New task')+'</h2><div class="panel"><label for="tkTitle">Task</label><input id="tkTitle" autocomplete="off" value="'+esc(t?t.title:'')+'">'
  +'<div style="margin-top:12px"><label>Type</label>'+seg('tkty',TKT,t?t.type:'call','Task type')+'</div>'
  +'<div style="margin-top:12px"><label for="tkDue">Due date</label><input id="tkDue" type="date" value="'+esc(t?t.due:'')+'"><div class="actions" style="margin-top:8px"><button type="button" class="sm" data-tkd="0">Today</button><button type="button" class="sm" data-tkd="1">Tomorrow</button><button type="button" class="sm" data-tkd="7">Next week</button></div></div>'
  +'<div style="margin-top:12px"><label for="tkTime">Time (optional)</label><input id="tkTime" type="time" value="'+esc(t?t.time:'')+'"></div>'
  +'<div style="margin-top:12px"><label for="tkSch">Scheme (optional)</label><select id="tkSch"><option value="">None</option>'+R.schemes.all().map(function(x){return'<option value="'+x.id+'"'+(t&&t.scheme===x.id?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></div>'
  +(people.length?'<div style="margin-top:12px"><label for="tkPer">Person (optional)</label><select id="tkPer"><option value="">None</option>'+people.map(function(b){return'<option value="'+b.id+'"'+(t&&t.person===b.id?' selected':'')+'>'+esc(b.name)+(b.village?' ('+esc(b.village)+')':'')+'</option>'}).join('')+'</select></div>':'')
  +'<div style="margin-top:12px"><label for="tkDet">Details (optional)</label><textarea id="tkDet" style="min-height:90px">'+esc(t?t.details:'')+'</textarea></div>'
  +'<p class="err hide" id="tkErr" role="alert"></p><div class="actions"><button type="button" id="tkCancel">Cancel</button><button type="button" class="pri" id="tkSave">Save task</button></div>'
  +(t?'<button type="button" class="dng" id="tkDel" style="width:100%">Delete task</button>':'')+'</div>';
 show('ntHome',false);show('tkHome',false);show('tkEdit',true);window.scrollTo(0,0);$('tkTitle').focus();
}
function closeTask(){tkEditId=null;show('tkEdit',false);show('tkHome',true);renderTasks();tkBadge()}
function saveTask(){
 var title=$('tkTitle').value.trim(),due=$('tkDue').value,time=$('tkTime').value,er=$('tkErr');
 function bad(m,id){er.textContent=m;show('tkErr',true);$(id).focus()}
 if(!title)return bad('Enter the task.','tkTitle');
 if(time&&!due)return bad('Pick a due date for the time.','tkDue');
 var per=$('tkPer')?$('tkPer').value:'',L=tkList(),t=tkEditId==='new'?null:L.filter(function(z){return z.id===tkEditId})[0];
 var rec={title:title,type:document.querySelector('input[name=tkty]:checked').value,due:due,time:time,scheme:$('tkSch').value,person:per,details:$('tkDet').value.trim()};
 if(t)Object.keys(rec).forEach(function(k){t[k]=rec[k]});
 else{rec.id='t'+Date.now()+Math.random().toString(36).slice(2,6);rec.done=false;rec.doneAt='';rec.created=new Date().toISOString();L.push(rec)}
 save();toast('Task saved');closeTask();
}
function deleteTask(){S.tasks=tkList().filter(function(z){return z.id!==tkEditId});save();toast('Task deleted');closeTask()}

/* SA signature */
function b2u(b){var a=new Uint8Array(b),t='',i;for(i=0;i<a.length;i++)t+=String.fromCharCode(a[i]);return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function u2b(u){var t=atob(u.replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(t.length),i;for(i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a.buffer}
function rnd(n){var a=new Uint8Array(n);crypto.getRandomValues(a);return a}
function bioEnable(){
 try{
  if(!(window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.create))throw new Error('x');
  navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'Daily Pump Operation'},user:{id:rnd(16),name:S.profile.name||'user',displayName:S.profile.name||'user'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000}})
  .then(function(c){S.profile.cred=b2u(c.rawId);save();renderSettings();toast('Fingerprint turned on','ok')},function(){toast('Fingerprint couldn’t be set up here.','info')});
 }catch(e){toast('Fingerprint isn’t available on this device.','info')}
}
function bioSign(){
 try{
  return navigator.credentials.get({publicKey:{challenge:rnd(32),allowCredentials:[{type:'public-key',id:u2b(S.profile.cred),transports:['internal']}],userVerification:'required',timeout:60000}})
  .then(function(a){var d=new Uint8Array(a.response.authenticatorData);if(!(d[32]&4))throw new Error('uv');return true});
 }catch(e){return Promise.reject(e)}
}
function sgSection(){
 return'<div class="kv" style="margin-top:16px"><span>SA signature</span>'+(S.sign?'<img src="'+S.sign+'" alt="Your signature" style="max-width:100%;max-height:70px;background:#fff;border-radius:8px;padding:4px;margin-top:6px">':'Not added')+'</div>'
  +'<div class="actions"><button type="button" id="sgPick">'+(S.sign?'Replace PNG':'Upload PNG')+'</button>'+(S.sign?'<button type="button" class="dng" style="margin-top:0" id="sgDel">Remove</button>':'')+'</div><input type="file" id="sgFile" accept="image/png" class="hide">'
  +'<div class="kv" style="margin-top:16px"><span>Fingerprint for signing</span>'+(S.profile.cred?'On':'Off')+'</div><button type="button" id="bioBtn" style="width:100%;margin-top:8px">'+(S.profile.cred?'Turn off fingerprint':'Turn on fingerprint')+'</button>';
}
function loadSign(f){
 if(!f)return;
 if(f.type!=='image/png'){toast('Choose a PNG image.','info');return}
 var rd=new FileReader();
 rd.onload=function(){
  var img=new Image();
  img.onload=function(){
   var k=Math.min(1,420/img.width,170/img.height),w=Math.max(1,Math.round(img.width*k)),h=Math.max(1,Math.round(img.height*k)),c=document.createElement('canvas');
   c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
   S.sign=c.toDataURL('image/png');S.signDim={w:w,h:h};save();renderSettings();toast('Signature saved','ok');
  };
  img.onerror=function(){toast('That image couldn’t be read.','info')};
  img.src=rd.result;
 };
 rd.readAsDataURL(f);
}
function signCounts(){
 var n=days(),tot=0,sig=0,i;
 for(i=1;i<=n;i++){var r=rec(i);if(r&&!r.x&&(dayMins(r)||r.r)){tot++;if(r.sg)sig++}}
 return{tot:tot,sig:sig};
}
function renderSgBox(){
 var b=$('sgBox');if(!b)return;
 if(!cur()){b.classList.add('hide');b.innerHTML='';return}
 b.classList.remove('hide');
 var c=signCounts();
 b.innerHTML='<div class="row sp"><b class="ct" style="margin:0">SA signature</b><span class="note" style="margin:0">'+c.sig+' of '+c.tot+' signed</span></div>'
  +(S.sign?'<div class="actions"><button type="button" class="pri" id="sgSign"'+(c.tot>c.sig?'':' disabled')+'>Sign recorded days</button>'+(c.sig?'<button type="button" id="sgClear">Clear</button>':'')+'</div>':'<button type="button" data-go="settings" style="width:100%;margin-top:10px">Add your signature in Settings</button>');
}
function openSign(){
 var c=signCounts(),n=c.tot-c.sig;
 $('bnSheetBody').innerHTML='<div class="panel"><b class="ct">Confirm to sign</b><p style="margin:0 0 10px">'+n+(n===1?' day':' days')+' will be signed.</p><input id="sgAuth" type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin="1" placeholder="PIN" aria-label="PIN"><p class="err hide" id="sgAErr" role="alert"></p>'
  +(S.profile.cred?'<button type="button" id="sgBio" style="width:100%;margin-top:10px">Use fingerprint</button>':'')+'</div><button type="button" id="sgCancel" style="width:100%">Cancel</button>';
 openSheet();
}
function doSign(){
 closeSheet();
 var n=days(),c=0,i;
 for(i=1;i<=n;i++){var r=rec(i);if(r&&!r.x&&(dayMins(r)||r.r)&&!r.sg){r.sg=true;c++}}
 save();renderList();renderSheet();toast(c?'Signed '+c+(c===1?' day':' days'):'Nothing to sign','ok');
}
function clearSigns(){
 var n=days(),i;
 for(i=1;i<=n;i++){var r=rec(i);if(r)r.sg=false}
 save();renderList();renderSheet();toast('Signatures cleared','info');
}

/* events */
$('tabs').addEventListener('click',function(e){var b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
$('vUtil').addEventListener('click',function(e){
 var g=e.target.closest('[data-go]');if(g){go(g.dataset.go);return}
 if(e.target.id==='utPrint')utPrint();else if(e.target.id==='utXlsx')utExport();else if(e.target.id==='utUseBen')useBen();else if(e.target.id==='utCust')openTpl();else if(e.target.id==='utSend')openSend('util');
});
$('utBody').addEventListener('input',utInput);
$('utScheme').addEventListener('change',function(e){S.ut.s=e.target.value;save();renderUtil()});
$('utMonth').addEventListener('change',function(e){if(e.target.value){S.ut.m=e.target.value;save();renderUtil()}});
window.addEventListener('afterprint',function(){document.body.classList.remove('pu')});
$('impPick').addEventListener('click',function(){$('impFile').click()});
$('impFile').addEventListener('change',function(e){impFile(e.target.files[0]);e.target.value=''});
$('impTpl').addEventListener('click',impTemplate);
document.querySelector('main').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='sgPick')$('sgFile').click();
 else if(b.id==='sgDel')arm(b,'Remove',function(){S.sign='';S.signDim=null;save();renderSettings();toast('Signature removed','info')});
 else if(b.id==='bioBtn'){if(S.profile.cred){delete S.profile.cred;save();renderSettings();toast('Fingerprint turned off','info')}else bioEnable()}
 else if(b.id==='sgSign')openSign();
 else if(b.id==='sgClear')arm(b,'Clear',clearSigns);
});
document.querySelector('main').addEventListener('change',function(e){if(e.target.id==='sgFile'){loadSign(e.target.files[0]);e.target.value=''}});
$('bnSheetWrap').addEventListener('input',function(e){
 if(e.target.id!=='sgAuth')return;
 e.target.value=e.target.value.replace(/\D/g,'').slice(0,4);
 if(e.target.value.length===4)reauth('sgAuth','sgAErr',doSign);
});
$('bnSheetWrap').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='sgBio')bioSign().then(doSign,function(){toast('Fingerprint didn’t work. Use your PIN.','info')});
 else if(b.id==='sgCancel')closeSheet();
});
$('vNotes').addEventListener('change',function(e){if(e.target.name&&e.target.name.indexOf('ntk')===0)switchNt(e.target.value)});
$('tkNew').addEventListener('click',function(){openTask('new')});
$('tkList').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.tdone)toggleTask(b.dataset.tdone);
 else if(b.dataset.tid)viewTask(b.dataset.tid);
 else if(b.id==='tkNew2')openTask('new');
});
$('tkEdit').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.tkd!==undefined){var d=new Date();d.setDate(d.getDate()+ +b.dataset.tkd);$('tkDue').value=dkey(d);return}
 if(b.id==='tkSave')saveTask();
 else if(b.id==='tkCancel')closeTask();
 else if(b.id==='tkDel')arm(b,'Delete task',deleteTask);
});
$('bnSheetWrap').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='tkvDone'){toggleTask(tkEditId);closeSheet()}
 else if(b.id==='tkvEdit'){var id=tkEditId;closeSheet();openTask(id)}
 else if(b.id==='tkvClose')closeSheet();
});
$('sendDpo').addEventListener('click',function(){openSend('dpo')});
$('bnSheetWrap').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='sdShare')shareNow();
 else if(b.id==='sdSave'){if(sendCtx&&sendCtx.blob)saveFile(sendCtx.name,sendCtx.blob).then(function(r){toast(r==='saved'?'File saved':r==='declined'?'Save cancelled':'Saving files is not available here.')})}
 else if(b.dataset.sdwa){var kk=rcList().filter(function(x){return x.id===b.dataset.sdwa})[0];toast('Choose WhatsApp, then '+(kk?kk.name:'the person'),'info');shareNow()}
 else if(b.id==='sdClose')closeSheet();
 else if(b.id==='sdSettings'){closeSheet();go('settings')}
});
document.querySelector('main').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='rcManage'){rcMode='auth';renderSettings();var a=$('rcAuth');if(a)a.focus()}
 else if(b.id==='rcACancel'||b.id==='rcDone'){rcMode='view';rcEditId=null;renderSettings()}
 else if(b.id==='rcAGo')rcAuthGo();
 else if(b.id==='rcSave')rcSave();
 else if(b.id==='rcNew'){rcEditId=null;renderSettings()}
 else if(b.dataset.rce){rcEditId=b.dataset.rce;renderSettings();var n=$('rcName');if(n)n.scrollIntoView({block:'center'})}
 else if(b.dataset.rcd){var rid=b.dataset.rcd;arm(b,'Remove',function(){S.recips=rcList().filter(function(x){return x.id!==rid});save();toast('Contact removed');renderSettings()})}
});
$('bnSheetWrap').addEventListener('click',function(e){
 if(e.target.dataset&&e.target.dataset.close){closeSheet();return}
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='bvEdit'){var id=bnEditId;closeSheet();openBene(id)}
 else if(b.id==='bvClose')closeSheet();
 else if(b.id==='bvShow'){var sp=$('bvAad'),sh=sp.dataset.shown==='1';sp.textContent=sh?sp.dataset.m:sp.dataset.f;sp.dataset.shown=sh?'0':'1';b.textContent=sh?'Show':'Hide'}
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeSheet()});
(function(){
 var sh=$('bnSheet'),y0=0,dy=0,drag=false,t0=0;
 sh.addEventListener('touchstart',function(e){if(sh.scrollTop>0)return;y0=e.touches[0].clientY;dy=0;drag=true;t0=Date.now();sh.style.transition='none'},{passive:true});
 sh.addEventListener('touchmove',function(e){if(!drag)return;dy=Math.max(0,e.touches[0].clientY-y0);sh.style.transform='translateY('+dy+'px)'},{passive:true});
 sh.addEventListener('touchend',function(){
  if(!drag)return;drag=false;
  var v=dy/Math.max(1,Date.now()-t0);
  sh.style.transition='transform .2s cubic-bezier(0.23,1,0.32,1)';
  if(dy>110||v>0.6){sh.style.transform='translateY(100%)';setTimeout(function(){sh.style.transition='';sh.style.transform='';closeSheet()},200)}
  else{sh.style.transform='translateY(0)';setTimeout(function(){sh.style.transition='';sh.style.transform=''},220)}
 });
})();
$('impPaste').addEventListener('click',function(){var t=$('impText').value;if(!t.trim()){impSay('Paste some CSV text first.');return}$('impBox').innerHTML='';impPreview(csvParse(t))});
$('shufBtn').addEventListener('click',shuffleAgain);
$('tpBody').addEventListener('input',function(e){
 var d=tplDraft,t=e.target;if(!d)return;
 if(t.dataset.t)setp(d,t.dataset.t,t.value);
 else if(t.dataset.tc!==undefined)d.cats[+t.dataset.tc][1]=t.value;
 else if(t.dataset.tn!==undefined)d.notes[+t.dataset.tn]=t.value;
 else if(t.dataset.ts!==undefined)d.sig[+t.dataset.ts]=t.value;
 else if(t.dataset.tcn){var row=t.closest('[data-ci]');d.crops[+row.dataset.ci].name=t.value}
});
$('tpBody').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b||!tplDraft)return;
 var d=tplDraft,i;
 if(b.id==='tpAddCrop'){d.crops.push({id:'c'+Date.now()+Math.random().toString(36).slice(2,5),name:''});renderTpCrops();var ins=$('tpCrops').querySelectorAll('input');ins[ins.length-1].focus();return}
 if(b.dataset.trm!==undefined){d.crops.splice(+b.dataset.trm,1);renderTpCrops();return}
 if(b.dataset.tup!==undefined){i=+b.dataset.tup;if(i>0){d.crops.splice(i-1,0,d.crops.splice(i,1)[0]);renderTpCrops()}return}
 if(b.dataset.tdn!==undefined){i=+b.dataset.tdn;if(i<d.crops.length-1){d.crops.splice(i+1,0,d.crops.splice(i,1)[0]);renderTpCrops()}return}
 if(b.id==='tpSave')saveTpl();
 else if(b.id==='tpCancel'){tplDraft=null;go('util')}
 else if(b.id==='tpDel')arm(b,'Delete this form',delTpl);
});
$('bnNew').addEventListener('click',function(){openBene('new')});
$('bnQ').addEventListener('input',renderBene);
$('bnF').addEventListener('change',renderBene);
document.querySelectorAll('input[name=bnk]').forEach(function(x){x.addEventListener('change',renderBene)});
$('bnList').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.bid)viewBene(b.dataset.bid);else if(b.id==='bnNew2')openBene('new');
});
$('bnEdit').addEventListener('input',function(e){fmtId(e.target);var r=e.target.closest('[data-ci]');if(r&&e.target.dataset.cf){bnCrops[+r.dataset.ci][e.target.dataset.cf]=e.target.value}});
$('bnEdit').addEventListener('change',function(e){
 var r=e.target.closest('[data-ci]');
 if(e.target.name==='bekind'){show('bePump',e.target.value==='actual');return}
 if(r&&e.target.dataset.cf){bnCrops[+r.dataset.ci][e.target.dataset.cf]=e.target.value;return}
 if(e.target.id==='beSch')fillPts(e.target.value,'');
});
$('bnEdit').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.crm!==undefined){bnCrops.splice(+b.dataset.crm,1);if(!bnCrops.length)bnCrops.push({c:'',a:''});renderCrops();return}
 if(b.id==='beAddCrop'){bnCrops.push({c:'',a:''});renderCrops();return}
 if(b.id==='beSave')saveBene();
 else if(b.id==='beCancel'){var vid=bnEditId;closeBene();if(vid!=='new')viewBene(vid)}
 else if(b.id==='beConv'){document.querySelector('input[name=bekind][value=actual]').checked=true;show('bePump',true);toast('Now a beneficiary. Pick the pump, then save.','info')}
 else if(b.id==='beDel')arm(b,'Delete',deleteBene);
});
$('ntNew').addEventListener('click',function(){openNote('new')});
$('ntQ').addEventListener('input',renderNotes);
$('ntF').addEventListener('change',renderNotes);
$('ntList').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.nid)viewNote(b.dataset.nid);else if(b.id==='ntNew2')openNote('new');
});
$('ntEdit').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='neEditBtn')openNote(ntEditId);
 else if(b.id==='neBack')closeNote();
 else if(b.id==='neSave')saveNote();
 else if(b.id==='neCancel'){if(ntEditId!=='new')viewNote(ntEditId);else closeNote()}
 else if(b.id==='neDel')arm(b,'Delete note',deleteNote);
});
$('avatar').addEventListener('click',function(){go('profile')});
$('wlBody').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.wm){
  var q=wlMonth.split('-'),dt=new Date(+q[0],+q[1]-1+ +b.dataset.wm,1),nk=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');
  if(nk>dkey(new Date()).slice(0,7))return;
  wlMonth=nk;renderWeatherLog();return;
 }
 if(b.dataset.wcd){
  var k=b.dataset.wcd,o=['','sunny','cloudy','rainy'],nx=o[(o.indexOf(S.weather[k]||'')+1)%4];
  if(nx)S.weather[k]=nx;else delete S.weather[k];
  wxPop=k;save();renderWeatherLog();
  $('wlLive').textContent=new Date(k+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long'})+': '+(nx?capw(nx):'not logged');
  var nb=document.querySelector('[data-wcd="'+k+'"]');if(nb)nb.focus();
 }
});
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('button');if(b&&b.id)lastClick={id:b.id,t:Date.now()}},true);
$('gate').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.k){pinKey(b.dataset.k);return}
 if(b.id==='gNext')setupNext();
 else if(b.id==='gRest')$('gFile').click();
 else if(b.id==='gBack'){if(gMode==='confirm'){gFirst='';renderPin('create')}else if(gReset)renderLock();else renderSetup()}
 else if(b.id==='gForgot')renderForgot();
 else if(b.id==='gCancel')renderLock();
 else if(b.id==='gWipe')arm(b,'Erase everything and start over',wipe);
});
$('gate').addEventListener('change',function(e){if(e.target.id==='gFile'){gateRestore(e.target.files[0]);e.target.value=''}});
document.querySelector('main').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='stOpen'){stMode='auth';renderSettings();var sa=$('stAuth');if(sa)sa.focus()}
 else if(b.id==='stACancel'||b.id==='stDone'){stMode='view';renderSettings()}
 else if(b.id==='stAGo')stAuthGo();
 else if(b.id==='legacyDel')arm(b,b.dataset.l,deleteLegacy);
 else if(b.id==='pfEdit'){pfMode='auth';renderProfile();var a=$('pfAuth');if(a)a.focus()}
 else if(b.id==='pfACancel'||b.id==='pfCancel'){pfMode='view';renderProfile()}
 else if(b.id==='pfAGo')pfAuthGo();
 else if(b.id==='pfSave')pfSave();
 else if(b.id==='pfPin')pfChangePin();
 else if(b.id==='pfLock')lockNow();
 else if(b.id==='pfWipe')arm(b,'Erase all data',wipe);
});
document.querySelector('main').addEventListener('input',function(e){var d=e.target.dataset;if(d.pin){e.target.value=e.target.value.replace(/\D/g,'').slice(0,4);if(e.target.value.length===4){if(e.target.id==='pfAuth')pfAuthGo();else if(e.target.id==='stAuth')stAuthGo();else if(e.target.id==='rcAuth')rcAuthGo()}}else if(d.ph)e.target.value=e.target.value.replace(/\D/g,'').slice(0,10)});
$('gate').addEventListener('input',function(e){if(e.target.id==='gPhone')e.target.value=e.target.value.replace(/\D/g,'').slice(0,10)});
document.querySelector('main').addEventListener('change',function(e){
 var t=e.target;
 if(t.name==='pfa'){S.prefs.accent=t.value;applyPrefs();save()}
 else if(t.name==='pfm'){S.prefs.mode=t.value;applyPrefs();save()}
 else if(t.name==='pfl'){S.prefs.lock=t.value;save();pmsg('Lock setting saved')}
});
document.addEventListener('keydown',function(e){
 if($('gate').classList.contains('hide')||(gMode!=='create'&&gMode!=='confirm'&&gMode!=='lock'&&gMode!=='verify'))return;
 if(/^[0-9]$/.test(e.key))pinKey(e.key);else if(e.key==='Backspace')pinKey('b');
});
document.addEventListener('visibilitychange',function(){
 if(document.hidden){hiddenAt=Date.now();return}
 if(!S.profile||!hiddenAt||!$('gate').classList.contains('hide'))return;
 var m=(S.prefs&&S.prefs.lock)||'5',el=Date.now()-hiddenAt;
 if(m==='now'||(m==='5'&&el>300000))lockNow();
});
$('impBox').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='impGo')impApply();else if(b.id==='impCancel'){IMP=[];$('impBox').innerHTML=''}
});
$('setupBtn').addEventListener('click',function(){go('manage')});
$('newScheme').addEventListener('click',function(){startEdit(null)});
$('sList').addEventListener('click',function(e){var b=e.target.closest('[data-edit],[data-new]');if(!b)return;if(b.dataset.new)startEdit(null);else startEdit(b.dataset.edit)});
$('mEdit').addEventListener('input',onEd);
$('mEdit').addEventListener('change',onEd);
$('mEdit').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.dataset.rm!==undefined){var i=+b.dataset.rm,p=draft.points[i];if(p.id)draft.removed.push(p.id);draft.points.splice(i,1);renderEditor();return}
 if(b.id==='addPt'){draft.points.push({id:null,name:'Point '+(draft.points.length+1)});renderEditor();var cs=$('mEdit').querySelectorAll('[data-pi]');cs[cs.length-1].scrollIntoView({block:'start'});return}
 if(b.id==='eSave')saveDraft();
 else if(b.id==='eCancel'){draft=null;show('mEdit',false);show('mHome',true);renderManage()}
 else if(b.id==='eDel')arm(b,'Delete scheme and all its points',deleteScheme);
});
$('scheme').addEventListener('change',function(e){S.cur=e.target.value;S.pt=null;open=null;err='';save();refresh()});
$('point').addEventListener('change',function(e){S.pt=e.target.value;open=null;err='';save();refresh()});
$('month').addEventListener('change',function(e){if(e.target.value){S.month=e.target.value;open=null;err='';save();refresh()}});
$('autoBtn').addEventListener('click',openAuto);
$('xlsxBtn').addEventListener('click',exportXlsx);
['vHome','vReview','vProfile','vSettings','vWeather','vNotes','vBene','vTpl','vReport'].forEach(function(id){$(id).addEventListener('click',function(e){var g=e.target.closest('[data-go]');if(g)go(g.dataset.go)})});
$('rvScheme').addEventListener('change',function(e){S.rv.s=e.target.value;save();renderHome()});
$('rvMonth').addEventListener('change',function(e){if(e.target.value){S.rv.m=e.target.value;save();renderHome()}});
$('rvBody').addEventListener('change',function(e){if(e.target.name==='rvm'){rvMet=e.target.value;renderHome()}});
$('rvBody').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='rvOpen')openReport(S.rv.s,S.rv.m);
 else if(b.dataset.hd)openReport(S.rv.s,b.dataset.hd);
 else if(b.dataset.hu){S.ut.s=S.rv.s;S.ut.m=b.dataset.hu;save();go('util')}
 else if(b.dataset.hr){S.rv.m=b.dataset.hr;save();renderHome();window.scrollTo(0,0)}
 else if(b.id==='rvPrune')arm(b,b.dataset.l,pruneOld);
});
$('bkBox').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 if(b.id==='bkExport')bkExport();
 else if(b.id==='bkPick')$('bkFile').click();
 else if(b.id==='bkApply')bkApply();
});
$('bkBox').addEventListener('change',function(e){if(e.target.id==='bkFile'){bkRead(e.target.files[0]);e.target.value=''}});
$('autoCancel').addEventListener('click',function(){show('autoBox',false)});
$('autoGo').addEventListener('click',doAuto);
$('chips').addEventListener('change',function(e){
 
 autoInfo();
});
document.querySelectorAll('input[name=rng]').forEach(function(x){x.addEventListener('change',function(){renderSkip();autoInfo()})});
document.querySelectorAll('input[name=skm]').forEach(function(x){x.addEventListener('change',autoInfo)});
$('skipGrid').addEventListener('change',function(e){
 var d=+e.target.value;if(!d)return;
 if(e.target.checked)skipSel[d]=1;else delete skipSel[d];
 renderSkip();autoInfo();
});
$('wkBtns').addEventListener('click',function(e){
 var b=e.target.closest('button');if(!b)return;
 var ds=targets(allMode()).filter(function(d){return wdOf(d)===+b.dataset.wk}),all=ds.length&&ds.every(function(d){return skipSel[d]});
 ds.forEach(function(d){if(all)delete skipSel[d];else skipSel[d]=1});
 renderSkip();autoInfo();
});
$('undoBtn').addEventListener('click',function(){
 if(!lastAuto)return;
 R.dpo.setMonth(lastAuto.pt,lastAuto.mo,lastAuto.snap);lastAuto=null;show('undoBtn',false);show('shufBtn',false);save();renderList();renderSheet();say('Autofill undone.');
});
$('list').addEventListener('click',function(e){
 var rs=e.target.closest('[data-restore]'),rd=e.target.closest('[data-removeday]');
 var so=e.target.closest('[data-setoff]');
 if(so){var o2=rec(+so.dataset.setoff,true);o2.t=blank().t;if(!o2.r)o2.r='Off day';o2.a=false;o2.sg=false;err='';save();renderList();renderSheet();say('Day set as off. Edit the reason if needed.');return}
 if(rs){rec(+rs.dataset.restore,true).x=false;save();renderList();renderSheet();say('Date restored.');return}
 if(rd){var dn=+rd.dataset.removeday,rr=rec(dn,true);if(dayMins(rr))rr.t=blank().t;rr.x=true;rr.a=false;open=null;err='';save();renderList();renderSheet();say('Date '+dn+' removed from the sheet. Restore it from “Removed dates” below the list.');return}
 if(e.target.id==='rmOff'){
  var c=0,n=days();
  for(var k=1;k<=n;k++){var q=rec(k);if(q&&!q.x&&q.r&&!dayMins(q)){q.x=true;c++}}
  open=null;err='';save();renderList();renderSheet();say(c+' off day'+(c>1?'s':'')+' removed from the sheet. Restore any from “Removed dates”.');return;
 }
 var o=e.target.closest('[data-open]');
 if(o){var i=+o.dataset.open;open=open===i?null:i;err='';renderList();return}
 var nb=e.target.closest('[data-now]');
 if(nb&&open){
  var f=nb.dataset.now.split('.'),dt=new Date();
  if(setTime(+f[0],+f[1],String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0')))save();
  renderList();renderSheet();
 }
});
$('list').addEventListener('change',function(e){
 var f=e.target.dataset.f;
 if(!f||f==='r'||f==='m'||!open)return;
 var p=f.split('.');
 if(setTime(+p[0],+p[1],e.target.value))save();
 renderList();renderSheet();
});
$('list').addEventListener('input',function(e){
 var f=e.target.dataset.f;
 if((f!=='r'&&f!=='m')||!open)return;
 var r=rec(open,true);
 if(f==='r')r.r=e.target.value;else r.m=e.target.value;r.sg=false;
 save();
 var s=summ(open),row=$('d'+open);
 row.className='day '+s.c;row.querySelector('.ds').textContent=s.t;
 stats();renderSheet();
});
$('printBtn').addEventListener('click',function(){
 document.body.classList.remove('pu');
 if(!cur()){say('Add a scheme and a point first.');return}
 renderSheet();
 try{window.print()}catch(e){say('Printing is blocked here. Open this page in your browser and try again.')}
});
$('copyBtn').addEventListener('click',function(){
 if(!cur()){say('Add a scheme and a point first.');return}
 var n=days(),rows=[['Date','From','To','From','To','From','To','Reason if not operated','Remarks','Total (h:mm)','Water (m³)']],p=S.month.split('-');
 for(var i=1;i<=n;i++){
  var r=rec(i)||blank(),m=dayMins(r);if(r.x)continue;
  rows.push([String(i).padStart(2,'0')+'-'+p[1]+'-'+p[0]].concat(r.t[0],r.t[1],r.t[2],[r.r,r.m,m?Math.floor(m/60)+':'+String(m%60).padStart(2,'0'):'',m?vol(m):'']));
 }
 var txt=rows.map(function(r){return r.join('\t')}).join('\n');
 function fallback(){
  var ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();
  var ok=false;try{ok=document.execCommand('copy')}catch(e){}
  document.body.removeChild(ta);say(ok?'Copied. Paste into Excel or Google Sheets.':'Copy is blocked here. Open this page in your browser and try again.');
 }
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(function(){say('Copied. Paste into Excel or Google Sheets.')},fallback)}else fallback();
});
$('today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
applyPrefs();renderAvatar();go('home');
if(S.profile)renderLock();else renderSetup();
};

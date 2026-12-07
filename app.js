'use strict';
const $=id=>document.getElementById(id), F=new Intl.NumberFormat('fa-IR'), n=x=>F.format(x), C=window.MCPI_CONFIG||{};
const labels={todo:'در انتظار',doing:'در حال انجام',done:'انجام شده',missed:'وقت نشد'}, priorities={p1:'P1 · فوری',p2:'P2 · بالا',p3:'P3 · معمولی',p4:'P4 · پایین'}, phases={planned:'برنامه‌ریزی',active:'فعال',closed:'بسته‌شده'};
const opLabels={INSERT:'ثبت',UPDATE:'تغییر',DELETE:'حذف'};
const dateFa=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',dateStyle:'medium'});
const timeFa=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',dateStyle:'medium',timeStyle:'short'});
const d=(v,time=false)=>v?(time?timeFa:dateFa).format(new Date(v.length===10?v+'T12:00:00Z':v)):'—';
const safeGet=(store,k)=>{try{return store.getItem(k);}catch{return null;}};
const safeSet=(store,k,v)=>{try{v===null?store.removeItem(k):store.setItem(k,v);}catch{/* restricted storage */}};
let db=null, session=null, profile=null, data={}, view='home', gen=0, loaded=false, gate='login', sort='priority', board=false;
let resetIntent=new URLSearchParams(location.hash.slice(1)).get('type');
let filters=newFilters();
const navs=[['home','◈','نمای کلی'],['okr','◎','اهداف و OKR'],['backlog','≡','بک‌لاگ'],['sprints','▥','اسپرینت‌ها'],['docs','▤','داکیومنت‌ها'],['meetings','◷','دیلی استندآپ'],['reports','▦','گزارش‌ها'],['requests','↗','درخواست‌ها'],['admin','⚙','مدیریت پنل'],['settings','◐','تنظیم نمایش']];
function newFilters(){return {year:'',quarter:'',owner:'',status:'',sprint:'',q:''};}
function E(tag,opts={},...kids){const x=document.createElement(tag);for(const [k,v] of Object.entries(opts)){if(v===null||v===undefined||v===false)continue; if(k==='class')x.className=v;else if(k.startsWith('on')&&typeof v==='function')x.addEventListener(k.slice(2),v);else if(k==='value')x.value=v;else x.setAttribute(k,v===true?'':String(v));}for(const item of kids.flat(Infinity)){if(item!==null&&item!==undefined&&item!==false)x.append(item instanceof Node?item:String(item));}return x;}
const txt=(text,cl='muted tiny')=>E('p',{class:cl},text);
const box=(...kids)=>E('div',{class:'card'},kids);
const action=(t,fn,cls='')=>E('button',{class:`btn ${cls}`,type:'button',onclick:fn},t);
const group=(...kids)=>E('div',{class:'actions'},kids);
const fields=(...kids)=>E('div',{class:'fields'},kids);
const section=(name,child,...actions)=>E('section',{class:'section'},E('div',{class:'section-title'},E('h2',{},name),group(actions)),child);
const empty=t=>E('div',{class:'card empty'},t);
const list=items=>E('div',{class:'list'},items);
const pill=(t,cls='')=>E('span',{class:'pill '+cls},t);
const meter=x=>{const v=Math.max(0,Math.min(100,Number(x)||0));return E('div',{class:'meter',role:'progressbar','aria-label':'پیشرفت','aria-valuemin':0,'aria-valuemax':100,'aria-valuenow':v},E('i',{style:`width:${v}%`}));};
const who=u=>data.people?.find(p=>p.username===u)?.label||u||'—';
const period=id=>data.periods?.find(p=>p.id===id);
const pName=id=>{const p=period(id);return p?`فصل ${n(p.quarter)} · ${n(p.year)}`:'—';};
const admin=()=>!!profile?.is_admin;
const own=w=>profile?.username===w.owner;
const owner=w=>w.team?'کل تیم':w.owner?who(w.owner):'بی‌مسئول';
const pr=(a,b)=>String(a.priority).localeCompare(String(b.priority))||a.title.localeCompare(b.title,'fa');
const vals=(obj)=>Object.entries(obj).map(([k,v])=>[k,v]);
function field(t,child,wide=false){return E('label',{class:'field'+(wide?' wide':'')},t,child);}
function inp(name,value='',opt={}){return E('input',{name,value,...opt});}
function area(name,value='',opt={}){const x=E('textarea',{name,...opt});x.value=value;return x;}
function sel(name,options,value,required=false){const x=E('select',{name,required},options.map(([v,t])=>E('option',{value:v},t)));x.value=value??options[0]?.[0]??'';return x;}
function checks(name,text,on=false){return E('label',{class:'choice'},inp(name,'yes',{type:'checkbox',checked:on}),text);}
function recipients(name,selected=[],legend='انتخاب افراد'){return E('fieldset',{class:'field wide'},E('legend',{},legend),E('div',{class:'choices'},data.people.map(p=>E('label',{class:'choice'},inp(name,p.username,{type:'checkbox',checked:selected.includes(p.username)}),p.label))));}
function note(id,text='',isError=false){const x=$(id);x.textContent=text;x.hidden=!text;x.classList.toggle('error',isError);}
function banner(k,t,sub,...buttons){return E('div',{class:'banner'},E('div',{},txt(k,'kicker'),E('h1',{},t),txt(sub)),group(buttons));}
function cleanURL(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function err(e){let s=e?.message||'خطا در انجام عملیات';if(e?.code==='23505')s='این مورد قبلاً ثبت شده است.';if(e?.code==='23514')s='مقادیر فرم با قواعد سیستم سازگار نیستند. تاریخ‌ها، دوره، گیرندگان و درصد پیشرفت را بررسی کنید.';if(e?.code==='23503')s='دورهٔ هدف و اسپرینت باید با دورهٔ کار یکی باشد.';if(/failed to fetch|load failed/i.test(s))s='ارتباط برقرار نشد؛ شبکه و تنظیمات سامانه را بررسی کنید.';return s;}
async function Q(req){const r=await req;if(r.error)throw r.error;return r.data;}
async function table(name,cols='*'){const all=[];for(let a=0;;a+=500){const rows=await Q(db.from(name).select(cols).order('id').range(a,a+499));all.push(...rows);if(rows.length<500)return all;}}
async function refresh(){const id=gen;const names=['periods','objectives','sprints','work','documents','meetings','requests'];const peopleQ=Q(db.from('people').select('username,label,is_admin').order('username'));const tasks=names.map(k=>table(k));const rs=await Promise.all([peopleQ,...tasks]);if(id!==gen||!profile)return false;data={people:rs[0]};names.forEach((k,i)=>data[k]=rs[i+1]);data.periods.sort((a,b)=>b.year-a.year||b.quarter-a.quarter);data.meetings.sort((a,b)=>a.starts_at.localeCompare(b.starts_at));data.requests.sort((a,b)=>b.created_at.localeCompare(a.created_at));loaded=true;return true;}
function appURL(){return new URL('./',location.href).href;}
function clearPanel(){gen++;profile=null;data={};view='home';filters=newFilters();loaded=false;$('view').replaceChildren();$('nav').replaceChildren();$('panel').hidden=true;$('gate').hidden=false;if($('dialog').open)$('dialog').close();$('dialog-body').replaceChildren();$('print-report')?.remove();note('panel-notice');}
function changeGate(mode){gate=mode;const change=mode==='change',recovery=mode==='recover';$('gate-title').textContent=change?'انتخاب رمز جدید':recovery?'بازیابی رمز عبور':'ورود به میز کار';$('gate-hint').textContent=change?'برای حساب سازمانی خود یک رمز یکتای حداقل ۱۲ کاراکتری انتخاب کنید.':recovery?'فقط حساب‌های از قبل دعوت‌شده در دامنهٔ emofid.com قابل بازیابی‌اند.':'با نام کاربری یا ایمیل سازمانی وارد شوید.';const form=$('auth-form');form.elements.password.value='';form.elements.confirm.value='';$('user-label').hidden=change;form.elements.user.required=!change;$('pass-label').hidden=recovery;form.elements.password.required=!recovery;form.elements.password.autocomplete=change?'new-password':'current-password';$('confirm-label').hidden=!change;form.elements.confirm.required=change;$('auth-submit').textContent=change?'ثبت رمز و ورود':recovery?'ارسال لینک بازیابی':'ورود به پنل';$('recover').hidden=change;$('recover').textContent=recovery?'بازگشت به ورود':'رمزم را فراموش کرده‌ام';$('logout').hidden=!(session||profile);}
const intentKey=uid=>'mcpi.change:'+uid;
async function syncSession(s){
 if(!s){session=null;clearPanel();changeGate('login');return;}
 session=s;const id=++gen;$('logout').hidden=false;
 const marker=intentKey(s.user.id);
 if(['recovery','invite'].includes(resetIntent))safeSet(sessionStorage,marker,'1');
 resetIntent=null;
 if(safeGet(sessionStorage,marker)==='1'){clearPanel();changeGate('change');return;}
 try{
  const me=await Q(db.rpc('actor'));if(id!==gen)return;
  if(!me){const email=s.user.email?.toLowerCase();const allowed=['m.haeri','a.sadatmansouri','m.balakhanian','h.abdollahinezhad'].some(u=>email===u+'@emofid.com');if(!allowed){await db.auth.signOut({scope:'local'});session=null;clearPanel();changeGate('login');note('auth-notice','این حساب مجوز ورود به پنل را ندارد.',true);}else {safeSet(sessionStorage,marker,'1');clearPanel();changeGate('change');}return;}
  const next=await Q(db.from('people').select('username,label,is_admin').eq('username',me).single());if(id!==gen)return;profile=next;
  $('gate').hidden=true;$('panel').hidden=false;$('who').textContent=profile.label;$('avatar').textContent=profile.label.slice(0,1);$('role').textContent=admin()?'مدیر سامانه · مالک محصول':'حساب عضو تیم';
  $('view').replaceChildren(empty('در حال دریافت اطلاعات…'));renderNav();if(await refresh())render();
 }catch(e){if(id===gen){if(profile)note('panel-notice',err(e),true);else note('auth-notice',err(e),true);}}
}
async function start(){
 applyPrefs();
 $('theme').onclick=()=>{const p=prefs();p.theme=p.theme==='dark'?'light':'dark';savePrefs(p);};
 $('recover').onclick=()=>{changeGate(gate==='recover'?'login':'recover');note('auth-notice');};
 $('dialog-close').onclick=()=>$('dialog').close();
 $('dialog').addEventListener('close',()=>{$('dialog-body').replaceChildren();note('dialog-notice');});
 $('dialog').addEventListener('cancel',ev=>{if($('dialog').querySelector('form[aria-busy=true]'))ev.preventDefault();});
 $('logout').onclick=async()=>{try{if(session)safeSet(sessionStorage,intentKey(session.user.id),null);await Q(db.auth.signOut({scope:'local'}));session=null;clearPanel();changeGate('login');note('auth-notice','از حساب خارج شدید.');}catch(e){note(profile?'panel-notice':'auth-notice',err(e),true);}};
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(C.supabaseUrl||'')||!C.publishableKey||!window.supabase){$('auth-submit').disabled=true;$('recover').hidden=true;note('auth-notice','نسخهٔ راه‌اندازی: برای ورود، نشانی Supabase و کلید عمومی پروژه را در config.js وارد کنید.');return;}
 const params=new URLSearchParams(location.hash.slice(1));const linkError=params.has('error')||new URLSearchParams(location.search).has('error');
 db=supabase.createClient(C.supabaseUrl,C.publishableKey,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 db.auth.onAuthStateChange((event,s)=>{
  if(event==='TOKEN_REFRESHED'){session=s;return;}
  if(event==='USER_UPDATED')return;
  if(event==='PASSWORD_RECOVERY')resetIntent='recovery';
  if(event==='SIGNED_IN'&&loaded&&session?.user.id===s?.user.id&&!resetIntent)return;
  setTimeout(()=>{if(event==='INITIAL_SESSION'&&linkError&&!s){history.replaceState({},'',appURL());note('auth-notice','لینک دعوت یا بازیابی معتبر نیست یا منقضی شده است. لینک جدید درخواست کنید.',true);}if(event==='INITIAL_SESSION'&&!s&&!session)return;syncSession(s);},0);
 });
 $('auth-form').onsubmit=async ev=>{
  ev.preventDefault();const form=ev.currentTarget,snap=gate,fd=new FormData(form),btn=$('auth-submit');let u=String(fd.get('user')||'').trim().toLowerCase();const pw=String(fd.get('password')||'');
  btn.disabled=true;note('auth-notice');try{
   if(snap==='change'){
    if(!session)throw Error('ابتدا از لینک معتبر دعوت یا بازیابی وارد شوید.');if(pw.length<12||pw!==fd.get('confirm'))throw Error('رمز باید دست‌کم ۱۲ کاراکتر باشد و تکرار آن با رمز یکی باشد.');
    await Q(db.auth.updateUser({password:pw}));safeSet(sessionStorage,intentKey(session.user.id),null);await syncSession(session);
   }else{
    if(!u.includes('@'))u+='@emofid.com';if(!/^[a-z][a-z0-9.]*@emofid\.com$/.test(u))throw Error('نام کاربری یا ایمیل سازمانی با دامنهٔ @emofid.com وارد کنید.');
    if(snap==='recover'){const r=await db.auth.resetPasswordForEmail(u,{redirectTo:appURL()});if(r.error?.status===429)throw Error('تعداد درخواست‌ها زیاد است؛ بعداً دوباره امتحان کنید.');note('auth-notice','اگر این حساب دعوت شده باشد، لینک بازیابی به ایمیل سازمانی آن ارسال می‌شود.');}
    else{const {error}=await db.auth.signInWithPassword({email:u,password:pw});if(error)throw Error('ورود انجام نشد. نام کاربری، رمز یا وضعیت دعوت را بررسی کنید.');form.elements.password.value='';}
   }
  }catch(e){note('auth-notice',err(e),true);}finally{btn.disabled=false;}
 };
}
function renderNav(){$('nav').replaceChildren(...navs.filter(([key])=>key!=='admin'||admin()).map(([key,icon,label])=>E('button',{class:'nav-button','aria-current':view===key?'page':null,type:'button',onclick:()=>{view=key;note('panel-notice');render();}},E('span',{'aria-hidden':'true'},icon),label)));}
function render(){if(!profile||!loaded)return;renderNav();const fn={home:homeView,okr:okrView,backlog:backlogView,sprints:sprintsView,docs:docsView,meetings:meetingsView,reports:reportsView,requests:requestsView,admin:adminView,settings:settingsView}[view];$('view').replaceChildren(...fn().filter(Boolean));}
function filterBox(){
 const search=inp('q',filters.q,{type:'search',placeholder:'عنوان، هدف، یادداشت…'});
 const choices=[['year','سال',[...new Set(data.periods.map(x=>x.year))].map(y=>[String(y),n(y)])],['quarter','فصل',[1,2,3,4].map(q=>[String(q),n(q)])],['status','وضعیت',vals(labels)],['sprint','اسپرینت',[['backlog','بدون اسپرینت'],...data.sprints.map(s=>[s.id,s.title])]]];
 if(admin())choices.splice(2,0,['owner','مسئول',[['unassigned','★ بی‌مسئول'],['team','کل تیم'],...data.people.map(p=>[p.username,p.label])]]);
 return E('form',{class:'filters card',onsubmit:ev=>{ev.preventDefault();filters.q=search.value.trim();render();}},choices.map(([k,t,opts])=>{const x=sel(k,[['','همه'],...opts],filters[k]);x.onchange=()=>{filters.q=search.value.trim();filters[k]=x.value;render();};return field(t,x);}),field('جست‌وجو',search),group(E('button',{class:'btn',type:'submit'},'جست‌وجو'),action('پاک‌کردن',()=>{filters=newFilters();render();})));
}
function matchingPeriod(id){const p=period(id);return !!p&&(!filters.year||String(p.year)===filters.year)&&(!filters.quarter||String(p.quarter)===filters.quarter);}
function matchOwner(w){const x=filters.owner;return !x||(x==='unassigned'?!w.owner&&!w.team:x==='team'?w.team:w.owner===x);}
const normalize=x=>String(x??'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').replace(/\s+/g,' ').trim();
function queryRows(){const s=normalize(filters.q);return data.work.filter(w=>matchingPeriod(w.period_id)&&(!admin()||matchOwner(w))&&(!filters.status||w.status===filters.status)&&(!filters.sprint||(filters.sprint==='backlog'?!w.sprint_id:w.sprint_id===filters.sprint))&&(!s||normalize([w.title,w.notes,w.description,owner(w),data.objectives.find(o=>o.id===w.objective_id)?.title].join(' ')).includes(s))).sort(sort==='due'?(a,b)=>(a.due_on||'9999').localeCompare(b.due_on||'9999')||pr(a,b):pr);}
function stats(rows){const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,0]));let total=0;for(const w of rows){counts[w.status]++;total+=w.progress;}return {counts,total:rows.length,avg:rows.length?Math.round(total/rows.length):null};}
const pct=v=>v===null?'—':n(v)+'٪';
function indicators(rows){const s=stats(rows);return E('div',{class:'stats'},[['کار قابل مشاهده',n(s.total)],['در حال انجام',n(s.counts.doing)],['انجام شده',n(s.counts.done)],['وقت نشد',n(s.counts.missed)],['میانگین پیشرفت',pct(s.avg)]].map(([label,value])=>E('div',{class:'card stat'},txt(label),E('strong',{},value))));}
function graph(title,rows){const s=stats(rows);return box(E('div',{class:'section-title'},E('h2',{},title),pill('پیشرفت: '+pct(s.avg))),E('div',{class:'status-graph'},Object.entries(labels).map(([k,t])=>E('div',{class:'graph-row'},t,meter(s.total?100*s.counts[k]/s.total:0),n(s.counts[k])))));}
function workRow(w){return E('article',{class:'card row'},E('div',{class:'row-info'},E('h3',{},w.title),txt(`${w.kind==='kr'?'نتیجهٔ کلیدی':'تسک'} · ${pName(w.period_id)} · ${owner(w)}`)),E('div',{class:'row-state'},pill(labels[w.status],w.status),pill(priorities[w.priority],w.priority),admin()&&!w.owner&&!w.team?pill('★ تعیین مسئول','warning'):null),E('div',{class:'row-progress'},txt('پیشرفت: '+pct(w.progress)),meter(w.progress)),txt(d(w.due_on),'row-due muted tiny'),E('div',{class:'row-action'},action('جزئیات',()=>workDialog(w.id))));}
function workList(rows,t='کاری برای نمایش نیست.'){return rows.length?list(rows.map(workRow)):empty(t);}
function homeView(){const rows=queryRows();const active=data.sprints.filter(s=>s.phase==='active'&&matchingPeriod(s.period_id));const selected=rows.filter(w=>!w.sprint_id);const un=rows.filter(w=>!w.owner&&!w.team);return [banner(admin()?'مرکز مدیریت · MCPI':'میز کار شخصی · MCPI',admin()?'نمای کلی تیم':`میز کار ${profile.label}`,admin()?'اسپرینت‌ها، کارهای بی‌مسئول و نتیجهٔ هر فصل را دنبال کنید.':'کارهای خودتان، موارد منتشرشده برای تیم و بازخوردها را دنبال کنید.',action('به‌روزرسانی',reload)),filterBox(),indicators(rows),E('div',{class:'pair section'},graph('ترکیب وضعیت کارها',rows),box(E('h2',{},'نمای عملیاتی'),txt(`اسپرینت فعال در دوره: ${n(active.length)} · بک‌لاگ مطابق فیلتر: ${n(selected.length)}`),action('مشاهدهٔ اسپرینت‌ها',()=>go('sprints')))),admin()&&un.length?section('★ کارهای منتظر تعیین مسئول',workList(un.slice(0,6)),action('مدیریت',()=>go('admin'))):null,section('کارهای در اولویت',workList(rows.slice(0,8)),action('همهٔ کارها',()=>go('backlog')))];}
function go(key){view=key;render();}
async function reload(){note('panel-notice','در حال به‌روزرسانی…');try{if(await refresh()){note('panel-notice','اطلاعات به‌روزرسانی شد.');render();}}catch(e){note('panel-notice',err(e),true);}}
function dialog(title,...body){$('dialog-title').textContent=title;note('dialog-notice');$('dialog-body').replaceChildren(...body.flat().filter(Boolean));if(!$('dialog').open)$('dialog').showModal();}
function saveForm(kids,fn,caption='ثبت',after=null){const btn=E('button',{type:'submit',class:'btn primary'},caption);return E('form',{onsubmit:async ev=>{
 ev.preventDefault();const form=ev.currentTarget;if(form.getAttribute('aria-busy')==='true')return;const g=gen;
 btn.disabled=true;$('dialog-close').disabled=true;form.setAttribute('aria-busy','true');note('dialog-notice');try{await fn(new FormData(form));if(g!==gen)return;if(await refresh()){render();if(after)await after();else $('dialog').close();}}catch(e){if(g===gen)note('dialog-notice',err(e),true);}finally{btn.disabled=false;$('dialog-close').disabled=false;form.removeAttribute('aria-busy');}
 }},kids,group(btn));}
const val=(f,k)=>String(f.get(k)||'').trim();
const cap=(m=240)=>({maxlength:m,required:true});
const str=(f,k)=>val(f,k)||null;
function writeRow(table,id,body){return id?Q(db.from(table).update(body).eq('id',id).select('id').single()):Q(db.from(table).insert(body).select('id').single());}
document.addEventListener('DOMContentLoaded',start);

import {createStaffAuth} from './auth.mjs';
import {createAPI,APIError,safeText as h} from './api.mjs';

const root=document.querySelector('#app');
const state={config:null,auth:null,api:null,me:null,staff:[],queue:{items:[],total:0,offset:0,hasMore:false},status:'open',detail:null,contact:null,note:'',pendingNote:null,busy:false,message:'',epoch:0,selection:0,operation:0};
const labels={open:'פתוחה',snoozed:'בהמתנה',resolved:'טופלה',normal:'רגילה',high:'גבוהה',manager:'מנהל',agent:'נציג'};
const date=value=>new Intl.DateTimeFormat('he-IL',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Jerusalem'}).format(new Date(value));
const messageFor=e=>e?.status===409?'הפנייה עודכנה בידי נציג אחר. נטען את הגרסה העדכנית; השינוי שלך לא נשלח שוב.':e?.status===403?'אין לחשבון הרשאה פעילה במערכת. יש לפנות למנהל.':e?.status===401?'ההתחברות הסתיימה. יש להיכנס מחדש.':e?.status===0?'לא התקבלה תשובה מהשרת. ניתן לנסות שוב.':'הפעולה לא הושלמה. יש לנסות שוב או לפנות למנהל.';
const brand=()=>'<div class="brand"><img src="/assets/favicon.svg" alt=""><div><strong>ריצ׳ר</strong><span>מרכז השירות</span></div></div>';

function clearPrivateState(){state.epoch++;state.selection++;state.me=null;state.staff=[];state.queue={items:[],total:0,offset:0,hasMore:false};state.detail=null;state.contact=null;state.note='';state.pendingNote=null;}
function notice(){return state.message?`<div class="notice" role="status">${h(state.message)}</div>`:'';}
function renderLogin(){
  root.innerHTML=`<section class="login-layout"><aside class="login-aside">${brand()}<div><span class="eyebrow">סביבת ניסיון נפרדת</span><h1>השירות מתחיל<br>בחיבור הנכון.</h1><p>מרכז עבודה משותף לנציגים ולמנהל.<br>הגישה אישית; ההרשאות נבדקות בשרת.</p></div><p class="aside-foot">WhatsApp ו־Gmail עדיין אינם מחוברים.</p></aside><div class="login-main"><section class="login-card"><span class="badge">כניסה לצוות ריצ׳ר</span><h2>טוב לראות אותך כאן</h2><p class="muted">כניסה באמצעות החשבון האישי שהוגדר לצוות.</p>${notice()}${state.config?.enabled?'':`<div class="setup-notice"><strong>ההתחברות עדיין בהקמה</strong><p>מסד הניסיון הוקם, אך חיבור השרת וחשבונות הצוות טרם הושלמו. אין להזין פרטי Supabase או סיסמת מסד נתונים בטופס הזה.</p></div>`}<form id="login-form"><label for="email">כתובת המייל</label><input id="email" name="email" type="email" autocomplete="username" dir="ltr" required ${!state.config?.enabled||state.busy?'disabled':''}><label for="password">סיסמה אישית</label><input id="password" name="password" type="password" autocomplete="current-password" required ${!state.config?.enabled||state.busy?'disabled':''}><button class="primary" type="submit" ${!state.config?.enabled||state.busy?'disabled':''}>${state.busy?'מתחבר…':'כניסה למערכת'}</button></form><p class="fine-print">למשתמשים שהוגדרו מראש בלבד. אין הרשמה ציבורית או בחירת תפקיד. רענון הדף מחייב כניסה מחדש בסביבת הניסוי.</p></section></div></section>`;
  document.querySelector('#login-form').addEventListener('submit',login);
}
async function login(event){
  event.preventDefault();if(state.busy||!state.config?.enabled)return;
  const email=event.currentTarget.elements.email.value,password=event.currentTarget.elements.password.value;
  event.currentTarget.elements.password.value='';
  const epoch=state.epoch,operation=++state.operation;state.busy=true;state.message='';renderLogin();
  try{
    await state.auth.signIn(email,password);
    const me=await state.api('/api/me');if(epoch!==state.epoch)return;
    state.me=me;await refreshQueue();
  }catch(e){
    if(operation!==state.operation)return;const denied=e instanceof APIError;
    await state.auth.signOut();if(operation!==state.operation)return;clearPrivateState();
    state.message=denied?messageFor(e):'לא ניתן להתחבר עם הפרטים האלה. בדוק את הפרטים או פנה למנהל.';
  }finally{if(operation===state.operation)state.busy=false;render();}
}
function render(){if(!state.me){renderLogin();return;}renderInbox();}
function renderInbox(){
  const d=state.detail,c=state.contact;
  root.innerHTML=`<div class="workspace"><aside class="sidebar">${brand()}<nav aria-label="ניווט"><div class="nav-active">תיבת פניות</div><div class="future-feature">תבניות, מאקרואים ואוטומציות<span>יחוברו לשרת בשלב הבא</span></div></nav><div class="sidebar-bottom"><div class="user-box"><strong>${h(state.me.displayName)}</strong><span>${h(labels[state.me.role])} · הרשאה שנקבעה בשרת</span></div><button id="logout" class="secondary">יציאה מהחשבון</button></div></aside><header class="workspace-header"><div><span class="eyebrow">מרכז השירות</span><h1>תיבת הפניות</h1></div><span class="badge">סביבת ניסיון · ללא שליחה חיה</span></header><section class="queue" aria-label="רשימת פניות"><div class="queue-controls"><label for="status-filter">מצב הפנייה</label><select id="status-filter" ${state.busy?'disabled':''}>${Object.entries(labels).filter(([v])=>['open','snoozed','resolved'].includes(v)).map(([v,l])=>`<option value="${v}" ${state.status===v?'selected':''}>${h(l)}</option>`).join('')}</select><button id="refresh" class="secondary" ${state.busy?'disabled':''}>רענון</button></div><p class="queue-count">${state.queue.total} פניות בסינון הנבחר</p><div class="ticket-list">${state.queue.items.length?state.queue.items.map(item=>`<button class="ticket ${d?.id===item.id?'selected':''}" data-ticket="${h(item.id)}"><div class="ticket-top"><strong>${h(item.contactName)}</strong><span class="channel">${item.channel==='gmail'?'מייל':'WhatsApp'}</span></div><p>${h(item.subject)}</p><small>${h(date(item.updatedAt))} · ${h(labels[item.priority])}</small></button>`).join(''):'<div class="empty-queue">אין פניות בסינון הזה.<p>ערוצי התקשורת עדיין לא מחוברים.</p></div>'}</div><div class="pager"><button id="previous" class="secondary" ${state.queue.offset===0||state.busy?'disabled':''}>הקודם</button><span>${state.queue.total?state.queue.offset+1:0}–${state.queue.offset+state.queue.items.length}</span><button id="next" class="secondary" ${!state.queue.hasMore||state.busy?'disabled':''}>הבא</button></div></section><section class="thread" aria-label="תוכן הפנייה">${notice()}${d?`<div class="thread-heading"><span class="eyebrow">פרטי הפנייה</span><h2>${h(d.subject)}</h2><span class="muted">${h(labels[d.status])} · גרסה ${d.version}</span></div><div id="messages" class="messages">${d.messagesPage.offset>0?`<button id="older-messages" class="secondary" ${state.busy?'disabled':''}>טעינת הודעות קודמות (${d.messagesPage.offset})</button>`:''}${d.messages.length?d.messages.map(m=>`<article class="message ${m.kind==='note'?'internal-note':''}"><div class="message-label">${m.kind==='note'?'הערה פנימית לצוות':m.kind==='incoming'?'הודעת לקוח':'הודעה מהצוות'} · ${h(date(m.createdAt))}</div><p>${h(m.body)}</p></article>`).join(''):'<div class="empty-state">אין עדיין הודעות בפנייה.</div>'}</div><form id="note-form" class="note-form"><label for="note">הערה פנימית — לא נשלחת ללקוח</label><textarea id="note" name="note" maxlength="8000" rows="3" ${state.busy?'disabled':''}>${h(state.note)}</textarea><button class="primary" type="submit" ${state.busy?'disabled':''}>שמירת הערה פנימית</button></form>`:'<div class="empty-state"><span class="empty-icon">ר</span><h2>כל פנייה, במקום אחד</h2><p>בחר פנייה מהרשימה כדי לקרוא את ההתכתבות ולעדכן את הטיפול.</p></div>'}</section><aside class="contact" aria-label="כרטיס לקוח">${d&&c?`<span class="eyebrow">כרטיס לקוח</span><h2>${h(c.displayName)}</h2><div class="contact-field"><span>טלפון</span><bdi dir="ltr">${h(c.phone||'לא תועד')}</bdi></div><div class="contact-field"><span>מייל</span><bdi dir="ltr">${h(c.email||'לא תועד')}</bdi></div><div class="contact-field"><label for="assignee">נציג מטפל</label><select id="assignee" ${state.busy?'disabled':''}><option value="">ללא שיוך</option>${state.staff.map(s=>`<option value="${h(s.id)}" ${d.assigneeId===s.id?'selected':''}>${h(s.displayName)}</option>`).join('')}</select></div><div class="contact-field"><label for="detail-status">מצב</label><select id="detail-status" ${state.busy?'disabled':''}>${['open','snoozed','resolved'].map(v=>`<option value="${v}" ${d.status===v?'selected':''}>${h(labels[v])}</option>`).join('')}</select></div><div class="contact-field"><label for="priority">עדיפות</label><select id="priority" ${state.busy?'disabled':''}>${['normal','high'].map(v=>`<option value="${v}" ${d.priority===v?'selected':''}>${h(labels[v])}</option>`).join('')}</select></div><p class="fine-print">שינוי נשמר עם בדיקת גרסה ותיעוד פעולה. כרטיס זה אינו כולל העשרת Fireberry.</p>`:'<div class="muted">כרטיס הלקוח יופיע לאחר בחירת פנייה.</div>'}</aside></div>`;
  document.querySelector('#logout').onclick=logout;
  document.querySelector('#refresh').onclick=()=>run(refreshQueue);
  document.querySelector('#status-filter').onchange=e=>{state.status=e.target.value;state.queue.offset=0;state.detail=null;state.contact=null;state.note='';state.pendingNote=null;state.selection++;run(refreshQueue);};
  document.querySelector('#previous').onclick=()=>{state.queue.offset=Math.max(0,state.queue.offset-50);run(refreshQueue);};
  document.querySelector('#next').onclick=()=>{state.queue.offset+=50;run(refreshQueue);};
  document.querySelectorAll('[data-ticket]').forEach(button=>{button.disabled=state.busy;button.onclick=()=>run(()=>{state.note='';state.pendingNote=null;return loadDetail(button.dataset.ticket);});});
  if(d){
    document.querySelector('#note').oninput=e=>{state.note=e.target.value;};
    document.querySelector('#note-form').onsubmit=e=>{e.preventDefault();run(saveNote);};
    document.querySelector('#assignee').onchange=e=>run(()=>changeDetail({assigneeId:e.target.value||null}));
    document.querySelector('#detail-status').onchange=e=>run(()=>changeDetail({status:e.target.value}));
    document.querySelector('#priority').onchange=e=>run(()=>changeDetail({priority:e.target.value}));
    document.querySelector('#older-messages')?.addEventListener('click',()=>run(loadOlder));
    document.querySelector('#messages').scrollTop=document.querySelector('#messages').scrollHeight;
  }
}
async function refreshQueue(){
  const epoch=state.epoch;
  const [queue,staff]=await Promise.all([state.api(`/api/conversations?status=${state.status}&limit=50&offset=${state.queue.offset}`),state.api('/api/staff')]);
  if(epoch!==state.epoch)return;
  state.queue=queue;state.staff=staff.items;
}
async function loadDetail(id){
  if(!state.me)return;
  const selection=++state.selection,epoch=state.epoch;
  const detail=await state.api(`/api/conversations/${id}`);
  const contact=await state.api(`/api/contacts/${detail.contactId}`);
  if(epoch!==state.epoch||selection!==state.selection)return;
  state.detail=detail;state.contact=contact;
}
async function changeDetail(patch){
  const d=state.detail,epoch=state.epoch;if(!d)return;
  try{await state.api(`/api/conversations/${d.id}`,{method:'PATCH',body:{version:d.version,...patch}});if(epoch!==state.epoch)return;state.message='השינוי נשמר.';}
  catch(e){if(epoch!==state.epoch)return;if(e.status!==409)throw e;state.message=messageFor(e);}
  await loadDetail(d.id);await refreshQueue();
}
async function saveNote(){
  const d=state.detail,body=state.note.trim(),epoch=state.epoch;if(!d||!body)return;
  if(!state.pendingNote||state.pendingNote.conversation!==d.id||state.pendingNote.body!==body)state.pendingNote={conversation:d.id,body,idempotencyKey:crypto.randomUUID()};
  await state.api(`/api/conversations/${d.id}/notes`,{method:'POST',body:{body,idempotencyKey:state.pendingNote.idempotencyKey}});
  if(epoch!==state.epoch)return;
  state.note='';state.pendingNote=null;state.message='ההערה נשמרה לצוות בלבד. לא נשלחה הודעה ללקוח.';
  await loadDetail(d.id);await refreshQueue();
}
async function loadOlder(){
  const d=state.detail;if(!d||d.messagesPage.offset===0)return;
  const selection=state.selection,epoch=state.epoch,limit=Math.min(100,d.messagesPage.offset),offset=d.messagesPage.offset-limit;
  const page=await state.api(`/api/conversations/${d.id}/messages?limit=${limit}&offset=${offset}`);
  if(epoch!==state.epoch||selection!==state.selection)return;
  state.detail={...d,messages:[...page.items,...d.messages],messagesPage:{...d.messagesPage,offset,hasOlder:offset>0}};
}
async function run(action){
  if(state.busy||!state.me)return;const operation=++state.operation;state.busy=true;state.message='';render();
  try{await action();}catch(e){if(operation!==state.operation)return;if(e.status===401||e.status===403){await state.auth.signOut();if(operation!==state.operation)return;clearPrivateState();}state.message=messageFor(e);}
  finally{if(operation===state.operation)state.busy=false;render();}
}
async function logout(){
  const operation=++state.operation;state.busy=true;const auth=state.auth;clearPrivateState();state.message='יצאת מהחשבון.';renderLogin();
  const revoked=await auth.signOut();
  if(operation!==state.operation)return;state.busy=false;
  if(!revoked)state.message='יצאת מהממשק. לא ניתן לאמת את ביטול אסימון הרענון אצל ספק ההתחברות; במקרה הצורך פנה למנהל.';
  render();
}
async function boot(){
  try{
    const response=await fetch('/client-config',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10_000)});
    if(!response.ok)throw new Error('CONFIG_UNAVAILABLE');state.config=await response.json();
    if(state.config.enabled){state.auth=createStaffAuth(state.config.auth);state.api=createAPI({getToken:()=>state.auth.accessToken()});state.auth.onSignedOut(()=>{clearPrivateState();renderLogin();});}
  }catch{state.config={enabled:false};state.message='לא ניתן לאמת את מוכנות סביבת הניסוי כרגע.';}
  renderLogin();
}
window.addEventListener('pagehide',()=>{if(state.me){void state.auth?.signOut();clearPrivateState();state.message='יש להיכנס מחדש לאחר חזרה לדף.';renderLogin();}});
void boot();

import { STORAGE_KEY, USERS, CHANNELS, STATUSES, TAGS, uid, escapeHtml as e, createState, validState, filterTickets, statusCounts, userName, renderTemplate, addMessage, executeActions, runMacro, ruleMatches, ingestDemoTicket, recordAudit, contactPhone } from './domain.js';

const paths = {
 inbox: '<path d="M4 4h16v16H4zM4 13h4l2 3h4l2-3h4"/>', chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.7A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8 11h8m-8 4h5"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>', search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12 4 4L19 6"/>', checks: '<path d="m2 12 4 4 9-10m-4 10 9-10"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', template: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>', bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>', workflow: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-5h14v5"/>', team: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-17a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/>', plug: '<path d="M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0zm7 10v4"/>', bot: '<rect x="4" y="7" width="16" height="14" rx="4"/><path d="M12 7V3m-1 0h2M8 12v2m8-2v2m-7 3h6M1 12v4m22-4v4"/>', shield: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6z"/><path d="m8 12 3 3 5-6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>', paperclip: '<path d="m8 12 6-6a4 4 0 0 1 6 6L10 22a6 6 0 0 1-8-8L12 4m-7 13 10-10"/>', file: '<path d="M14 2H5v20h14V7zm0 0v6h5M8 13h8M8 17h5"/>', lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>', x: '<path d="m6 6 12 12M6 18 18 6"/>', edit: '<path d="m16 3 5 5-12 12-6 1 1-6zm-1 1 5 5"/>', trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>', tag: '<path d="M2 3h9l11 11-9 9L2 12z"/><circle cx="7" cy="8" r="1"/>', play: '<path d="m8 4 12 8-12 8z"/>', log: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>', reset: '<path d="M3 10a9 9 0 1 1 1 8M3 3v7h7"/>', chevron: '<path d="m9 5 7 7-7 7"/>', star: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8 9h.01M16 9h.01m-8 5a4 4 0 0 0 8 0"/>', bell: '<path d="M5 16h14l-2-4V8a5 5 0 0 0-10 0v4zm5 4h4"/>', settings: '<path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.5 5.5l2 2m9 9 2 2m0-13-2 2m-9 9-2 2"/><circle cx="12" cy="12" r="5"/>', arrowlessSend: '<path d="m21 3-6 18-4-8-8-4zM11 13l5-5"/>', note: '<path d="M4 3h16v12l-6 6H4zm10 18v-6h6M8 8h8m-8 4h5"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>', cloud: '<path d="M6 19a5 5 0 0 1-.5-10 7 7 0 0 1 13-1A5.5 5.5 0 0 1 19 19z"/>', back: '<path d="m15 5-7 7 7 7"/>'
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.chat}</svg>`;
const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');
let storageProblem = false;
let state = createState();
try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) { const s = JSON.parse(raw); if (validState(s)) state = s; else storageProblem = true; } } catch { storageProblem = true; }
const ui = { view: 'inbox', queue: 'open', channel: 'all', search: '', selected: state.tickets[0]?.id, userId: 'manager', mode: 'outgoing', drafts: {}, attachments: {}, mobileThread: false };
const actor = () => USERS.find(u => u.id === ui.userId) || USERS[0];
const manager = () => actor().role === 'manager';
const current = () => state.tickets.find(t => t.id === ui.selected);
const draftKey = () => `${ui.selected}-${ui.mode}`;
function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { storageProblem = true; } }
const time = at => { const d = new Date(at); return Number.isNaN(d.valueOf()) ? '' : new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }).format(d); };
const initials = name => name.split(' ').slice(0, 2).map(x => x[0]).join('');
const avatarColor = t => ['','blue','peach','green'][Number.parseInt(t.id.replace(/\D/g, '').slice(-1) || '0', 10) % 4];
const channelIcon = channel => `<span class="channel-icon ${e(channel)}" title="${e(CHANNELS[channel])}">${icon(channel === 'gmail' ? 'mail' : 'chat')}</span>`;
const avatar = (t, big = false) => `<span class="avatar ${avatarColor(t)} ${big ? 'big' : ''}" aria-hidden="true">${e(initials(t.name))}</span>`;
function toast(text, undo = null) {
  clearTimeout(toast.timer);
  document.querySelector('#toast-root').innerHTML = `<div class="toast">${icon('check')}<span>${e(text)}</span>${undo ? '<button data-action="undo">ביטול הפעולה</button>' : ''}</div>`;
  toast.undo = undo;
  toast.timer = setTimeout(() => { document.querySelector('#toast-root').replaceChildren(); toast.undo = null; }, undo ? 8500 : 5000);
}
function preserveFocus(fn) {
  const el = document.activeElement, id = el?.id, start = el?.selectionStart, end = el?.selectionEnd;
  fn();
  if (id) { const replacement = document.getElementById(id); if (replacement) { replacement.focus({ preventScroll: true }); if (typeof start === 'number' && replacement.setSelectionRange && !['number', 'email'].includes(replacement.type)) { try { replacement.setSelectionRange(start, end); } catch {} } } }
}
function showModal(title, body, footer = '', extraClass = '') {
  modalRoot.innerHTML = `<dialog id="main-dialog" class="${e(extraClass)}" aria-labelledby="dialog-title"><div class="dialog-head"><h2 id="dialog-title">${e(title)}</h2><button class="icon-btn" data-action="close-modal" aria-label="סגירת חלון">${icon('x')}</button></div><div class="dialog-body">${body}</div>${footer ? `<div class="dialog-footer">${footer}</div>` : ''}</dialog>`;
  const dialog = document.querySelector('#main-dialog');
  dialog.addEventListener('click', ev => { if (ev.target === dialog) { const r = dialog.getBoundingClientRect(); if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) closeModal(); } });
  dialog.addEventListener('cancel', () => { setTimeout(() => modalRoot.replaceChildren(), 0); });
  dialog.showModal();
}
function closeModal() { document.querySelector('#main-dialog')?.close(); modalRoot.replaceChildren(); }
function needManager() { if (manager()) return true; toast('עריכת ההגדרות זמינה במצב תצוגת מנהל בלבד'); return false; }
const navItem = (view, title, ico, count = null) => `<button class="nav-link ${ui.view === view && (view !== 'inbox' || !['snoozed','resolved'].includes(ui.queue)) ? 'active' : ''}" data-action="nav" data-view="${view}" title="${e(title)}">${icon(ico)}<span>${e(title)}</span>${count !== null ? `<span class="mini-count">${count}</span>` : ''}</button>`;
function sidebar() {
  const counts = statusCounts(state, ui.userId);
  return `<aside class="sidebar"><div class="brand"><img src="./favicon.svg" alt=""><div><strong>ריצ׳ר</strong><span>מרכז השירות</span></div></div><div><div class="nav-label">סביבת העבודה</div><nav class="nav-links" aria-label="ניווט ראשי">${navItem('inbox','תיבת הפניות','inbox',counts.open)}<button class="nav-link ${ui.view === 'inbox' && ui.queue === 'snoozed' ? 'active' : ''}" data-action="queue" data-queue="snoozed" title="פניות מושהות">${icon('clock')}<span>מושהות</span></button><button class="nav-link ${ui.view === 'inbox' && ui.queue === 'resolved' ? 'active' : ''}" data-action="queue" data-queue="resolved" title="פניות שטופלו">${icon('check')}<span>טופלו</span></button>${navItem('templates','תגובות מוכנות','template')}${navItem('macros','מאקרו','bolt')}</nav></div>${manager() ? `<div><div class="nav-label">ניהול המערכת</div><nav class="nav-links" aria-label="הגדרות מנהל">${navItem('automations','אוטומציות','workflow')}${navItem('team','הצוות והרשאות','team')}${navItem('connections','חיבורי ערוצים','plug')}${navItem('log','יומן פעולות','log')}</nav></div>` : ''}<div class="sidebar-bottom"><button class="future-bot" data-action="bot-info">${icon('bot')}<span>מוכנים לשלב הבא<small>תשתית לבוט · בהמשך</small></span></button><div class="profile-switch"><label for="demo-user">תצוגת משתמש לדוגמה</label><select id="demo-user" aria-label="בחירת תפקיד לתצוגת הדגמה">${USERS.map(u => `<option value="${u.id}" ${u.id === ui.userId ? 'selected' : ''}>${e(u.name)}</option>`).join('')}</select><small>החלפת תפקידים להדגמה בלבד.<br>זו אינה מערכת התחברות.</small></div></div></aside>`;
}
const viewTitles = { inbox: 'תיבת הפניות', templates: 'תגובות מוכנות', macros: 'מאקרו', automations: 'אוטומציות', team: 'הצוות והרשאות', connections: 'חיבורי ערוצים', log: 'יומן פעולות' };
function header() {
  return `<header class="app-header"><div><h1>${e(viewTitles[ui.view] || 'מרכז השירות')}</h1><p class="header-subtitle">קשרי לקוחות · סביבת העבודה של ריצ׳ר</p></div><div class="header-tools"><span class="header-date">2 נציגים · מנהל · 2 ערוצים מתוכננים</span><button class="btn small" data-action="new-ticket">${icon('plus')}פניית ניסיון</button><span class="demo-pill">${icon('shield')}אב־טיפוס · נתוני דוגמה</span><span class="header-avatar" title="${e(actor().name)}">${actor().initials}</span></div></header>`;
}
function queue() {
  const counts = statusCounts(state, ui.userId);
  const visible = filterTickets(state, { ...ui, userId: ui.userId });
  const title = { open: 'כל הפניות הפתוחות', mine: 'הפניות שלי', unassigned: 'ממתינות לשיוך', snoozed: 'פניות מושהות', resolved: 'פניות שטופלו' }[ui.queue];
  return `<section class="queue" aria-label="רשימת הפניות"><div class="queue-top"><div class="section-eyebrow">כל השיחות. מקום אחד.</div><div class="queue-heading"><h2>${title}</h2><button class="icon-btn" data-action="new-ticket" aria-label="יצירת פניית ניסיון">${icon('plus')}</button></div><div class="search-box">${icon('search')}<input id="ticket-search" type="search" aria-label="חיפוש בפניות" placeholder="חיפוש שם, נושא או תוכן..." value="${e(ui.search)}"></div></div><div class="queue-tabs" role="group" aria-label="סינון תור פניות">${[['open','הכול'],['mine','שלי'],['unassigned','ללא שיוך']].map(([q,l]) => `<button class="queue-tab ${ui.queue === q ? 'active' : ''}" data-action="queue" data-queue="${q}" aria-pressed="${ui.queue === q}">${l}<span class="count">${counts[q]}</span></button>`).join('')}</div><div class="channel-filters" role="group" aria-label="סינון ערוץ">${[['all','כל הערוצים'],['whatsapp','וואטסאפ'],['gmail','מייל']].map(([c,l]) => `<button class="channel-filter ${ui.channel === c ? 'active' : ''}" data-action="channel" data-channel="${c}" aria-pressed="${ui.channel === c}">${c === 'all' ? '' : icon(c === 'gmail' ? 'mail' : 'chat')}${l}</button>`).join('')}</div><div class="ticket-list">${visible.length ? visible.map(t => `<button class="ticket-item ${ui.selected === t.id ? 'selected' : ''}" data-action="select-ticket" data-id="${e(t.id)}" aria-pressed="${ui.selected === t.id}"><div class="ticket-line">${avatar(t)}<div class="ticket-name-wrap"><div class="ticket-name">${e(t.name)}${t.unread ? '<span class="unread-dot" aria-label="טרם נקראה"></span>' : ''}</div><div class="ticket-subject">${e(t.subject)}</div></div><span class="ticket-time">${time(t.updatedAt)}</span></div><p class="ticket-preview">${e(t.messages.at(-1)?.text || 'פנייה חדשה')}</p><div class="ticket-footer">${channelIcon(t.channel)}<span>#${e(t.id)}</span>${t.priority === 'high' ? '<span class="priority-dot">עדיפות גבוהה</span>' : ''}<span class="ticket-agent">${e(userName(t.assignee))}</span></div></button>`).join('') : '<div class="no-queue">לא נמצאו פניות בסינון הזה.<br>אפשר לבחור ערוץ אחר או לנקות את החיפוש.</div>'}</div><div class="queue-bottom">${icon('lock')}אין חיבור למייל או לוואטסאפ. כל הפניות לדוגמה.</div></section>`;
}
function messageHtml(m, t) {
  return `<article class="message ${e(m.kind)}"><span class="message-author">${e(m.author || t.name)}</span><div class="bubble">${m.kind === 'note' ? `<span class="message-note-label">${icon('lock')}הערה פנימית · אינה נשלחת ללקוח</span>` : ''}${e(m.text)}${(m.attachments || []).map(a => `<div class="attachment">${icon('file')}<div>${e(a.name)}<small>שם קובץ לדוגמה בלבד · תוכן לא הועלה</small></div></div>`).join('')}</div><span class="message-meta">${time(m.at)}${m.kind === 'outgoing' ? `${icon('checks')}נשמר בדמו בלבד` : ''}</span></article>`;
}
function thread() {
  const t = current();
  if (!t) return `<main class="thread"><div class="empty-state">${icon('chat')}<h3>בוחרים פנייה ומתחילים</h3><p>כל שיחות המייל והוואטסאפ במקום אחד.</p></div></main>`;
  const attachments = ui.attachments[draftKey()] || [];
  return `<main class="thread" aria-label="תוכן הפנייה"><div class="thread-header"><button class="icon-btn mobile-back" data-action="mobile-back" aria-label="חזרה לרשימת הפניות">${icon('chevron')}</button>${avatar(t)}<div class="thread-heading"><h2>${e(t.name)}${channelIcon(t.channel)}</h2><p>${e(t.subject)} · #${e(t.id)}</p></div><div class="thread-actions"><button class="icon-btn mobile-profile" data-action="show-contact" aria-label="כרטיס לקוח לדוגמה">${icon('user')}</button><button class="icon-btn ${t.priority === 'high' ? 'active' : ''}" data-action="priority" title="${t.priority === 'high' ? 'ביטול עדיפות גבוהה' : 'הגדרת עדיפות גבוהה'}" aria-label="שינוי עדיפות">${icon('star')}</button><button class="btn small" data-action="toggle-status">${icon(t.status === 'resolved' ? 'chat' : 'check')}${t.status === 'resolved' ? 'פתיחה מחדש' : 'סיום טיפול'}</button></div></div><div class="thread-toolbar"><div class="tag-list">${t.tags.map(tag => `<span class="tag">${e(tag)}</span>`).join('')}${t.priority === 'high' ? '<span class="tag gold">עדיפות גבוהה</span>' : ''}<button class="icon-btn" data-action="add-tag" aria-label="הוספת תגית">${icon('tag')}</button></div><span class="thread-privacy">${e(STATUSES[t.status])} · הדגמה פרטית</span></div><div class="messages" id="messages"><div class="date-divider">שיחת דוגמה · לא פנייה אמיתית</div><div class="conversation-intro">${icon(t.channel === 'gmail' ? 'mail' : 'chat')}הפנייה התקבלה ב${t.channel === 'gmail' ? 'מייל' : 'וואטסאפ'} · הדמיה בלבד</div>${t.messages.map(m => messageHtml(m, t)).join('')}</div><div class="composer-wrap"><div class="composer ${ui.mode === 'note' ? 'note-mode' : ''}"><div class="composer-tabs"><div class="composer-mode"><button class="${ui.mode === 'outgoing' ? 'active' : ''}" data-action="mode" data-mode="outgoing" aria-pressed="${ui.mode === 'outgoing'}">הגב</button><button class="${ui.mode === 'note' ? 'active note' : ''}" data-action="mode" data-mode="note" aria-pressed="${ui.mode === 'note'}">הערה פנימית</button></div><span class="keyboard-hint">Ctrl + Enter</span></div><label for="reply-input" class="sr-only">${ui.mode === 'note' ? 'תוכן הערה פנימית' : 'תוכן תשובת הדגמה'}</label><textarea id="reply-input" placeholder="${ui.mode === 'note' ? 'הערה שרק הצוות יראה...' : 'כותבים תשובה אישית, או בוחרים תגובה מוכנה...'}" maxlength="10000">${e(ui.drafts[draftKey()] || '')}</textarea><div class="file-chips">${attachments.map((a,i) => `<span class="file-chip">${icon('file')}${e(a.name)}<button data-action="remove-file" data-index="${i}" aria-label="הסרת ${e(a.name)}">${icon('x')}</button></span>`).join('')}</div><div class="composer-footer"><div class="composer-tools"><button class="btn" data-action="pick-template" title="תגובה מוכנה">${icon('template')}<span>תגובה מוכנה</span></button><button class="btn" data-action="pick-macro" title="הפעלת מאקרו">${icon('bolt')}<span>מאקרו</span></button><button class="icon-btn" data-action="attach" aria-label="צירוף שם קובץ לדוגמה">${icon('paperclip')}</button><input id="attach-file" type="file" class="hidden" multiple></div><button class="btn primary" data-action="send-demo">${ui.mode === 'note' ? icon('lock') : ''}${ui.mode === 'note' ? 'שמירת הערה' : 'שליחה בדמו'}</button></div></div><p class="composer-caption">${ui.mode === 'note' ? 'נשמרת בדפדפן הזה בלבד. אין להכניס מידע אישי אמיתי.' : 'סביבת ניסיון בלבד · ההודעה אינה נשלחת ללקוח או למערכת חיצונית.'}</p></div></main>`;
}
function contactPanel(t, modal = false) {
  if (!t) return `<aside class="customer-panel"></aside>`;
  const msgCount = t.messages.filter(m => m.kind !== 'note').length;
  const phone = contactPhone(t);
  return `<aside class="customer-panel">
    <div class="panel-label">כרטיס לקוח לדוגמה${icon('user')}</div>
    <div class="customer-hero">${avatar(t, true)}<h3>${e(t.name)}</h3><p>פרטים דמיוניים לצורכי תכנון</p></div>
    <div class="customer-fields">
      <div><div class="field-label">נציג/ה מטפל/ת</div>
        <label class="sr-only" for="${modal ? 'modal-' : ''}assignee">שיוך הפנייה</label>
        <select id="${modal ? 'modal-' : ''}assignee" data-change="assignee"><option value="">ללא שיוך</option>${USERS.map(u => `<option value="${u.id}" ${u.id === t.assignee ? 'selected' : ''}>${e(u.name)}</option>`).join('')}</select>
      </div>
      <div><div class="field-label">מספר טלפון לדוגמה</div><div class="field-value${phone ? ' phone-value' : ''}" dir="${phone ? 'ltr' : 'rtl'}">${e(phone || 'לא נמסר בדמו')}</div></div>
      <div><div class="field-label">כתובת מייל לדוגמה</div><div class="field-value email-value">${e(t.email)}</div></div>
      <div><div class="field-label">ערוץ הפנייה</div><div class="field-value">${e(CHANNELS[t.channel])} · לא מחובר</div></div>
    </div>
    <div class="customer-block"><h3>${icon('file')}מידע על הרכישה</h3>
      <div class="course-card"><strong>${e(t.course)}</strong><p>שדה לדוגמה בלבד.<br>לא נשלף מידע מפיירברי ולא אומתה רכישה.</p></div>
      ${t.id === '1044' ? `<div class="context-warning">${icon('info')}בתרחיש הזה כבר צורפה הוכחת גישה בשרשור. אין לבקש אותה שוב לפני שבודקים.</div>` : ''}
    </div>
    <div class="customer-block"><h3>${icon('clock')}תקציר הפנייה</h3>
      <div class="history-row"><span>מצב</span><span>${e(STATUSES[t.status])}</span></div>
      <div class="history-row"><span>הודעות בדמו</span><span>${msgCount}</span></div>
      <div class="history-row"><span>הערות פנימיות</span><span>${t.messages.filter(m => m.kind === 'note').length}</span></div>
    </div>
    <p class="mock-note">תפקידים, שיוכים ופעולות מוצגים כהדמיה. הרשאות ואימות משתמשים בשרת עדיין לא פותחו.</p>
  </aside>`;
}
function pageHeading(title, description, action = '') {
  return `<div class="page-heading"><div><div class="section-eyebrow">מרכז השירות · סביבת ניהול</div><h2>${title}</h2><p>${description}</p></div>${action ? `<div class="page-heading-actions">${action}</div>` : ''}</div>`;
}
function templatesView() {
  return `<section class="workspace">${pageHeading('מילים טובות, בהישג יד','תגובות מוכנות לשאלות שחוזרות. בוחרים, מתאימים אישית ושולחים.', manager() ? `<button class="btn primary" data-action="edit-template">${icon('plus')}תגובה חדשה</button>` : '')}<div class="cards-grid">${state.templates.map(t => `<article class="card"><div class="card-top"><span class="card-icon">${icon('template')}</span><div class="card-title"><h3>${e(t.name)}</h3><p>${e(t.category)}</p></div><span class="shortcode">/${e(t.shortcut)}</span></div><div class="card-text-preview">${e(t.text)}</div><div class="card-foot"><span class="badge">תגובה פנימית לצוות</span><div>${manager() ? `<button class="icon-btn" data-action="edit-template" data-id="${e(t.id)}" aria-label="עריכת ${e(t.name)}">${icon('edit')}</button><button class="icon-btn" data-action="delete-template" data-id="${e(t.id)}" aria-label="מחיקת ${e(t.name)}">${icon('trash')}</button>` : ''}<button class="btn small" data-action="preview-template" data-id="${e(t.id)}">תצוגה מקדימה</button></div></div></article>`).join('')}</div><div class="notice">${icon('info')}<span>תגובות מוכנות אינן תבניות WhatsApp מאושרות. לפני חיבור הערוץ נוסיף ניהול תבניות והגבלות שליחה בהתאם לדרישות WhatsApp. נוסחי הדוגמה טעונים אישור שלך לפני שימוש אמיתי.</span></div></section>`;
}
const actionText = a => ({ tag: `הוספת תגית: ${a.value}`, assign: `שיוך: ${userName(a.value)}`, status: `שינוי מצב: ${STATUSES[a.value]}`, priority: a.value === 'high' ? 'העלאת עדיפות' : 'עדיפות רגילה' }[a.type] || 'פעולה');
function macrosView() {
  return `<section class="workspace">${pageHeading('פחות לחיצות. יותר זמן ללקוחות.','מאקרו הוא רצף פעולות שהנציג מפעיל ידנית, בלחיצה אחת.', manager() ? `<button class="btn primary" data-action="edit-macro">${icon('plus')}מאקרו חדש</button>` : '')}<div class="cards-grid">${state.macros.map(m => `<article class="card"><div class="card-top"><span class="card-icon">${icon('bolt')}</span><div class="card-title"><h3>${e(m.name)}</h3><p>${e(m.description)}</p></div>${manager() ? `<button class="icon-btn" data-action="edit-macro" data-id="${e(m.id)}" aria-label="עריכת ${e(m.name)}">${icon('edit')}</button>` : ''}</div><div class="steps">${m.actions.map(a => `<div class="step">${icon(a.type === 'assign' ? 'user' : a.type === 'tag' ? 'tag' : a.type === 'priority' ? 'star' : 'check')}<span>${e(actionText(a))}</span></div>`).join('')}</div><div class="card-foot"><span class="badge">הפעלה ידנית בלבד</span><button class="btn small" data-action="preview-macro" data-id="${e(m.id)}">${icon('eye')}בדיקת פעולות</button></div></article>`).join('')}</div><div class="notice">${icon('shield')}מאקרו בדמו משנה רק את נתוני הדוגמה. הוא לא מבצע זיכוי, לא משנה את פיירברי ולא שולח הודעות חיצוניות.</div></section>`;
}
function automationsView() {
  return `<section class="workspace">${pageHeading('השגרה עובדת בשבילכם','כללים ברורים: כשמתקבלת פנייה, בודקים תנאי ומבצעים פעולה.', `<button class="btn" data-action="new-ticket">${icon('play')}פניית ניסיון</button><button class="btn primary" data-action="edit-rule">${icon('plus')}כלל חדש</button>`)}<div class="cards-grid">${state.rules.map(r => `<article class="card"><div class="card-top"><span class="card-icon">${icon('workflow')}</span><div class="card-title"><h3>${e(r.name)}</h3><p>אירוע: פניית ניסיון חדשה</p></div><label class="switch"><input type="checkbox" data-change="rule-toggle" data-id="${e(r.id)}" aria-label="הפעלת ${e(r.name)} בדמו" ${r.enabled ? 'checked' : ''}><span class="switch-track"></span></label></div><div class="card-body">אם הפנייה ב${r.channel === 'all' ? 'כל ערוץ' : e(CHANNELS[r.channel])} מכילה <strong>״${e(r.keyword)}״</strong></div><div class="steps" style="margin-top:15px">${r.actions.map(a => `<div class="step">${icon('check')}<span>${e(actionText(a))}</span></div>`).join('')}</div><div class="card-foot"><span class="badge ${r.enabled ? 'purple' : ''}">${r.enabled ? 'פעיל בדמו בלבד' : 'כבוי'}</span><div><button class="icon-btn" data-action="edit-rule" data-id="${e(r.id)}" aria-label="עריכת ${e(r.name)}">${icon('edit')}</button><button class="btn small" data-action="test-rule" data-id="${e(r.id)}">בדיקת התאמה</button></div></div></article>`).join('')}</div><div class="notice">${icon('info')}האוטומציות פועלות רק על פניות ניסיון חדשות שתיצור כאן. אין עיבוד של פניות אמיתיות, אין AI ואין הפעלה רטרואקטיבית על השיחות הקיימות.</div></section>`;
}
function teamView() {
  const counts = statusCounts(state, ui.userId);
  return `<section class="workspace">${pageHeading('צוות קטן. תמונה משותפת.','שני נציגים ומנהל, עם אחריות ברורה על כל פנייה.')}<div class="team-summary"><div class="summary-chip"><strong>3</strong><span>משתמשי הדגמה</span></div><div class="summary-chip"><strong>${counts.open}</strong><span>פניות פתוחות בדמו</span></div><div class="summary-chip"><strong>${counts.unassigned}</strong><span>ממתינות לשיוך</span></div></div><div class="table-wrap"><table><thead><tr><th>משתמש</th><th>תפקיד מתוכנן</th><th>פניות פתוחות</th><th>גישה מתוכננת</th></tr></thead><tbody>${USERS.map(u => `<tr><td><div class="person-cell"><span class="avatar">${u.initials}</span><div><strong>${e(u.name)}</strong><small>חשבון דוגמה · אין התחברות אמיתית</small></div></div></td><td>${u.role === 'manager' ? 'מנהל מערכת' : 'נציג/ת שירות'}</td><td>${state.tickets.filter(t => t.status === 'open' && t.assignee === u.id).length}</td><td>${u.role === 'manager' ? 'ניהול משתמשים, ערוצים ואוטומציות' : 'טיפול בפניות, תגובות מוכנות ומאקרו'}</td></tr>`).join('')}</tbody></table></div><div class="notice amber">${icon('lock')}בחירת התפקיד בצד היא כלי לתכנון המסכים, לא אמצעי אבטחה. לפני שימוש אמיתי נפתח כניסה אישית ואכיפת הרשאות בשרת לכל פעולה ולכל גישה למידע.</div></section>`;
}
function connectionCard(type, title, description, lines, infoKey) {
  return `<article class="card"><div class="card-top"><span class="card-icon ${type === 'mail' ? 'blue' : type === 'chat' ? 'green' : ''}">${icon(type)}</span><div class="card-title"><h3>${title}</h3><p>${description}</p></div><span class="badge amber">לא מחובר</span></div><div class="steps">${lines.map(l => `<div class="step">${icon('check')}<span>${l}</span></div>`).join('')}</div><div class="card-foot"><span class="help-text">תשתית מתוכננת · אין חיבור פעיל</span><button class="btn small" data-action="connection-info" data-type="${infoKey}">פרטי החיבור</button></div></article>`;
}
function connectionsView() {
  return `<section class="workspace">${pageHeading('שני ערוצים. מערכת אחת.','החיבורים החיים יתווספו רק אחרי אישור מסכי העבודה והגדרת סודות בצד השרת.')}<div class="cards-grid">${connectionCard('mail','Gmail','תיבת מייל אחת לשירות הלקוחות',['הרשאה מאובטחת של בעל התיבה','שימור שרשורים וקבצים מצורפים','קבלה, שליחה ומעקב אחר תקלות'],'gmail')}${connectionCard('chat','WhatsApp Business','מספר עסקי אחד',['חיבור רשמי וקליטת הודעות','קבצים, הודעות קוליות וסטטוס מסירה','תבניות מאושרות ומעבר לנציג'],'whatsapp')}${connectionCard('file','Fireberry','מקור המידע על הלקוח והרכישה',['שלב ראשון: קריאה בלבד','זיהוי רכישה לפי פרטי הלקוח','אין שינוי רשומות או פעולה כספית'],'fireberry')}${connectionCard('bot','בוט וחיבורים חיצוניים','אפשרות עתידית, לא חלק מהדמו הפעיל',['מתאמים נפרדים ל־Glassix ול־Chatwoot','כפתור עצירה והעברה לנציג','מניעת תגובות כפולות ותיעוד פעולות'],'bot')}</div><div class="notice">${icon('shield')}לא נשמרים כאן טוקנים או סיסמאות. חיבור Gmail או מספר WhatsApp לא ינתק אוטומטית את המערכות הקיימות; כל מעבר יתוכנן וייבדק בנפרד.</div></section>`;
}
function logView() {
  return `<section class="workspace">${pageHeading('רואים מה קרה, ומתי','יומן פעולות הדגמה שנשמר בדפדפן הזה בלבד.', `<button class="btn danger" data-action="reset-demo">${icon('reset')}איפוס הדמו</button>`)}${state.audit.length ? `<div class="log-list">${state.audit.map(a => `<article class="log-item"><span class="card-icon">${icon('log')}</span><div><h3>${e(a.action)}</h3><p>${e(a.detail)}<br>${e(a.actor === 'system' ? 'אוטומציה לדוגמה' : userName(a.actor))}</p></div><time class="log-time">${time(a.at)}</time></article>`).join('')}</div>` : `<div class="card empty-state">${icon('log')}<h3>הפעולות הראשונות יופיעו כאן</h3><p>אפשר לשלוח תשובה בדמו, לשייך פנייה או להפעיל מאקרו.</p><button class="btn" data-action="nav" data-view="inbox">לתיבת הפניות</button></div>`}<div class="notice">${icon('info')}זהו יומן מקומי להמחשת התהליך, לא יומן ביקורת מאובטח. בגרסה החיה התיעוד וההרשאות ייאכפו בצד השרת.</div></section>`;
}
function render({ scroll = true } = {}) {
  if (!manager() && ['automations','team','connections','log'].includes(ui.view)) ui.view = 'inbox';
  if (ui.view === 'inbox') {
    const visible = filterTickets(state, ui);
    if (!visible.some(t => t.id === ui.selected)) ui.selected = visible[0]?.id;
  }
  const views = { templates: templatesView, macros: macrosView, automations: automationsView, team: teamView, connections: connectionsView, log: logView };
  app.innerHTML = `<div class="shell ${ui.mobileThread ? 'mobile-thread' : ''}">${sidebar()}${header()}${ui.view === 'inbox' ? `${queue()}${thread()}${contactPanel(current())}` : (views[ui.view] || templatesView)()}</div>${storageProblem ? '<div class="storage-error" role="alert">לא ניתן לשמור את כל נתוני הדמו בדפדפן הזה. שינויים עשויים לא להישמר ברענון.</div>' : ''}`;
  if (scroll) { const messages = document.querySelector('#messages'); if (messages) messages.scrollTop = messages.scrollHeight; }
}
function updateTicket(action, fn) { const t = current(); if (!t) return; fn(t); recordAudit(state, action, `פנייה #${t.id}`, ui.userId); save(); render(); }
function sendDemo() {
  if (!current()) return;
  const key = draftKey();
  if (!addMessage(state, ui.selected, { text: ui.drafts[key] || '', kind: ui.mode, actor: ui.userId, attachments: ui.attachments[key] || [] })) { toast('יש לכתוב הודעה או לצרף שם קובץ לדוגמה'); return; }
  ui.drafts[key] = ''; ui.attachments[key] = []; save(); render();
  toast(ui.mode === 'note' ? 'ההערה נשמרה בדמו בלבד' : 'ההודעה נשמרה בדמו — לא נשלחה ללקוח');
  document.querySelector('#reply-input')?.focus();
}
function pickTemplate() {
  if (!current()) return;
  showModal('בחירת תגובה מוכנה', `<div class="notice">${icon('info')}נוסח הדוגמה יתווסף לטיוטה. אפשר לערוך לפני השליחה.</div><div class="pick-list">${state.templates.map(t => `<button class="pick-item" data-action="insert-template" data-id="${e(t.id)}"><span class="shortcode">/${e(t.shortcut)}</span><strong>${e(t.name)}</strong><span>${e(renderTemplate(t.text, current(), actor()))}</span></button>`).join('') || '<p>אין תגובות מוכנות. מנהל יכול להוסיף במאגר התגובות.</p>'}</div>`);
}
function showTemplateEditor(id) {
  if (!needManager()) return;
  const t = state.templates.find(t => t.id === id) || { name: '', shortcut: '', category: 'כללי', text: '' };
  showModal(id ? 'עריכת תגובה מוכנה' : 'תגובה מוכנה חדשה', `<form id="template-form" data-id="${e(id || '')}" class="form-grid"><label>שם התגובה<input name="name" required maxlength="100" value="${e(t.name)}"></label><div class="form-row"><label>קיצור דרך<input name="shortcut" required maxlength="40" value="${e(t.shortcut)}"></label><label>קטגוריה<input name="category" required maxlength="60" value="${e(t.category)}"></label></div><label>נוסח התגובה<textarea name="text" required maxlength="6000">${e(t.text)}</textarea></label><span class="help-text">משתנים נתמכים: {{שם_לקוח}} ו־{{שם_נציג}}. זו תגובה מוכנה לנציג, לא תבנית WhatsApp מאושרת.</span></form>`, '<button class="btn" data-action="close-modal">ביטול</button><button class="btn primary" type="submit" form="template-form">שמירה בדמו</button>');
}
const assigneeOptions = selected => `<option value="">ללא שינוי שיוך</option>${USERS.map(u => `<option value="${u.id}" ${selected === u.id ? 'selected' : ''}>${e(u.name)}</option>`).join('')}`;
function showActionEditor(kind, id) {
  if (!needManager()) return;
  const r = (kind === 'rule' ? state.rules : state.macros).find(x => x.id === id) || { name: '', description: '', channel: 'all', keyword: '', actions: [] };
  const get = type => r.actions.find(a => a.type === type)?.value || '';
  showModal(kind === 'rule' ? (id ? 'עריכת כלל אוטומציה' : 'כלל אוטומציה חדש') : (id ? 'עריכת מאקרו' : 'מאקרו חדש'), `<form id="action-form" data-kind="${kind}" data-id="${e(id || '')}" class="form-grid"><label>שם ${kind === 'rule' ? 'הכלל' : 'המאקרו'}<input name="name" required maxlength="100" value="${e(r.name)}"></label>${kind === 'rule' ? `<div class="form-row"><label>ערוץ<select name="channel">${[['all','כל הערוצים'],['whatsapp','וואטסאפ'],['gmail','מייל']].map(([v,l]) => `<option value="${v}" ${r.channel === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>אם תוכן הפנייה מכיל<input name="keyword" required maxlength="100" value="${e(r.keyword)}"></label></div>` : `<label>תיאור קצר<input name="description" maxlength="200" value="${e(r.description)}"></label>`}<div class="notice">${icon('info')}בחר לפחות פעולה אחת. הפעולות בדמו אינן שולחות הודעות ואינן משנות מידע במערכות אחרות.</div><label>הוספת תגית<input name="tag" maxlength="40" value="${e(get('tag'))}" placeholder="ללא שינוי"></label><div class="form-row"><label>שיוך לנציג<select name="assignee">${assigneeOptions(get('assign'))}</select></label><label>שינוי מצב<select name="status"><option value="">ללא שינוי</option>${Object.entries(STATUSES).map(([v,l]) => `<option value="${v}" ${get('status') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><label>עדיפות<select name="priority"><option value="">ללא שינוי</option><option value="high" ${get('priority') === 'high' ? 'selected' : ''}>גבוהה</option><option value="normal" ${get('priority') === 'normal' ? 'selected' : ''}>רגילה</option></select></label><span class="help-text">${kind === 'rule' ? 'כלל חדש יישמר כבוי. אפשר לבדוק אותו לפני הפעלה על פניות הדגמה חדשות.' : 'מאקרו מופעל ידנית מתוך הפנייה, אחרי תצוגה מקדימה של הפעולות.'}</span></form>`, '<button class="btn" data-action="close-modal">ביטול</button><button class="btn primary" type="submit" form="action-form">שמירה בדמו</button>');
}
function showMacro(id, canRun = true) {
  const macro = state.macros.find(m => m.id === id); if (!macro) return;
  const t = current();
  showModal(macro.name, `<p>${e(macro.description)}</p><div class="action-preview"><strong>הפעולות שיבוצעו ${canRun && t ? `על פנייה #${e(t.id)}` : 'בהפעלה ידנית'}:</strong><ul>${macro.actions.map(a => `<li>${e(actionText(a))}</li>`).join('')}</ul></div><p class="help-text">דמו מקומי בלבד. אין פעולה חיצונית או כספית.</p>`, `<button class="btn" data-action="close-modal">${canRun ? 'ביטול' : 'סגירה'}</button>${canRun && t ? `<button class="btn primary" data-action="run-macro" data-id="${e(id)}">הפעלה בדמו</button>` : ''}`);
}
function showNewTicket() {
  showModal('פניית ניסיון חדשה', `<div class="notice">${icon('shield')}הפנייה נוצרת מקומית כדי לבדוק את התור והאוטומציות. השתמש בפרטים דמיוניים בלבד.</div><form id="new-ticket-form" class="form-grid"><div class="form-row"><label>שם לדוגמה<input name="name" required maxlength="80" value="לקוח/ה לניסיון"></label><label>ערוץ<select name="channel"><option value="whatsapp">וואטסאפ · הדמיה</option><option value="gmail">Gmail · הדמיה</option></select></label></div><label>נושא<input name="subject" required maxlength="150" value="בדיקת פנייה חדשה"></label><label>תוכן ההודעה<textarea name="text" required maxlength="6000" placeholder="למשל: שכחתי את הסיסמה ואני לא מצליח להיכנס."></textarea></label></form>`, '<button class="btn" data-action="close-modal">ביטול</button><button class="btn primary" type="submit" form="new-ticket-form">יצירת פנייה בדמו</button>');
}
const connectionInfo = {
  gmail: ['חיבור Gmail מתוכנן', 'החיבור החי יוקם דרך הרשאה מאובטחת של בעל תיבת Gmail. את האסימונים נשמור בשרת, לא בדפדפן ולא בצ׳אט. לפני הפעלה נבדוק קבלה, מענה לאותו שרשור, צירופים וטיפול בתקלות. אין כרגע בקשת הרשאה פעילה.'],
  whatsapp: ['חיבור WhatsApp מתוכנן', 'נחבר מספר עסקי אחד בחיבור רשמי. לפני מעבר המספר נבדוק מי מנהל אותו כיום, הרשאות, תבניות ודרך חזרה במקרה תקלה. לא מניחים שאותו מספר יעבוד במקביל בכמה מערכות. החיבור לא מתבצע מכאן כרגע.'],
  fireberry: ['קריאה מ־Fireberry בהמשך', 'מידע הלקוח והרכישה יישלף בצד השרת ובהרשאות מתאימות. הגרסה הראשונה תהיה לקריאה בלבד, ללא שינוי עסקאות, קריאות או זיכויים. כל פרטי הרכישה שמופיעים בדמו הם דמיוניים.'],
  bot: ['מקום לבוט, כשתחליטו', 'בעתיד נוכל להוסיף שירות בוט נפרד ולחבר אותו למערכת החדשה, ל־Glassix או ל־Chatwoot, בהתאם להרשאות בכל מערכת. נוסיף עצירה ידנית, מעבר לנציג ומניעת תגובות כפולות. בדמו הנוכחי אין בוט, אין קריאות למודל AI ואין מענה אוטומטי ללקוחות.'],
};

document.addEventListener('click', ev => {
  const btn = ev.target.closest('[data-action]'); if (!btn) return;
  const action = btn.dataset.action, id = btn.dataset.id;
  if (action === 'close-modal') { closeModal(); return; }
  if (action === 'nav') { ui.view = btn.dataset.view; if (ui.view === 'inbox') ui.queue = 'open'; ui.mobileThread = false; render(); return; }
  if (action === 'queue') { ui.view = 'inbox'; ui.queue = btn.dataset.queue; ui.mobileThread = false; const first = filterTickets(state, ui)[0]; if (first && !filterTickets(state, ui).some(t => t.id === ui.selected)) ui.selected = first.id; render(); return; }
  if (action === 'channel') { ui.channel = btn.dataset.channel; render({ scroll: false }); return; }
  if (action === 'select-ticket') { ui.selected = id; ui.mobileThread = true; const t = current(); if (t) t.unread = false; save(); render(); return; }
  if (action === 'mobile-back') { ui.mobileThread = false; render(); return; }
  if (action === 'mode') { ui.mode = btn.dataset.mode; render(); document.querySelector('#reply-input')?.focus(); return; }
  if (action === 'send-demo') { sendDemo(); return; }
  if (action === 'pick-template') { pickTemplate(); return; }
  if (action === 'insert-template') { const tpl = state.templates.find(t => t.id === id); if (!tpl || !current()) return; const key = draftKey(); const text = renderTemplate(tpl.text, current(), actor()); ui.drafts[key] = (ui.drafts[key] ? `${ui.drafts[key]}\n\n` : '') + text; closeModal(); render(); document.querySelector('#reply-input')?.focus(); return; }
  if (action === 'preview-template') { const t = state.templates.find(t => t.id === id); if (!t) return; showModal(t.name, `<div class="card-text-preview">${e(current() ? renderTemplate(t.text, current(), actor()) : t.text)}</div><p class="help-text" style="margin-top:13px">תצוגת נוסח בלבד. לא נשלחה הודעה.</p>`); return; }
  if (action === 'edit-template') { showTemplateEditor(id); return; }
  if (action === 'delete-template') { if (!needManager()) return; const t = state.templates.find(t => t.id === id); if (!t) return; showModal('מחיקת תגובת דוגמה', `<p>למחוק את ״${e(t.name)}״ ממאגר הדמו? הודעות שכבר נשמרו בשיחות לא ישתנו.</p>`, `<button class="btn" data-action="close-modal">ביטול</button><button class="btn danger" data-action="confirm-delete-template" data-id="${e(id)}">מחיקה מהדמו</button>`); return; }
  if (action === 'confirm-delete-template') { if (!needManager()) return; const t = state.templates.find(t => t.id === id); state.templates = state.templates.filter(t => t.id !== id); recordAudit(state, 'מחיקת תגובה מוכנה', t?.name || '', ui.userId); save(); closeModal(); render(); toast('תגובת הדוגמה נמחקה'); return; }
  if (action === 'edit-macro') { showActionEditor('macro', id); return; }
  if (action === 'edit-rule') { showActionEditor('rule', id); return; }
  if (action === 'pick-macro') { if (!current()) return; showModal('בחירת מאקרו', `<div class="pick-list">${state.macros.map(m => `<button class="pick-item" data-action="select-macro" data-id="${e(m.id)}"><strong>${e(m.name)}</strong><span>${e(m.description)}</span></button>`).join('')}</div>`); return; }
  if (action === 'select-macro') { showMacro(id); return; }
  if (action === 'preview-macro') { showMacro(id, false); return; }
  if (action === 'run-macro') { const result = runMacro(state, ui.selected, id, ui.userId); if (!result.length) return; save(); closeModal(); render(); toast('המאקרו הופעל על פניית הדוגמה בלבד'); return; }
  if (action === 'new-ticket') { showNewTicket(); return; }
  if (action === 'priority') { updateTicket('שינוי עדיפות', t => { t.priority = t.priority === 'high' ? 'normal' : 'high'; }); return; }
  if (action === 'toggle-status') { const t = current(); if (!t) return; const old = t.status, ticketId = t.id; updateTicket('שינוי מצב פנייה', t => { t.status = t.status === 'resolved' ? 'open' : 'resolved'; }); toast(old === 'resolved' ? 'הפנייה נפתחה מחדש בדמו' : 'הטיפול בפניית הדוגמה הסתיים', () => { const item = state.tickets.find(t => t.id === ticketId); if (item) { item.status = old; recordAudit(state, 'ביטול שינוי מצב', `פנייה #${ticketId}`, ui.userId); save(); render(); toast('שינוי המצב בוטל'); } }); return; }
  if (action === 'undo') { const undo = toast.undo; toast.undo = null; undo?.(); return; }
  if (action === 'show-contact') { if (current()) showModal('כרטיס לקוח לדוגמה', contactPanel(current(), true), '', 'thread-mobile-contact'); return; }
  if (action === 'add-tag') { if (!current()) return; showModal('הוספת תגית לפניית הדוגמה', `<form id="tag-form" class="form-grid"><label>שם התגית<input name="tag" required maxlength="40" list="tag-options" placeholder="בחירת תגית או הקלדה"><datalist id="tag-options">${TAGS.map(t => `<option value="${e(t)}"></option>`).join('')}</datalist></label></form>`, '<button class="btn" data-action="close-modal">ביטול</button><button class="btn primary" type="submit" form="tag-form">הוספה</button>'); return; }
  if (action === 'attach') { document.querySelector('#attach-file')?.click(); return; }
  if (action === 'remove-file') { (ui.attachments[draftKey()] || []).splice(Number(btn.dataset.index), 1); render(); return; }
  if (action === 'bot-info') { const [title, text] = connectionInfo.bot; showModal(title, `<p>${e(text)}</p>`); return; }
  if (action === 'connection-info') { const data = connectionInfo[btn.dataset.type]; if (data) showModal(data[0], `<p>${e(data[1])}</p>`); return; }
  if (action === 'test-rule') { if (!needManager()) return; const r = state.rules.find(r => r.id === id); if (!r) return; showModal(`בדיקת הכלל: ${r.name}`, `<form id="rule-test-form" data-id="${e(id)}" class="form-grid"><label>ערוץ<select name="channel"><option value="whatsapp">וואטסאפ</option><option value="gmail">Gmail</option></select></label><label>הודעה לדוגמה<textarea name="text" required maxlength="1000">${e(`שלום, אני צריך עזרה בנושא ${r.keyword}.`)}</textarea></label><span class="help-text">בדיקת תנאי בלבד, גם כשהכלל כבוי. לא תשנה פנייה ולא תשלח הודעה.</span></form><div id="rule-test-output" aria-live="polite"></div>`, '<button class="btn" data-action="close-modal">סגירה</button><button class="btn primary" type="submit" form="rule-test-form">בדיקת התאמה</button>'); return; }
  if (action === 'reset-demo') { if (!needManager()) return; showModal('איפוס נתוני הניסיון', '<p>הפעולה תמחק את הפניות, הטיוטות וההגדרות שהוספת לדמו בדפדפן הזה ותחזיר את הדוגמאות המקוריות. אין השפעה על Gmail, וואטסאפ או מערכות אחרות.</p>', '<button class="btn" data-action="close-modal">שמירת המצב הקיים</button><button class="btn danger" data-action="confirm-reset">איפוס הדמו המקומי</button>'); return; }
  if (action === 'confirm-reset') { if (!needManager()) return; state = createState(); ui.drafts = {}; ui.attachments = {}; ui.selected = state.tickets[0].id; save(); closeModal(); render(); toast('נתוני הדמו המקומיים אופסו'); }
});
document.addEventListener('input', ev => {
  const target = ev.target;
  if (target.id === 'ticket-search') { ui.search = target.value; preserveFocus(() => render({ scroll: false })); }
  if (target.id === 'reply-input') ui.drafts[draftKey()] = target.value;
});
document.addEventListener('change', ev => {
  const target = ev.target;
  if (target.id === 'demo-user') { if (!USERS.some(u => u.id === target.value)) return; ui.userId = target.value; ui.queue = 'open'; render(); return; }
  if (target.dataset.change === 'assignee') { const id = target.value; if (id && !USERS.some(u => u.id === id)) return; updateTicket('שינוי שיוך', t => { t.assignee = id || null; }); toast(`הפנייה שויכה בדמו: ${userName(id)}`); return; }
  if (target.dataset.change === 'rule-toggle') { if (!needManager()) return; const r = state.rules.find(r => r.id === target.dataset.id); if (!r) return; r.enabled = target.checked; recordAudit(state, 'שינוי מצב אוטומציה', `${r.name} · ${r.enabled ? 'הופעלה בדמו' : 'כובתה'}`, ui.userId); save(); render(); toast('הכלל עודכן לפניות דוגמה חדשות בלבד'); return; }
  if (target.id === 'attach-file') { const files = Array.from(target.files || []); if (files.some(f => f.size > 10 * 1024 * 1024)) { toast('בדמו ניתן לבחור עד 10MB לקובץ'); return; } const key = draftKey(); ui.attachments[key] = [...(ui.attachments[key] || []), ...files.map(f => ({ name: f.name, size: f.size }))].slice(0, 5); render(); toast('נשמרו שמות הקבצים בלבד — תוכן הקבצים לא הועלה'); }
});
document.addEventListener('keydown', ev => {
  if (ev.target.id === 'reply-input' && ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && !ev.isComposing) { ev.preventDefault(); sendDemo(); }
  if (ev.target.id === 'reply-input' && ev.key === '/' && !ev.target.value.trim() && !ev.isComposing) { ev.preventDefault(); pickTemplate(); }
});
document.addEventListener('submit', ev => {
  const form = ev.target; if (!['template-form','action-form','new-ticket-form','tag-form','rule-test-form'].includes(form.id)) return;
  ev.preventDefault(); const data = Object.fromEntries(new FormData(form).entries());
  if (form.id === 'template-form') {
    if (!needManager()) return; const fields = { name: data.name.trim(), shortcut: data.shortcut.trim().replace(/^\/+/, ''), category: data.category.trim(), text: data.text.trim() };
    if (!fields.name || !fields.shortcut || !fields.category || !fields.text) { toast('יש למלא את כל שדות התגובה'); return; }
    if (state.templates.some(t => t.shortcut === fields.shortcut && t.id !== form.dataset.id)) { toast('קיצור הדרך הזה כבר קיים. בחר קיצור אחר.'); return; }
    const existing = state.templates.find(t => t.id === form.dataset.id); if (existing) Object.assign(existing, fields); else state.templates.push({ id: uid('tpl'), ...fields });
    recordAudit(state, 'שמירת תגובה מוכנה', fields.name, ui.userId); save(); closeModal(); render(); toast('התגובה המוכנה נשמרה בדמו'); return;
  }
  if (form.id === 'action-form') {
    if (!needManager()) return; const kind = form.dataset.kind, actions = [];
    if (data.tag.trim()) actions.push({ type: 'tag', value: data.tag.trim() });
    if (data.assignee) actions.push({ type: 'assign', value: data.assignee });
    if (data.status) actions.push({ type: 'status', value: data.status });
    if (data.priority) actions.push({ type: 'priority', value: data.priority });
    if (!data.name.trim() || !actions.length || (kind === 'rule' && !data.keyword.trim())) { toast('יש למלא שם ותנאי ולבחור לפחות פעולה אחת'); return; }
    const list = kind === 'rule' ? state.rules : state.macros; const existing = list.find(r => r.id === form.dataset.id);
    const fields = kind === 'rule' ? { name: data.name.trim(), channel: data.channel, keyword: data.keyword.trim(), actions } : { name: data.name.trim(), description: data.description.trim(), actions };
    if (existing) Object.assign(existing, fields); else list.push({ id: uid(kind), ...fields, ...(kind === 'rule' ? { enabled: false, processed: [] } : {}) });
    recordAudit(state, kind === 'rule' ? 'שמירת כלל אוטומציה' : 'שמירת מאקרו', fields.name, ui.userId); save(); closeModal(); render(); toast('ההגדרות נשמרו בדמו בלבד'); return;
  }
  if (form.id === 'new-ticket-form') { const t = ingestDemoTicket(state, data); if (!t) { toast('יש למלא שם ותוכן לפניית הניסיון'); return; } ui.selected = t.id; ui.view = 'inbox'; ui.queue = 'open'; ui.channel = 'all'; ui.search = ''; ui.mobileThread = true; save(); closeModal(); render(); toast('נוצרה פניית דוגמה. כללים פעילים נבדקו על הפנייה בלבד.'); return; }
  if (form.id === 'tag-form') { const tag = data.tag.trim(); if (!tag) return; updateTicket('הוספת תגית', t => { if (!t.tags.includes(tag)) t.tags.push(tag); }); closeModal(); toast('התגית נוספה בדמו'); return; }
  if (form.id === 'rule-test-form') { if (!needManager()) return; const r = state.rules.find(r => r.id === form.dataset.id); if (!r) return; const matches = ruleMatches(r, { channel: data.channel }, { kind: 'incoming', text: data.text }, { ignoreEnabled: true }); document.querySelector('#rule-test-output').innerHTML = `<div class="rule-test-result"><h3>${matches ? 'נמצאה התאמה לתנאי' : 'אין התאמה לתנאי'}</h3>${matches ? `<div class="steps">${r.actions.map(a => `<div class="step">${icon('check')}${e(actionText(a))}</div>`).join('')}</div>` : '<p>לא תתבצע פעולה עבור הודעה זו.</p>'}<p class="help-text">תצוגה מקדימה בלבד. לא בוצע שינוי בפנייה.</p></div>`; }
});

render();

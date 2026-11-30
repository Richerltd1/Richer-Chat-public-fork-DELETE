export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'richer-service-desk-demo-v1';
export const USERS = [
  { id: 'manager', name: 'אורן · מנהל', initials: 'או', role: 'manager' },
  { id: 'agent-1', name: 'נציג/ה 1', initials: 'נ1', role: 'agent' },
  { id: 'agent-2', name: 'נציג/ה 2', initials: 'נ2', role: 'agent' },
];
export const CHANNELS = { whatsapp: 'וואטסאפ', gmail: 'Gmail' };
export const STATUSES = { open: 'פתוחה', snoozed: 'מושהית', resolved: 'טופלה' };
export const TAGS = ['גישה לקורס', 'חזרה ללימודים', 'בקשת ביטול', 'תשלומים', 'בדיקת רכישה', 'לטיפול מנהל'];
const DEMO_PHONES = Object.freeze({
  '1048': '05X-XXX-1048', '1047': '05X-XXX-1047', '1046': '05X-XXX-1046', '1045': '05X-XXX-1045',
  '1044': '05X-XXX-1044', '1043': '05X-XXX-1043', '1042': '05X-XXX-1042', '1041': '05X-XXX-1041',
});
const seedTime = '2026-11-30T09:42:00+02:00';
export const uid = (prefix = 'id') => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('he').trim();
export const userName = id => USERS.find(u => u.id === id)?.name || 'ללא שיוך';
export function contactPhone(ticket) {
  // Old browser-local demo records lack this optional field. Preserve them and
  // use a masked example only for known fixtures; never invent a real number.
  const value = Object.hasOwn(ticket, 'phone') ? ticket.phone : DEMO_PHONES[ticket.id];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}
export const renderTemplate = (text, ticket, actor) => String(text).replaceAll('{{שם_לקוח}}', ticket.name.split(' ')[0]).replaceAll('{{שם_נציג}}', actor.name.replace(' · מנהל', ''));

function ticket(id, name, channel, subject, text, overrides = {}) {
  return { id, name, channel, subject, status: 'open', assignee: null, priority: 'normal', tags: [], unread: false,
    course: 'שיווק דיגיטלי', email: `${id}@example.test`, phone: DEMO_PHONES[id] ?? null, createdAt: seedTime, updatedAt: seedTime,
    messages: [{ id: `msg-${id}`, kind: 'incoming', text, at: overrides.createdAt || seedTime, author: name, attachments: [] }], ...overrides };
}
export function createState() {
  return {
    version: SCHEMA_VERSION, seenEvents: [], audit: [],
    tickets: [
      ticket('1048', 'נועה ישראלי', 'whatsapp', 'עזרה בכניסה לקורס', 'היי, אני מנסה להיכנס לקורס ולא מצליחה. הייתי מחוברת בעבר ועכשיו אני לא זוכרת את הסיסמה. אפשר לעזור לי?', { assignee: 'agent-1', unread: true, tags: ['גישה לקורס'] }),
      ticket('1047', 'עידו דגן', 'gmail', 'רוצה לחזור ללמוד', 'בוקר טוב, עבר זמן מאז שלמדתי ואני רוצה לחזור. אשמח לדעת מאיפה להמשיך ואיך מגיעים שוב לתכנים.', { assignee: 'agent-2', unread: true, tags: ['חזרה ללימודים'], course: 'שיווק שותפים', updatedAt: '2026-11-30T09:35:00+02:00' }),
      ticket('1046', 'מאיה לביא', 'whatsapp', 'בירור בקשת ביטול', 'שלום, אני רוצה לברר מה התהליך להגשת בקשת ביטול. עם מי אפשר לדבר?', { tags: ['בקשת ביטול'], priority: 'high', updatedAt: '2026-11-30T09:28:00+02:00' }),
      ticket('1045', 'איתן ברק', 'gmail', 'בקשה לקבלת קבלה', 'שלום, אשמח לקבל העתק של הקבלה עבור הרכישה. תודה רבה.', { assignee: 'agent-1', tags: ['תשלומים'], updatedAt: '2026-11-30T09:16:00+02:00' }),
      ticket('1044', 'יעל רום', 'whatsapp', 'פרטי גישה לקורס הישן', 'היי, רכשתי בעבר ואני מנסה לחזור ללמוד. צירפתי כאן את מייל פרטי הגישה שקיבלתי בזמן הרכישה.', { tags: ['בדיקת רכישה'], course: 'קורס ותיק · דוגמה', updatedAt: '2026-11-30T08:58:00+02:00' }),
      ticket('1043', 'אור לב', 'gmail', 'קישור למפגש הליווי', 'היי, איפה אפשר למצוא את הקישור למפגש הליווי הקרוב?', { assignee: 'agent-2', course: 'שיווק שותפים', updatedAt: '2026-11-30T08:47:00+02:00' }),
      ticket('1042', 'גל גפן', 'whatsapp', 'ממתינים לעדכון מהלקוח', 'תודה, אבדוק את זה ואחזור אליכם עם צילום מסך.', { assignee: 'agent-1', status: 'snoozed', tags: ['גישה לקורס'], updatedAt: '2026-11-29T15:22:00+02:00' }),
      ticket('1041', 'ליאור הדר', 'gmail', 'הסתדרתי, תודה!', 'הצלחתי להיכנס לקורס. תודה על העזרה וההסבר!', { assignee: 'agent-2', status: 'resolved', updatedAt: '2026-11-29T13:11:00+02:00' }),
    ],
    templates: [
      { id: 'tpl-access', name: 'כניסה למי שכבר התחבר בעבר', shortcut: 'כניסה', category: 'גישה לקורס', text: 'היי {{שם_לקוח}}, בשמחה :)\nאם כבר התחברת בעבר, אין צורך בכניסה ראשונית או בהגדרת פרטים מחדש. אפשר להיכנס עם המייל והסיסמה שלך.\nאם שכחת את הסיסמה, יש ללחוץ על ״איפוס סיסמה״ במסך הכניסה.\nאם עדיין לא מסתדר, שלח/י לי צילום של ההודעה שמופיעה ואבדוק איתך.' },
      { id: 'tpl-return', name: 'חוזרים ללמוד', shortcut: 'חזרה', category: 'חזרה ללימודים', text: 'היי {{שם_לקוח}}, שמחים שחזרת ללמוד!\nנעזור לך לעשות סדר ולהמשיך משם. אבדוק את הרכישה ואת פרטי הגישה, ואז נוכל לכוון אותך להמשך.' },
      { id: 'tpl-receipt', name: 'הוכחת רכישה — רק אם חסרה', shortcut: 'רכישה', category: 'בדיקת רכישה', text: 'היי {{שם_לקוח}}, לא הצלחתי לאתר את הרכישה לפי הפרטים שבידינו. אפשר לצרף קבלה או מייל עם פרטי הגישה לקורס? אחד מהם מספיק כדי שנוכל להמשיך בבדיקה.' },
      { id: 'tpl-check', name: 'הפנייה התקבלה לבדיקה', shortcut: 'בדיקה', category: 'כללי', text: 'היי {{שם_לקוח}}, קיבלנו את הפנייה. אבדוק את הפרטים ואעדכן אותך כאן בהמשך.\n{{שם_נציג}} · קשרי לקוחות, ריצ׳ר' },
    ],
    macros: [
      { id: 'macro-manager', name: 'העברה לבדיקת מנהל', description: 'תיוג, שיוך למנהל והעלאת עדיפות — ללא הודעה ללקוח.', actions: [{ type: 'tag', value: 'לטיפול מנהל' }, { type: 'assign', value: 'manager' }, { type: 'priority', value: 'high' }] },
      { id: 'macro-wait', name: 'ממתינים ללקוח', description: 'השהיית הפנייה עד להמשך הטיפול. לא שולח הודעה.', actions: [{ type: 'status', value: 'snoozed' }] },
      { id: 'macro-close', name: 'הטיפול הושלם', description: 'סגירת הפנייה לאחר שנבדק שהטיפול הסתיים.', actions: [{ type: 'status', value: 'resolved' }] },
    ],
    rules: [
      { id: 'rule-access', name: 'תיוג פניות על סיסמה', enabled: true, channel: 'all', keyword: 'סיסמה', actions: [{ type: 'tag', value: 'גישה לקורס' }], processed: [] },
      { id: 'rule-cancel', name: 'העברת בירורי ביטול למנהל', enabled: false, channel: 'all', keyword: 'ביטול', actions: [{ type: 'tag', value: 'בקשת ביטול' }, { type: 'assign', value: 'manager' }], processed: [] },
    ],
  };
}
export function validState(s) {
  return !!s && s.version === SCHEMA_VERSION && ['tickets', 'templates', 'macros', 'rules', 'audit', 'seenEvents'].every(k => Array.isArray(s[k])) && s.tickets.every(t => t.id && typeof t.name === 'string' && typeof t.subject === 'string' && Array.isArray(t.messages) && Array.isArray(t.tags));
}
export function filterTickets(state, { queue = 'open', channel = 'all', search = '', userId = 'manager' } = {}) {
  const q = normalize(search);
  return state.tickets.filter(t => {
    if (queue === 'open' && t.status !== 'open') return false;
    if (queue === 'mine' && (t.assignee !== userId || t.status !== 'open')) return false;
    if (queue === 'unassigned' && (t.assignee || t.status !== 'open')) return false;
    if (['snoozed', 'resolved'].includes(queue) && t.status !== queue) return false;
    if (channel !== 'all' && t.channel !== channel) return false;
    return !q || normalize([t.name, t.id, contactPhone(t), t.subject, ...t.tags, ...t.messages.map(m => m.text)].join(' ')).includes(q);
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function recordAudit(state, action, detail, actor = 'manager') {
  state.audit.unshift({ id: uid('audit'), action, detail, actor, at: new Date().toISOString() });
  state.audit = state.audit.slice(0, 200);
}
export function addMessage(state, ticketId, { text, kind = 'outgoing', actor = 'manager', attachments = [] }) {
  const t = state.tickets.find(t => t.id === ticketId);
  if (!t || !['outgoing', 'note'].includes(kind) || (!String(text).trim() && attachments.length === 0)) return false;
  const person = USERS.find(u => u.id === actor);
  if (!person) return false;
  t.messages.push({ id: uid('msg'), kind, text: String(text).trim(), author: person.name, at: new Date().toISOString(), attachments: attachments.map(a => ({ name: String(a.name), size: Number(a.size) || 0 })) });
  t.updatedAt = new Date().toISOString();
  t.unread = false;
  recordAudit(state, kind === 'note' ? 'הערה פנימית' : 'הודעת הדגמה', `פנייה #${t.id}`, actor);
  return true;
}
export function executeActions(ticket, actions, state, actor = 'manager') {
  const summaries = [];
  for (const a of actions) {
    if (a.type === 'tag' && String(a.value).trim()) { if (!ticket.tags.includes(a.value)) ticket.tags.push(a.value); summaries.push(`תיוג: ${a.value}`); }
    if (a.type === 'assign' && (a.value === '' || USERS.some(u => u.id === a.value))) { ticket.assignee = a.value || null; summaries.push(`שיוך: ${userName(a.value)}`); }
    if (a.type === 'status' && Object.hasOwn(STATUSES, a.value)) { ticket.status = a.value; summaries.push(`מצב: ${STATUSES[a.value]}`); }
    if (a.type === 'priority' && ['normal', 'high'].includes(a.value)) { ticket.priority = a.value; summaries.push(a.value === 'high' ? 'עדיפות גבוהה' : 'עדיפות רגילה'); }
  }
  if (summaries.length) ticket.updatedAt = new Date().toISOString();
  return summaries;
}
export function runMacro(state, ticketId, macroId, actor) {
  const t = state.tickets.find(t => t.id === ticketId);
  const macro = state.macros.find(m => m.id === macroId);
  if (!t || !macro || !USERS.some(u => u.id === actor)) return [];
  const result = executeActions(t, macro.actions, state, actor);
  recordAudit(state, `מאקרו: ${macro.name}`, `פנייה #${t.id} · ${result.join(' · ')}`, actor);
  return result;
}
export function ruleMatches(rule, ticket, message, { ignoreEnabled = false } = {}) {
  return (ignoreEnabled || rule.enabled) && message.kind === 'incoming' && (rule.channel === 'all' || rule.channel === ticket.channel) && !!normalize(rule.keyword) && normalize(message.text).includes(normalize(rule.keyword));
}
export function ingestDemoTicket(state, { name, channel, subject, text, eventId = uid('event') }) {
  if (state.seenEvents.includes(eventId)) return null;
  if (!String(name).trim() || !String(text).trim() || !Object.hasOwn(CHANNELS, channel)) return null;
  const id = uid('demo').slice(-8);
  const t = ticket(id, String(name).trim(), channel, String(subject).trim() || 'פניית ניסיון חדשה', String(text).trim(), { unread: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  state.tickets.unshift(t);
  state.seenEvents.push(eventId);
  state.seenEvents = state.seenEvents.slice(-100);
  for (const rule of state.rules) {
    if (ruleMatches(rule, t, t.messages[0]) && !rule.processed.includes(eventId)) {
      const actions = executeActions(t, rule.actions, state);
      rule.processed.push(eventId);
      recordAudit(state, `אוטומציה: ${rule.name}`, `פניית ניסיון #${t.id} · ${actions.join(' · ')}`, 'system');
    }
  }
  recordAudit(state, 'קבלת פניית ניסיון', `פנייה #${t.id} · ${CHANNELS[channel]}`, 'system');
  return t;
}
export function statusCounts(state, userId) {
  const open = state.tickets.filter(t => t.status === 'open');
  return { open: open.length, mine: open.filter(t => t.assignee === userId).length, unassigned: open.filter(t => !t.assignee).length, snoozed: state.tickets.filter(t => t.status === 'snoozed').length, resolved: state.tickets.filter(t => t.status === 'resolved').length };
}

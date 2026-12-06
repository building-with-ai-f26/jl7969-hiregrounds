// Helpers shared by the profile page (profile.js) and the prep page (prep.js).
const $ = (id) => document.getElementById(id);

function setMessage(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle('error', isError);
}

async function api(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('Could not reach the local server. Is it still running?');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || 'Something went wrong.');
    error.body = body;
    throw error;
  }
  return body;
}

const shortDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const wordCount = (text) => (text.trim() ? text.trim().split(/\s+/).length : 0);

// Returns an https linkedin.com URL, or '' if the input isn't one.
function linkedinHref(value) {
  const raw = value.trim();
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) return '';
    url.protocol = 'https:';
    return url.toString();
  } catch {
    return '';
  }
}

// Keeps an "Open" link pointing at the LinkedIn URL typed in the input, or disabled if it isn't one.
function wireOpenButton(input, link) {
  const update = () => {
    const href = linkedinHref(input.value);
    if (href) {
      link.href = href;
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    }
  };
  input.addEventListener('input', update);
  update();
  return update;
}

function chipButton(label, onClick) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.textContent = label;
  chip.addEventListener('click', onClick);
  return chip;
}

// ---------- Browser storage ----------
// Your profile and chat tracker are saved in this browser only (localStorage), never on the server.
// Each visitor's data stays on their own device, so nobody can see anyone else's.

const STORE_KEYS = {
  profile: 'hireGrounds.profile.v1',
  chats: 'hireGrounds.chats.v1',
  imported: 'hireGrounds.importedLocalData.v1',
};

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("Your browser couldn't save this. Storage may be full or turned off (for example, in a private window).");
  }
}

const emptyProfile = () => ({
  resumes: [], activeResumeId: null, targetRoles: '', careerGoal: '', personalStories: '', linkedinUrl: '', linkedinText: '', updatedAt: null,
});

function loadProfile() {
  const profile = { ...emptyProfile(), ...readStore(STORE_KEYS.profile, {}) };
  if (!Array.isArray(profile.resumes)) profile.resumes = [];
  if (!profile.resumes.some((r) => r.id === profile.activeResumeId)) {
    profile.activeResumeId = profile.resumes.length ? profile.resumes[0].id : null;
  }
  return profile;
}

function saveProfile(profile) {
  profile.updatedAt = new Date().toISOString();
  writeStore(STORE_KEYS.profile, profile);
  return profile;
}

function loadChats() {
  const chats = readStore(STORE_KEYS.chats, []);
  return Array.isArray(chats) ? chats : [];
}

function saveChats(chats) {
  writeStore(STORE_KEYS.chats, chats);
  return chats;
}

const newId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

// ---------- Chat tracker entries ----------

const CHAT_STATUSES = ['To reach out', 'Reached out', 'Scheduled', 'Completed', 'Follow-up needed'];
const MAX_CHATS = 1000;

// A calendar day in YYYY-MM-DD form (from the date picker), or ''. Rejects impossible dates such as Feb 31.
function cleanDay(value, label) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) {
    throw new Error(`${label} isn't a valid date.`);
  }
  return raw;
}

// Builds a tracker entry from form input, validating every field.
function buildChat(input, existing = {}) {
  const text = (value, max) => String(value || '').trim().slice(0, max);
  const name = text(input.name, 100);
  if (!name) throw new Error("Add the person's name.");
  const email = text(input.email, 200);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email address doesn't look right.");
  const linkedinRaw = text(input.linkedinUrl, 300);
  const linkedinUrl = linkedinHref(linkedinRaw);
  if (linkedinRaw && !linkedinUrl) throw new Error('Use a linkedin.com profile URL.');
  return {
    id: existing.id || newId(),
    createdAt: existing.createdAt || new Date().toISOString(),
    name,
    email,
    linkedinUrl,
    company: text(input.company, 100),
    role: text(input.role, 100),
    status: CHAT_STATUSES.includes(input.status) ? input.status : 'To reach out',
    reachedOutDate: cleanDay(input.reachedOutDate !== undefined ? input.reachedOutDate : existing.reachedOutDate, 'Reached out date'),
    // Older entries had a next chat date; the form no longer asks for it, so keep what's saved.
    nextChatDate: cleanDay(input.nextChatDate !== undefined ? input.nextChatDate : existing.nextChatDate, 'Next chat date'),
    lastChatDate: cleanDay(input.lastChatDate, 'Last chat date'),
    followUpDate: cleanDay(input.followUpDate, 'Follow-up date'),
    howConnected: text(input.howConnected, 300),
    notes: text(input.notes, 5000),
    thankYouSent: input.thankYouSent === true || input.thankYouSent === 'true' || input.thankYouSent === 'on',
    // Set by the thank-you email flow, not the editor form, so keep what's saved.
    thankYouSentDate: existing.thankYouSentDate || '',
    thankYouAnswers: existing.thankYouAnswers || null,
    reconnectDate: existing.reconnectDate || '',
    reconnectTopic: existing.reconnectTopic || '',
    reconnectIdea: existing.reconnectIdea || '',
    reconnectedDate: existing.reconnectedDate || '',
    updatedAt: new Date().toISOString(),
  };
}

// Reads a PDF on the server (nothing is saved there) and returns its text.
async function pdfText(file) {
  const form = new FormData();
  form.append('file', file);
  const { text } = await api('/api/extract-pdf', { method: 'POST', body: form });
  return text;
}

// One time per browser: copies a profile and tracker that an older version saved on this laptop.
// The import route only exists when the app runs locally, so on the hosted site this does nothing.
async function importLocalDataOnce() {
  if (readStore(STORE_KEYS.imported, false)) return null;
  let imported = null;
  try {
    const empty = !loadProfile().resumes.length && !loadChats().length;
    if (empty) {
      const response = await fetch('/api/local-import');
      if (response.ok) {
        const data = await response.json();
        const resumes = data.profile && Array.isArray(data.profile.resumes) ? data.profile.resumes.length : 0;
        const chats = Array.isArray(data.chats) ? data.chats.length : 0;
        if (resumes || chats) {
          if (data.profile) writeStore(STORE_KEYS.profile, data.profile);
          writeStore(STORE_KEYS.chats, data.chats || []);
          imported = { resumes, chats };
        }
      }
    }
    writeStore(STORE_KEYS.imported, true);
  } catch {
    // If the import fails, the app still works with an empty profile.
  }
  return imported;
}

// ---------- Tracker dates and groups (used by the tracker and the prep page) ----------

// Dates are stored as YYYY-MM-DD calendar days; compare and show them in local time.
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const dayLabel = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: y === new Date().getFullYear() ? undefined : 'numeric' });
};

// Upcoming: a scheduled chat. Follow-up: marked as needed, or the follow-up date (set or recommended) has arrived. Met: completed or has a last-chat date.
// ---------- Recommended follow-up date ----------
// Follow up FOLLOW_UP_MONTHS months after the last contact, moved to the next workday if it lands on a weekend or
// US federal holiday (a holiday on a Saturday is observed Friday, on a Sunday the next Monday).
const FOLLOW_UP_MONTHS = 3;
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nthWeekday = (year, month, weekday, n) => {
  const d = new Date(year, month, 1);
  d.setDate(1 + ((weekday - d.getDay() + 7) % 7) + (n - 1) * 7);
  return d;
};
const lastWeekday = (year, month, weekday) => {
  const d = new Date(year, month + 1, 0);
  d.setDate(d.getDate() - ((d.getDay() - weekday + 7) % 7));
  return d;
};
const observed = (d) => {
  if (d.getDay() === 6) d.setDate(d.getDate() - 1);
  else if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d;
};
const holidayCache = {};
function usHolidays(year) {
  if (!holidayCache[year]) {
    holidayCache[year] = new Set([
      observed(new Date(year, 0, 1)), // New Year's Day
      nthWeekday(year, 0, 1, 3), // Martin Luther King Jr. Day
      nthWeekday(year, 1, 1, 3), // Presidents' Day
      lastWeekday(year, 4, 1), // Memorial Day
      observed(new Date(year, 5, 19)), // Juneteenth
      observed(new Date(year, 6, 4)), // Independence Day
      nthWeekday(year, 8, 1, 1), // Labor Day
      nthWeekday(year, 9, 1, 2), // Columbus Day / Indigenous Peoples' Day
      observed(new Date(year, 10, 11)), // Veterans Day
      nthWeekday(year, 10, 4, 4), // Thanksgiving
      observed(new Date(year, 11, 25)), // Christmas Day
      observed(new Date(year + 1, 0, 1)), // next New Year's Day, when it's observed on Dec 31
    ].map(dayKey));
  }
  return holidayCache[year];
}
const isWorkday = (d) => d.getDay() !== 0 && d.getDay() !== 6 && !usHolidays(d.getFullYear()).has(dayKey(d));
function recommendedFollowUp(lastContactKey) {
  if (!lastContactKey) return '';
  const [y, m, day] = lastContactKey.split('-').map(Number);
  // Same day of the month, 3 months on; Nov 30 becomes Feb 28 rather than spilling into March.
  const lastDayOfTarget = new Date(y, m - 1 + FOLLOW_UP_MONTHS + 1, 0).getDate();
  const d = new Date(y, m - 1 + FOLLOW_UP_MONTHS, Math.min(day, lastDayOfTarget));
  while (!isWorkday(d)) d.setDate(d.getDate() + 1);
  return dayKey(d);
}
const lastContact = (c) => [c.reachedOutDate, c.lastChatDate].filter(Boolean).sort().pop() || '';
// The follow-up date the person set, or the default one while they wait for a reply.
const followUpDue = (c) => c.followUpDate || (c.status === 'Reached out' ? recommendedFollowUp(lastContact(c)) : '');

// ---------- Reconnect reminder after a thank-you ----------
// About 12 weeks (2.5-3 months) after the thank-you, remind the student to follow up on the thing they thanked
// the person for. The date moves to the next workday if it lands on a weekend or holiday.
const RECONNECT_DAYS = 84;
function reconnectDateFrom(fromKey) {
  const [y, m, day] = fromKey.split('-').map(Number);
  const d = new Date(y, m - 1, day + RECONNECT_DAYS);
  while (!isWorkday(d)) d.setDate(d.getDate() + 1);
  return dayKey(d);
}
const needsReconnect = (c) => Boolean(c.reconnectDate) && c.reconnectDate <= todayKey();

// Downloads a calendar file (.ics) so the reminder also shows up in the student's own calendar app.
function downloadReminder(chat) {
  const esc = (text) => String(text || '').replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
  const day = chat.reconnectDate.replace(/-/g, '');
  const who = [chat.name, chat.company].filter(Boolean).join(', ');
  const details = [
    chat.reconnectTopic ? `Follow up on: ${chat.reconnectTopic}` : '',
    chat.reconnectIdea ? `Idea: ${chat.reconnectIdea}` : '',
    'From your Hire Grounds chat tracker.',
  ].filter(Boolean).join('\n');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hire Grounds//Reconnect reminder//EN', 'BEGIN:VEVENT',
    `UID:${chat.id}-${day}@hiregrounds`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')}`,
    `DTSTART:${day}T090000`, `DTEND:${day}T093000`,
    `SUMMARY:${esc(`Reconnect with ${who}`)}`,
    `DESCRIPTION:${esc(details)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`Reconnect with ${who}`)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = `reconnect-${(chat.name || 'contact').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Upcoming: a chat is scheduled (or an older entry has a future chat date).
const isUpcoming = (c) => c.status === 'Scheduled' || (c.status !== 'Completed' && Boolean(c.nextChatDate) && c.nextChatDate >= todayKey());
const needsFollowUp = (c) => c.status === 'Follow-up needed' || (c.status !== 'Completed' && Boolean(followUpDue(c)) && followUpDue(c) <= todayKey());
const hasMet = (c) => c.status === 'Completed' || Boolean(c.lastChatDate);

// Marks the current page in the header navigation.
for (const link of document.querySelectorAll('.site-nav a')) {
  if (link.dataset.page === document.body.dataset.page) link.setAttribute('aria-current', 'page');
}

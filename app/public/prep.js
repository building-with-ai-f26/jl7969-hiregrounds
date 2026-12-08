// Coffee chat prep page: who you're meeting, tone, Generate, and results.
let profile = null;


function renderResumeSelect(next) {
  profile = next;
  const select = $('resume-select');
  select.replaceChildren(...(profile.resumes.length
    ? profile.resumes.map((r) => new Option(r.name, r.id, false, r.id === profile.activeResumeId))
    : [new Option('No resume saved yet', '', true, true)]));
  select.disabled = !profile.resumes.length;
  renderProfileWarning();
}

// Generating needs the student's own resume and some personal info (target roles, career goal, or stories).
function profileGaps(p) {
  const gaps = [];
  if (!p || !p.resumes.length) gaps.push('a resume');
  if (!p || ![p.targetRoles, p.careerGoal, p.personalStories].some((v) => String(v || '').trim())) {
    gaps.push('some personal info (target roles, career goal, or personal stories)');
  }
  return gaps;
}

function renderProfileWarning() {
  const gaps = profileGaps(profile);
  $('profile-warning').hidden = !gaps.length;
  const short = [!profile || !profile.resumes.length ? 'a resume' : '', gaps.length > (profile && profile.resumes.length ? 0 : 1) ? 'personal info' : '']
    .filter(Boolean).join(' and ');
  $('profile-warning-title').textContent = gaps.length ? `Add ${short} to your profile first` : '';
  $('profile-warning-text').textContent = gaps.length
    ? `Hire Grounds builds your prep only from what's true about you, so your profile needs ${gaps.join(' and ')}. You can fill in who you're meeting now, but you can't generate until your profile is set up.`
    : '';
}

// ---------- Their LinkedIn PDF ----------

$('their-linkedin-file').addEventListener('change', async () => {
  const file = $('their-linkedin-file').files[0];
  if (!file) return;
  setMessage($('generate-message'), 'Reading their LinkedIn PDF...');
  try {
    $('their-linkedin-text').value = await pdfText(file);
    $('their-linkedin-preview').hidden = false;
    track('linkedin pdf added', { whose: 'theirs' });
    setMessage($('generate-message'), '');
  } catch (err) {
    setMessage($('generate-message'), err.message, true);
  } finally {
    $('their-linkedin-file').value = '';
  }
});

$('their-linkedin-remove').addEventListener('click', () => {
  $('their-linkedin-text').value = '';
  $('their-linkedin-preview').hidden = true;
});

// ---------- Tone ----------

// Up to maxTones tones, kept in the tone field as a comma-separated list, e.g. "Warm, Curious".
let maxTones = 3;
let toneSuggestions = [];
const sameTone = (a, b) => a.toLowerCase() === b.toLowerCase();
const toneItems = () => $('tone').value.split(',').map((t) => t.trim()).filter(Boolean);
const setToneItems = (items) => { $('tone').value = items.join(', '); };

// Clicking a chip adds or removes that tone, up to the limit.
function toggleTone(value) {
  const items = toneItems();
  const index = items.findIndex((t) => sameTone(t, value));
  if (index >= 0) items.splice(index, 1);
  else if (items.length < maxTones) items.push(value);
  setToneItems(items);
  updateToneChips();
  $('tone-feedback').hidden = true;
}

// A suggested alternative after pushback replaces the typed tones and keeps any chips already picked.
function useAlternative(value) {
  const kept = toneItems().filter((t) => toneSuggestions.some((s) => sameTone(s, t)) && !sameTone(t, value));
  setToneItems([...kept.slice(0, maxTones - 1), value]);
  updateToneChips();
  $('tone-feedback').hidden = true;
  $('tone').focus();
}

function updateToneChips() {
  const items = toneItems();
  const full = items.length >= maxTones;
  for (const chip of $('tone-chips').children) {
    const on = items.some((t) => sameTone(t, chip.textContent));
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', String(on));
    chip.disabled = full && !on;
  }
  const over = items.length > maxTones;
  $('tone-count').textContent = over
    ? `That's ${items.length} tones. Pick up to ${maxTones}.`
    : items.length
      ? `${items.length} of ${maxTones} selected${full ? '. Remove one to pick another.' : ''}`
      : `Pick up to ${maxTones}.`;
  $('tone-count').classList.toggle('error', over);
}

api('/api/tones')
  .then(({ suggestions, maxTones: limit }) => {
    toneSuggestions = suggestions;
    if (limit) maxTones = limit;
    $('tone-chips').replaceChildren(...suggestions.map((t) => chipButton(t, () => toggleTone(t))));
    updateToneChips();
  })
  .catch(() => {});

$('tone').addEventListener('input', () => {
  updateToneChips();
  $('tone-feedback').hidden = true;
});

function showToneFeedback(feedback) {
  $('tone-feedback-text').textContent = feedback.reason || "That tone may not land well in a networking chat.";
  $('tone-feedback-chips').replaceChildren(...(feedback.suggestions || []).map((t) => chipButton(t, () => useAlternative(t))));
  $('tone-feedback').hidden = false;
  $('tone-feedback').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Tapping the "i" icon shows or hides the explanation (hover and keyboard focus also show it).
document.querySelector('.info-icon').addEventListener('click', (event) => {
  event.currentTarget.parentElement.classList.toggle('open');
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.info-tip')) document.querySelector('.info-tip').classList.remove('open');
});

// ---------- Form steps: Who, Context, Tone & Generate ----------

let currentStep = 1;
const stepOneFields = () => ['name', 'role', 'company'].map((n) => $('contact-form').elements[n]);

function goToStep(step, { focus = true } = {}) {
  currentStep = step;
  for (const fs of document.querySelectorAll('.form-step')) fs.hidden = Number(fs.dataset.step) !== step;
  for (const item of document.querySelectorAll('.stepper-item')) {
    const n = Number(item.dataset.go);
    if (n === step) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    item.classList.toggle('done', n < step);
  }
  if (focus) {
    const first = document.querySelector(`.form-step[data-step="${step}"]`).querySelector('input:not([type=hidden]), textarea, select');
    if (first) first.focus({ preventScroll: true });
    $('contact-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// Moving past step 1 needs the person's name, role, and company.
function stepOneValid() {
  const missing = stepOneFields().find((f) => !f.value.trim());
  if (!missing) return true;
  goToStep(1, { focus: false });
  missing.reportValidity();
  missing.focus();
  return false;
}

for (const control of document.querySelectorAll('[data-go]')) {
  control.addEventListener('click', () => {
    const target = Number(control.dataset.go);
    if (target > 1 && currentStep === 1 && !stepOneValid()) return;
    goToStep(target);
    track('prep step viewed', { step: target });
  });
}

// ---------- Results ----------

function selectTab(index, { focus = false } = {}) {
  const tabs = [...$('result-tabs').children];
  tabs.forEach((tab, i) => {
    const on = i === index;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !on;
  });
  if (focus && tabs[index]) tabs[index].focus();
}

// Left and right arrow keys move between tabs.
$('result-tabs').addEventListener('keydown', (event) => {
  const tabs = [...$('result-tabs').children];
  const i = tabs.indexOf(document.activeElement);
  if (i < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
    : (i + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  selectTab(next, { focus: true });
});

const segmentsText = (segments) => segments.map((s) => s.text).join('');

function addCard({ title, tab, text, list, segments, legend, note, noteIsError }) {
  if (segments) text = segmentsText(segments);
  const index = $('result-tabs').children.length;
  const card = document.createElement('article');
  card.className = 'card';
  card.id = `result-panel-${index}`;
  card.setAttribute('role', 'tabpanel');
  card.setAttribute('aria-labelledby', `result-tab-${index}`);

  const tabButton = document.createElement('button');
  tabButton.type = 'button';
  tabButton.className = 'result-tab';
  tabButton.id = `result-tab-${index}`;
  tabButton.setAttribute('role', 'tab');
  tabButton.setAttribute('aria-controls', card.id);
  tabButton.textContent = tab || title;
  tabButton.addEventListener('click', () => {
    selectTab(index);
    track('result tab viewed', { section: title });
  });
  $('result-tabs').append(tabButton);

  const head = document.createElement('div');
  head.className = 'card-head';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'copy';
  copy.textContent = 'Copy';
  copy.addEventListener('click', async () => {
    const value = list ? list.map((item, i) => `${i + 1}. ${item}`).join('\n') : text;
    try {
      await navigator.clipboard.writeText(value);
      copy.textContent = 'Copied';
      track('output copied', { section: title });
    } catch {
      copy.textContent = 'Copy failed';
    }
    setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
  });
  head.append(heading, copy);
  card.append(head);

  if (list) {
    const ol = document.createElement('ol');
    ol.className = 'ph-no-capture';
    for (const item of list) {
      const li = document.createElement('li');
      li.textContent = item;
      ol.append(li);
    }
    card.append(ol);
  } else if (segments) {
    if (legend) {
      const legendEl = document.createElement('p');
      legendEl.className = 'card-legend';
      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.setAttribute('aria-hidden', 'true');
      legendEl.append(swatch, legend);
      card.append(legendEl);
    }
    const body = document.createElement('p');
    body.className = 'card-body ph-no-capture';
    for (const segment of segments) {
      if (segment.added) {
        const mark = document.createElement('mark');
        mark.className = 'tone-added';
        mark.title = 'Added for tone or flow. Not a fact from your inputs.';
        mark.textContent = segment.text;
        body.append(mark);
      } else {
        body.append(document.createTextNode(segment.text));
      }
    }
    card.append(body);
  } else {
    const body = document.createElement('p');
    body.className = 'card-body ph-no-capture';
    body.textContent = text;
    card.append(body);
  }

  if (note) {
    const noteEl = document.createElement('p');
    noteEl.className = noteIsError ? 'card-note error' : 'card-note';
    noteEl.textContent = note;
    card.append(noteEl);
  }
  $('cards').append(card);
}

// ---------- Coffee mug that fills while generating ----------

// Claude doesn't report progress, so the fill is an estimate: it eases toward 92% (most runs take
// 10-35 seconds), names the step it's likely on, and tops off at 100% when the prep arrives.
const MUG_DEPTH = 92; // inside height of the cup in the drawing, from the rim (y=78) to the bottom (y=170)
const MUG_BOTTOM = 170;
const PROGRESS_STEPS = [
  [0, 'Reading your profile and their background...'],
  [25, 'Finding the real overlap between you...'],
  [50, 'Writing your outreach email and questions...'],
  [72, 'Shaping your intros in your tone...'],
  [88, 'Almost done, checking the facts...'],
];
let progressTimer = null;

function setProgress(percent) {
  const value = Math.round(percent);
  $('mug-liquid').style.transform = `translateY(${-(MUG_DEPTH * value) / 100}px)`;
  // The pour reaches down to the coffee's surface and stops once the cup is full.
  for (const line of document.querySelectorAll('.pour-line')) line.setAttribute('y2', String(MUG_BOTTOM - (MUG_DEPTH * value) / 100 + 2));
  $('mug-stream').classList.toggle('off', value >= 100);
  $('mug-loader').setAttribute('aria-valuenow', String(value));
  $('mug-percent').textContent = `${value}%`;
  $('mug-steam').classList.toggle('on', value >= 100);
  const step = PROGRESS_STEPS.filter(([at]) => value >= at).pop();
  if (step) $('mug-step').textContent = value >= 100 ? 'Your prep is ready.' : step[1];
}

let resultsWereShowing = false;
function startProgress() {
  const startedAt = Date.now();
  resultsWereShowing = !$('results').hidden;
  $('results').hidden = true;
  $('output-placeholder').hidden = true;
  $('brewing').hidden = false;
  setProgress(0);
  // On narrow screens the panel sits below the form, so bring it into view.
  if (window.innerWidth < 1100) $('brewing').scrollIntoView({ behavior: 'smooth', block: 'start' });
  clearInterval(progressTimer);
  progressTimer = setInterval(() => setProgress(92 * (1 - Math.exp(-(Date.now() - startedAt) / 12000))), 200);
}

function stopProgress() {
  clearInterval(progressTimer);
  const succeeded = !$('results').hidden;
  // Keep the results hidden for a moment so the full mug shows, then swap it for the prep.
  $('results').hidden = true;
  setProgress(succeeded ? 100 : 0);
  setTimeout(() => {
    $('brewing').hidden = true;
    if (succeeded || resultsWereShowing) $('results').hidden = false;
    else $('output-placeholder').hidden = false;
  }, succeeded ? 700 : 0);
}

$('contact-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!stepOneValid()) {
    setMessage($('generate-message'), "Add the person's name, role, and company first.", true);
    return;
  }
  // Re-read the profile in case it was set up in another tab, keeping the resume picked here.
  const picked = $('resume-select').value;
  renderResumeSelect(loadProfile());
  if (picked && profile.resumes.some((r) => r.id === picked)) $('resume-select').value = picked;
  const gaps = profileGaps(profile);
  if (gaps.length) {
    setMessage($('generate-message'), `Add ${gaps.join(' and ')} on Your Profile first.`, true);
    $('profile-warning').scrollIntoView({ behavior: 'smooth', block: 'center' });
    track('prep blocked', { missing_resume: !profile.resumes.length, missing_personal_info: gaps.length > (profile.resumes.length ? 0 : 1) });
    return;
  }
  if (toneItems().length > maxTones) {
    setMessage($('generate-message'), `Pick up to ${maxTones} tones.`, true);
    $('tone').focus();
    return;
  }
  const button = $('generate');
  button.disabled = true;
  button.classList.add('is-loading');
  setMessage($('generate-message'), '');
  startProgress();
  const startedAt = Date.now();
  const usedTheirLinkedin = Boolean($('their-linkedin-text').value.trim());
  try {
    // Your profile lives in this browser, so the chosen resume and profile text go with the request.
    const fresh = loadProfile();
    const resume = fresh.resumes.find((r) => r.id === $('resume-select').value) || fresh.resumes[0];
    if (!resume) throw new Error('Add a resume to your profile first.');
    const fields = Object.fromEntries(new FormData(event.target));
    delete fields.resumeId;
    const result = await api('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...fields,
        resumeText: resume.text,
        personalStories: fresh.personalStories,
        myLinkedinText: fresh.linkedinText,
        targetRoles: fresh.targetRoles,
        careerGoal: fresh.careerGoal,
      }),
    });
    // Remember the chosen resume so it's selected next time.
    if (fresh.activeResumeId !== resume.id) {
      fresh.activeResumeId = resume.id;
      try { saveProfile(fresh); } catch { /* not critical */ }
    }
    $('overlap').textContent = result.overlap_assessment;
    $('cards').replaceChildren();
    $('result-tabs').replaceChildren();
    addCard({
      title: 'Outreach Email',
      tab: 'Email',
      text: result.outreach_email,
      note: result.email_over_limit
        ? `${result.email_words} words, which is over the 120-word limit. Trim before sending.`
        : `${result.email_words} words`,
      noteIsError: result.email_over_limit,
    });
    addCard({ title: '5 Questions to Ask', tab: 'Questions', list: result.questions });
    const legendFor = (segments) => {
      const count = segments.filter((s) => s.added).length;
      const base = `Tone: ${result.tone}. `;
      return count
        ? `${base}Highlighted text was added for tone or flow. It isn't a fact from your resume, stories, or LinkedIn. The AI labels these, so give it a quick read.`
        : `${base}No added phrases were flagged. The AI labels these, so give it a quick read.`;
    };
    addCard({ title: 'Tell Me About Yourself: 1 Minute', tab: '1-Min Intro', segments: result.tmay_1min, legend: legendFor(result.tmay_1min) });
    addCard({ title: 'Tell Me About Yourself: 2 Minutes', tab: '2-Min Intro', segments: result.tmay_2min, legend: legendFor(result.tmay_2min) });
    selectTab(0);
    $('results').hidden = false;
    $('output-placeholder').hidden = true;
    showTrackerCta();
    setMessage($('generate-message'), '');
    track('prep generated', {
      duration_ms: Date.now() - startedAt,
      resume_count: profile.resumes.length,
      used_their_linkedin_pdf: usedTheirLinkedin,
      email_words: result.email_words,
      email_over_limit: result.email_over_limit,
      tone_kind: result.tone_kind,
      added_phrases_1min: result.tmay_1min.filter((s) => s.added).length,
      added_phrases_2min: result.tmay_2min.filter((s) => s.added).length,
    });
    $('results').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    if (err.body && err.body.tone_feedback) {
      track('tone pushed back', {});
      showToneFeedback(err.body.tone_feedback);
      setMessage($('generate-message'), 'Pick a different tone to continue. Nothing was generated.', true);
      return;
    }
    track('prep generation failed', { duration_ms: Date.now() - startedAt });
    setMessage($('generate-message'), err.message, true);
  } finally {
    button.disabled = false;
    button.classList.remove('is-loading');
    stopProgress();
  }
});

// ---------- Coffee chat tracker ----------

// Arriving from the tracker (/?chat=<id>) fills in that person's details.
function prefillFromTracker(chatId) {
  try {
    const chat = loadChats().find((c) => c.id === chatId);
    if (!chat) return;
    const f = $('contact-form');
    f.elements.name.value = chat.name;
    f.elements.role.value = chat.role || '';
    f.elements.company.value = chat.company || '';
    f.elements.connection.value = chat.howConnected || '';
    f.elements.notes.value = chat.notes || '';
    $('their-linkedin-url').value = chat.linkedinUrl || '';
    $('their-linkedin-url').dispatchEvent(new Event('input'));
    $('chat-id').value = chat.id;
    $('from-tracker').textContent = `Prepping for ${chat.name} from your coffee chat tracker. Check the details below, then generate.`;
    $('from-tracker').hidden = false;
  } catch {
    // The form still works if the tracker can't be read.
  }
}

// After generating, offer to save this person to the tracker (or link to them if already there).
function showTrackerCta() {
  const inTracker = Boolean($('chat-id').value);
  $('tracker-cta-text').textContent = inTracker
    ? 'This person is in your coffee chat tracker. Update their status or notes there after your chat.'
    : 'Keep track of this person: save them to your coffee chat tracker.';
  $('add-to-tracker').hidden = inTracker;
  $('open-in-tracker').hidden = !inTracker;
  if (inTracker) $('open-in-tracker').href = `/chats?open=${encodeURIComponent($('chat-id').value)}`;
  $('tracker-cta').hidden = false;
}

$('add-to-tracker').addEventListener('click', () => {
  const f = $('contact-form');
  const button = $('add-to-tracker');
  button.disabled = true;
  try {
    const chats = loadChats();
    if (chats.length >= MAX_CHATS) throw new Error('Your tracker is full (1,000 people). Delete some to add more.');
    const chat = buildChat({
      name: f.elements.name.value,
      role: f.elements.role.value,
      company: f.elements.company.value,
      linkedinUrl: $('their-linkedin-url').value,
      howConnected: f.elements.connection.value,
      notes: f.elements.notes.value,
      status: 'To reach out',
    });
    saveChats([...chats, chat]);
    $('chat-id').value = chat.id;
    track('chat added', { status: 'To reach out', from: 'prep page' });
    showTrackerCta();
    $('tracker-cta-text').textContent = `Added ${chat.name} to your tracker. Add the date you reached out there, and Hire Grounds will recommend when to follow up.`;
  } catch (err) {
    $('tracker-cta-text').textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

// ---------- Tracker summary: counts and who's up next ----------

function renderTrackerSummary() {
  let chats = [];
  try { chats = loadChats(); } catch { /* the page still works without the tracker */ }

  const upcoming = chats.filter(isUpcoming).sort((a, b) => a.nextChatDate.localeCompare(b.nextChatDate));
  const followUps = chats.filter((c) => !isUpcoming(c) && needsFollowUp(c));
  const reconnects = chats.filter(needsReconnect);
  const next = [
    ...reconnects.map((c) => [c, 'Time to reconnect']),
    ...upcoming.filter((c) => !needsReconnect(c)).map((c) => [c, c.nextChatDate ? `Chat ${dayLabel(c.nextChatDate)}` : 'Scheduled']),
    ...followUps.filter((c) => !needsReconnect(c)).map((c) => [c, 'Follow-up due']),
  ].slice(0, 4);
  $('up-next').hidden = !next.length;
  $('up-next-list').replaceChildren(...next.map(([c, when]) => {
    const li = document.createElement('li');
    const who = document.createElement('span');
    who.className = 'up-next-who';
    who.textContent = [c.name, c.company].filter(Boolean).join(' · ');
    const meta = document.createElement('span');
    meta.className = 'up-next-when';
    meta.textContent = when;
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = `/?chat=${encodeURIComponent(c.id)}`;
    link.textContent = 'Prep';
    li.append(who, meta, link);
    return li;
  }));
}

// ---------- Start ----------

// Prep opens for everyone. Without a resume and personal info, it shows a warning and won't generate.
// Your profile is read from this browser.
importLocalDataOnce().then(() => {
  renderResumeSelect(loadProfile());
  renderTrackerSummary();
  const chatId = new URLSearchParams(location.search).get('chat');
  if (chatId) prefillFromTracker(chatId);
});

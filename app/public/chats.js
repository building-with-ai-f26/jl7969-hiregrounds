// Coffee chat tracker page: people you've met or plan to meet.
let chats = [];
let statuses = [];
let editingChatId = null; // person being edited, or null when adding

const slug = (status) => status.toLowerCase().replace(/[^a-z]+/g, '-');

function render() {
  $('stat-upcoming').textContent = chats.filter(isUpcoming).length;
  $('stat-followups').textContent = chats.filter(needsFollowUp).length;
  $('stat-completed').textContent = chats.filter(hasMet).length;

  const query = $('search').value.trim().toLowerCase();
  const status = $('status-filter').value;
  const visible = chats.filter((c) => (!status || c.status === status) &&
    (!query || [c.name, c.company, c.role, c.notes, c.howConnected, c.email].join(' ').toLowerCase().includes(query)));

  // Each person appears once, in the first group that fits.
  const reconnects = visible.filter(needsReconnect).sort((a, b) => a.reconnectDate.localeCompare(b.reconnectDate));
  const others = visible.filter((c) => !needsReconnect(c));
  const upcoming = others.filter(isUpcoming).sort((a, b) => (a.nextChatDate || '9999').localeCompare(b.nextChatDate || '9999'));
  const followUps = others.filter((c) => !isUpcoming(c) && needsFollowUp(c))
    .sort((a, b) => (followUpDue(a) || '9999').localeCompare(followUpDue(b) || '9999'));
  const rest = others.filter((c) => !isUpcoming(c) && !needsFollowUp(c))
    .sort((a, b) => (b.lastChatDate || b.updatedAt).localeCompare(a.lastChatDate || a.updatedAt));

  const groups = [
    ...(reconnects.length ? [['Time to Reconnect', reconnects, '']] : []),
    ['Upcoming Chats', upcoming, 'No upcoming chats scheduled.'],
    ['Needs Follow-Up', followUps, 'No follow-ups due.'],
    ['Everyone Else', rest, chats.length ? 'Nobody else here.' : 'No one yet. Click "Add a person" to start your tracker.'],
  ];
  $('chat-groups').replaceChildren(...groups
    .filter(([title, list]) => list.length || title === 'Everyone Else' || !(query || status))
    .map(([title, list, empty]) => group(title, list, empty)));
}

function group(title, list, emptyText) {
  const section = document.createElement('section');
  section.className = 'chat-group';
  const heading = document.createElement('h2');
  heading.className = 'group-title';
  heading.textContent = `${title} `;
  const count = document.createElement('span');
  count.className = 'group-count';
  count.textContent = list.length;
  heading.append(count);
  section.append(heading);
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = emptyText;
    section.append(empty);
  }
  for (const chat of list) section.append(chatCard(chat));
  return section;
}

function chatCard(chat) {
  const card = document.createElement('article');
  card.className = 'chat-card ph-no-capture';

  const top = document.createElement('div');
  top.className = 'chat-top';
  const who = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'chat-name';
  name.textContent = chat.name;
  const links = [];
  if (chat.email) {
    const mail = document.createElement('a');
    mail.className = 'contact-link';
    mail.href = `mailto:${chat.email}`;
    mail.textContent = 'Email';
    links.push(mail);
  }
  const href = chat.linkedinUrl ? linkedinHref(chat.linkedinUrl) : '';
  if (href) {
    const li = document.createElement('a');
    li.className = 'contact-link';
    li.href = href;
    li.target = '_blank';
    li.rel = 'noopener noreferrer';
    li.textContent = 'LinkedIn';
    links.push(li);
  }
  if (links.length) name.append(...links);
  const job = document.createElement('div');
  job.className = 'chat-job';
  job.textContent = [chat.role, chat.company].filter(Boolean).join(' · ') || 'Role and company not added';
  who.append(name, job);
  const badge = document.createElement('span');
  badge.className = `status-badge status-${slug(chat.status)}`;
  badge.textContent = chat.status;
  top.append(who, badge);
  card.append(top);

  const facts = [];
  if (chat.reachedOutDate) facts.push(['Reached out', dayLabel(chat.reachedOutDate)]);
  if (chat.nextChatDate && chat.nextChatDate >= todayKey()) facts.push(['Next chat', dayLabel(chat.nextChatDate) + (chat.nextChatDate === todayKey() ? ' (today)' : '')]);
  if (chat.lastChatDate) facts.push(['Last chat', dayLabel(chat.lastChatDate)]);
  const due = followUpDue(chat);
  if (due) {
    const late = due < todayKey() && chat.status !== 'Completed' ? ' (overdue)' : '';
    facts.push(['Follow up by', dayLabel(due) + late]);
  }
  if (chat.howConnected) facts.push(['Connected via', chat.howConnected]);
  facts.push(['Thank-you', chat.thankYouSent ? (chat.thankYouSentDate ? `Sent ${dayLabel(chat.thankYouSentDate)}` : 'Sent') : 'Not yet']);
  if (chat.reconnectDate) {
    const when = dayLabel(chat.reconnectDate) + (needsReconnect(chat) ? ' (due)' : '');
    facts.push(['Reconnect', chat.reconnectTopic ? `${when}, about ${chat.reconnectTopic}` : when]);
  }
  const dl = document.createElement('dl');
  dl.className = 'chat-facts';
  for (const [label, value] of facts) {
    const wrap = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    wrap.append(dt, dd);
    dl.append(wrap);
  }
  card.append(dl);

  if (chat.notes) {
    const notes = document.createElement('p');
    notes.className = 'chat-notes';
    notes.textContent = chat.notes;
    card.append(notes);
  }

  const actions = document.createElement('div');
  actions.className = 'chat-actions';
  const main = document.createElement('div');
  main.className = 'chat-actions-main';
  const manage = document.createElement('div');
  manage.className = 'chat-actions-manage';
  // After the chat, the thank-you is the main action until it's sent; before it, prepping is.
  const thankYouFirst = hasMet(chat) && !chat.thankYouSent;
  const prep = document.createElement('a');
  prep.className = `button ${thankYouFirst ? 'secondary' : 'primary'} small-link`;
  prep.href = `/?chat=${encodeURIComponent(chat.id)}`;
  prep.textContent = 'Prep for this chat';
  prep.addEventListener('click', () => track('prep from tracker', {}));
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'small edit-button';
  edit.textContent = 'Edit details';
  edit.addEventListener('click', () => openChatEditor(chat));
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'secondary small danger';
  del.textContent = 'Delete';
  del.addEventListener('click', () => deleteChat(chat));
  let ty = null;
  if (hasMet(chat) || chat.thankYouSent) {
    ty = document.createElement('button');
    ty.type = 'button';
    ty.className = chat.thankYouSent ? 'secondary small' : 'small';
    ty.textContent = chat.thankYouSent ? 'Rewrite thank-you' : 'Generate thank-you email';
    ty.addEventListener('click', () => openThankYou(chat));
  }
  if (thankYouFirst) main.append(ty, prep);
  else main.append(prep, ...(ty ? [ty] : []));
  if (chat.reconnectDate) {
    if (needsReconnect(chat)) {
      const done = document.createElement('button');
      done.type = 'button';
      done.className = 'small';
      done.textContent = 'Done reconnecting';
      done.addEventListener('click', () => markReconnected(chat));
      main.append(done);
    } else {
      const cal = document.createElement('button');
      cal.type = 'button';
      cal.className = 'secondary small';
      cal.textContent = 'Add reminder to calendar';
      cal.addEventListener('click', () => { downloadReminder(chat); track('reconnect reminder downloaded', {}); });
      main.append(cal);
    }
  }
  manage.append(edit, del);
  actions.append(main, manage);
  card.append(actions);
  return card;
}

// ---------- Editor ----------

// Last contact (the later of "Reached out" and "Last chat") -> follow-up date 3 months later.
// It fills "Follow up by" unless the person typed their own date.
let lastRecommended = '';
const lastContactInEditor = () => [$('chat-reached-out').value, $('chat-last-chat').value].filter(Boolean).sort().pop() || '';
function updateFollowUpHint() {
  const rec = recommendedFollowUp(lastContactInEditor());
  $('follow-up-hint').textContent = rec
    ? `Default: ${dayLabel(rec)}, ${FOLLOW_UP_MONTHS} months after last contact.`
    : `Defaults to ${FOLLOW_UP_MONTHS} months after your last contact date.`;
}
function onContactDateChange() {
  const rec = recommendedFollowUp(lastContactInEditor());
  const followUp = $('chat-follow-up');
  if (!followUp.value || followUp.value === lastRecommended) followUp.value = rec;
  lastRecommended = rec;
  updateFollowUpHint();
}
$('chat-reached-out').addEventListener('input', onContactDateChange);
$('chat-last-chat').addEventListener('input', onContactDateChange);
// Marking someone "Reached out" with no date fills in today.
$('chat-status').addEventListener('change', () => {
  if ($('chat-status').value === 'Reached out' && !$('chat-reached-out').value) {
    $('chat-reached-out').value = todayKey();
    $('chat-reached-out').dispatchEvent(new Event('input'));
  }
});

function openChatEditor(chat = null) {
  editingChatId = chat ? chat.id : null;
  const form = $('chat-editor');
  form.reset();
  $('chat-editor-title').textContent = chat ? `Edit ${chat.name}` : 'Add a Person';
  if (chat) {
    for (const key of ['name', 'role', 'company', 'email', 'linkedinUrl', 'status', 'reachedOutDate', 'lastChatDate', 'followUpDate', 'howConnected', 'notes']) {
      form.elements[key].value = chat[key] || '';
    }
    form.elements.thankYouSent.checked = Boolean(chat.thankYouSent);
  }
  lastRecommended = recommendedFollowUp(lastContactInEditor());
  updateFollowUpHint();
  setMessage($('chat-editor-message'), '');
  form.hidden = false;
  $('add-chat').hidden = true;
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('chat-name').focus({ preventScroll: true });
}

function closeChatEditor() {
  editingChatId = null;
  $('chat-editor').hidden = true;
  $('add-chat').hidden = false;
}

$('add-chat').addEventListener('click', () => openChatEditor());
$('chat-cancel').addEventListener('click', closeChatEditor);

// "Save and generate thank-you email": saves the form, then opens the thank-you questions for this person.
let thankYouAfterSave = false;
$('chat-save-thank-you').addEventListener('click', () => {
  thankYouAfterSave = true;
  $('chat-editor').requestSubmit();
});

$('chat-editor').addEventListener('submit', async (event) => {
  event.preventDefault();
  const openThankYouAfter = thankYouAfterSave;
  thankYouAfterSave = false;
  const form = event.target;
  const body = Object.fromEntries(new FormData(form));
  body.thankYouSent = form.elements.thankYouSent.checked;
  try {
    const wasEditing = Boolean(editingChatId);
    const current = loadChats();
    let saved;
    if (wasEditing) {
      const index = current.findIndex((c) => c.id === editingChatId);
      if (index < 0) throw new Error('That person is no longer in your tracker. Refresh the page.');
      saved = buildChat(body, current[index]);
      current[index] = saved;
    } else {
      if (current.length >= MAX_CHATS) throw new Error('Your tracker is full (1,000 people). Delete some to add more.');
      saved = buildChat(body);
      current.push(saved);
    }
    chats = saveChats(current);
    track(wasEditing ? 'chat updated' : 'chat added', { status: saved.status, has_email: Boolean(saved.email), has_linkedin: Boolean(saved.linkedinUrl) });
    closeChatEditor();
    render();
    setMessage($('chats-message'), wasEditing ? 'Saved.' : `Added ${saved.name}.`);
    if (openThankYouAfter) openThankYou(saved);
  } catch (err) {
    setMessage($('chat-editor-message'), err.message, true);
  }
});

// ---------- Thank-you email ----------

let thankYouChat = null;
let thankYouDraft = null;

function openThankYou(chat) {
  thankYouChat = chat;
  thankYouDraft = null;
  const form = $('thank-you-form');
  form.reset();
  const saved = chat.thankYouAnswers || {};
  form.elements.resonated.value = saved.resonated || '';
  form.elements.gaveDetails.value = saved.gaveDetails || '';
  form.elements.nextStep.value = saved.nextStep || '';
  for (const box of form.querySelectorAll('input[name="gave"]')) box.checked = (saved.gave || []).includes(box.value);
  $('thank-you-title').textContent = `Thank-You Email for ${chat.name}`;
  $('ty-result').hidden = true;
  setMessage($('ty-message'), '');
  $('thank-you').showModal();
  $('ty-resonated').focus();
  track('thank-you opened', {});
}

$('thank-you-close').addEventListener('click', () => $('thank-you').close());

$('thank-you-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const answers = {
    resonated: form.elements.resonated.value.trim(),
    gave: [...form.querySelectorAll('input[name="gave"]:checked')].map((b) => b.value),
    gaveDetails: form.elements.gaveDetails.value.trim(),
    nextStep: form.elements.nextStep.value.trim(),
  };
  if (!answers.resonated) {
    setMessage($('ty-message'), 'Add one specific thing that resonated, so the email can mention it.', true);
    $('ty-resonated').focus();
    return;
  }
  const profile = loadProfile();
  const resume = profile.resumes.find((r) => r.id === profile.activeResumeId) || profile.resumes[0];
  if (!resume) {
    setMessage($('ty-message'), 'Add a resume on Your Profile first, so the email can be signed with your name.', true);
    return;
  }
  const button = $('ty-generate');
  button.disabled = true;
  button.classList.add('is-loading');
  setMessage($('ty-message'), '');
  $('ty-progress').hidden = false;
  const startedAt = Date.now();
  const timer = setInterval(() => {
    $('ty-progress-fill').style.width = `${Math.round(92 * (1 - Math.exp(-(Date.now() - startedAt) / 8000)))}%`;
  }, 200);
  try {
    const chat = thankYouChat;
    const result = await api('/api/thank-you', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...answers,
        name: chat.name, role: chat.role, company: chat.company, notes: chat.notes,
        resumeText: resume.text, targetRoles: profile.targetRoles, careerGoal: profile.careerGoal,
      }),
    });
    thankYouDraft = { ...result, answers };
    const body = $('ty-email');
    body.replaceChildren(document.createTextNode(`Subject: ${result.subject}\n\n`));
    for (const segment of result.email) {
      if (segment.added) {
        const mark = document.createElement('mark');
        mark.className = 'tone-added';
        mark.textContent = segment.text;
        body.append(mark);
      } else {
        body.append(document.createTextNode(segment.text));
      }
    }
    $('ty-words').textContent = result.email_over_limit
      ? `${result.email_words} words, which is over the 120-word limit. Trim before sending.`
      : `${result.email_words} words`;
    $('ty-words').className = result.email_over_limit ? 'card-note error' : 'card-note';
    const reconnectOn = reconnectDateFrom(todayKey());
    $('ty-reconnect-text').textContent = `${dayLabel(reconnectOn)}, about ${result.follow_up_topic}. ${result.follow_up_idea}`;
    $('ty-result').hidden = false;
    $('ty-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    track('thank-you drafted', { duration_ms: Date.now() - startedAt, gave_count: answers.gave.length, has_next_step: Boolean(answers.nextStep) });
  } catch (err) {
    setMessage($('ty-message'), err.message, true);
  } finally {
    clearInterval(timer);
    $('ty-progress').hidden = true;
    button.disabled = false;
    button.classList.remove('is-loading');
  }
});

$('ty-copy').addEventListener('click', async () => {
  const copy = $('ty-copy');
  try {
    await navigator.clipboard.writeText($('ty-email').textContent);
    copy.textContent = 'Copied';
    track('output copied', { section: 'Thank-you email' });
  } catch {
    copy.textContent = 'Copy failed';
  }
  setTimeout(() => { copy.textContent = 'Copy'; }, 1500);
});

// Saves the answers, marks the thank-you sent, and schedules the reconnect reminder about 12 weeks out.
$('ty-mark-sent').addEventListener('click', () => {
  if (!thankYouChat || !thankYouDraft) return;
  try {
    const current = loadChats();
    const index = current.findIndex((c) => c.id === thankYouChat.id);
    if (index < 0) throw new Error('That person is no longer in your tracker. Refresh the page.');
    const today = todayKey();
    current[index] = {
      ...current[index],
      thankYouSent: true,
      thankYouSentDate: today,
      thankYouAnswers: thankYouDraft.answers,
      reconnectDate: reconnectDateFrom(today),
      reconnectTopic: String(thankYouDraft.follow_up_topic || '').slice(0, 200),
      reconnectIdea: String(thankYouDraft.follow_up_idea || '').slice(0, 400),
      reconnectedDate: '',
      lastChatDate: current[index].lastChatDate || today,
      status: current[index].status === 'Follow-up needed' ? current[index].status : 'Completed',
      updatedAt: new Date().toISOString(),
    };
    chats = saveChats(current);
    $('thank-you').close();
    render();
    setMessage($('chats-message'), `Marked the thank-you to ${current[index].name} as sent. You'll see a reminder here on ${dayLabel(current[index].reconnectDate)}; use "Add reminder to calendar" to get one in your calendar too.`);
    track('thank-you marked sent', {});
  } catch (err) {
    setMessage($('ty-message'), err.message, true);
  }
});

function markReconnected(chat) {
  const current = loadChats();
  const index = current.findIndex((c) => c.id === chat.id);
  if (index < 0) return;
  current[index] = { ...current[index], reconnectDate: '', reconnectedDate: todayKey(), updatedAt: new Date().toISOString() };
  chats = saveChats(current);
  render();
  setMessage($('chats-message'), `Nice, you reconnected with ${chat.name}.`);
  track('reconnect done', {});
}

function deleteChat(chat) {
  if (!window.confirm(`Delete ${chat.name} from your tracker? This can't be undone.`)) return;
  try {
    chats = saveChats(loadChats().filter((c) => c.id !== chat.id));
    track('chat deleted', {});
    render();
    setMessage($('chats-message'), `Deleted ${chat.name}.`);
  } catch (err) {
    setMessage($('chats-message'), err.message, true);
  }
}

$('search').addEventListener('input', render);
$('status-filter').addEventListener('change', render);

// ---------- Start ----------

// The tracker is read from this browser.
importLocalDataOnce().then((imported) => {
  chats = loadChats();
  statuses = CHAT_STATUSES;
  $('status-filter').append(...statuses.map((s) => new Option(s, s)));
  $('chat-status').replaceChildren(...statuses.map((s) => new Option(s, s)));
  render();
  if (imported && imported.chats) setMessage($('chats-message'), `Moved ${imported.chats} saved ${imported.chats === 1 ? 'person' : 'people'} into this browser.`);
  // Arriving from the prep page's "Open in your tracker" opens that person.
  const openId = new URLSearchParams(location.search).get('open');
  const chat = openId && chats.find((c) => c.id === openId);
  if (chat) openChatEditor(chat);
});

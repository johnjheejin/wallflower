document.addEventListener('DOMContentLoaded', async () => {
  const slug = param('s');
  let ev;
  try { ev = slug && await getEvent(slug); }
  catch { $('#title').textContent = 'Let’s reconnect.'; $('#sub').textContent = 'Check your connection, then refresh to load the wall.'; $('#empty').hidden = true; return; }
  if (!ev) { $('#title').textContent = 'This wall isn’t here.'; $('#sub').textContent = 'Check your invite link, or create a new wall from the homepage.'; $('#empty').hidden = true; return; }
  document.title = ev.name + ' · Wallflower'; $('#title').textContent = ev.name;
  $('#qr-panel').hidden = false;
  if (param('joined')) $('#joined').hidden = false;
  const joinUrl = new URL('join.html?s=' + encodeURIComponent(slug), location.href).href;
  const shownUrl = joinUrl.replace(/^https?:\/\//, '');
  const cut = shownUrl.indexOf('join.html');
  $('#joinurl').replaceChildren(...(cut > 0 ? [shownUrl.slice(0, cut), document.createElement('wbr'), shownUrl.slice(cut)] : [shownUrl]));
  $('#joinbtn').href = joinUrl;
  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(joinUrl); toast('Invite link copied. Pass it on.'); }
    catch { toast('Copy this invite: ' + joinUrl); }
  };
  try { new QRCode($('#qr'), { text: joinUrl, width: 480, height: 480, correctLevel: QRCode.CorrectLevel.M }); }
  catch { $('#qr').textContent = 'Use the join button below'; }
  $('#present').onclick = async () => {
    const enabled = !document.body.classList.contains('presentation');
    if (enabled) { $('#search').value = ''; $('#search').dispatchEvent(new Event('input')); }
    document.body.classList.toggle('presentation', enabled);
    $('#present').setAttribute('aria-pressed', String(enabled));
    $('#present').textContent = enabled ? 'Exit presentation ↙' : 'Present ↗';
    try { if (enabled && !document.fullscreenElement) await document.documentElement.requestFullscreen(); else if (!enabled && document.fullscreenElement) await document.exitFullscreen(); } catch { /* Presentation layout works without fullscreen. */ }
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) { document.body.classList.remove('presentation'); $('#present').setAttribute('aria-pressed', 'false'); $('#present').textContent = 'Present ↗'; }
  });
  const people = new Map();
  const filterPeople = () => {
    const q = $('#search').value.trim().toLocaleLowerCase(); let matches = 0;
    for (const card of $('#grid').children) {
      const person = people.get(card.dataset.id);
      const match = ((person.name || '') + ' ' + (person.intro || '')).toLocaleLowerCase().includes(q);
      card.hidden = !match; if (match) matches++;
    }
    $('#no-results').hidden = !people.size || matches > 0;
  };
  $('#search').addEventListener('input', filterPeople);
  const render = (p, isNew = false) => {
    if (people.has(p.id)) return;
    people.set(p.id, p);
    $('#grid').insertAdjacentHTML('afterbegin', personCard(p, isNew));
    $('#count').textContent = people.size; $('#empty').hidden = true;
    $('.count-block span').innerHTML = (people.size === 1 ? 'person.' : 'people.') + '<br>Endless possibilities.';
    if (isNew) { $('#activity').textContent = p.name + ' just joined. Say hello!'; toast(p.name + ' just joined the room ↗'); }
    filterPeople();
  };
  let syncing = false;
  const sync = async () => {
    if (syncing) return; syncing = true;
    try {
      const { data, error } = await sb.from('attendees').select('*').eq('event_id', ev.id).order('created_at', { ascending: true });
      if (error) throw error;
      data.forEach(p => render(p));
    } catch { $('#activity').textContent = 'Having trouble loading people. Retrying automatically…'; }
    finally { syncing = false; }
  };
  const channel = sb.channel('wall-' + ev.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'attendees', filter: 'event_id=eq.' + ev.id }, payload => render(payload.new, true))
    .subscribe(status => {
      const live = status === 'SUBSCRIBED';
      $('#connection').classList.toggle('offline', !live);
      $('#connection-text').textContent = live ? 'Live updates' : 'Reconnecting';
      if (live) sync();
    });
  await sync();
  const refresh = setInterval(sync, 15000);
  const onVisible = () => { if (!document.hidden) sync(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pagehide', () => { clearInterval(refresh); sb.removeChannel(channel); document.removeEventListener('visibilitychange', onVisible); }, { once: true });
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
});

document.addEventListener('DOMContentLoaded', async () => {
  const slug = param('s');
  let ev;
  try { ev = slug && await getEvent(slug); }
  catch { $('#title').textContent = 'Connection interrupted'; $('#err').textContent = 'Please refresh to try again.'; return; }
  if (!ev) { $('#title').textContent = 'Event not found'; $('#err').textContent = 'Check your invite link, or ask your host for the QR.'; return; }
  $('#title').textContent = ev.name;
  document.title = 'Join ' + ev.name + ' · Wallflower';
  $('#go').disabled = false;
  $('#join').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#name').value.trim();
    if (!name) { $('#name').setCustomValidity('Please enter your name.'); $('#name').reportValidity(); return; }
    $('#name').setCustomValidity('');
    let link;
    try { link = normalizeLink($('#link').value); }
    catch { $('#err').textContent = 'That link doesn’t look quite right. Try a website address or @handle.'; $('#link').focus(); return; }
    if (link && link.length > 300) { $('#err').textContent = 'That link is too long. Use a shorter profile URL (300 characters maximum).'; $('#link').focus(); return; }
    $('#go').disabled = true; $('#go').textContent = 'Making your entrance…'; $('#err').textContent = '';
    try {
      const row = { event_id: ev.id, name, link, intro: $('#intro').value.trim() || null };
      const { error } = await sb.from('attendees').insert(row);
      if (error) throw error;
      $('#your-card').innerHTML = personCard(row, true);
      $('#view-wall').href = 'e.html?s=' + encodeURIComponent(slug) + '&joined=1';
      $('#join').hidden = true; $('#success').hidden = false;
      $('#success-title').focus();
    } catch {
      $('#err').textContent = 'Couldn’t join just yet. Check your connection and try again.';
      $('#go').disabled = false; $('#go').textContent = 'Put me on the wall ↗';
    }
  });
  $('#name').addEventListener('input', () => $('#name').setCustomValidity(''));
});

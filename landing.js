document.addEventListener('DOMContentLoaded', async () => {
  $('#create').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#name').value.trim();
    if (!name) return;
    $('#go').disabled = true; $('#go').textContent = 'Creating…'; $('#err').textContent = '';
    try {
      const slug = slugify(name);
      const { error } = await sb.from('events').insert({ slug, name });
      if (error) throw error;
      location.href = 'e.html?s=' + encodeURIComponent(slug);
    } catch {
      $('#err').textContent = 'Couldn’t create your wall. Check your connection and try again.';
      $('#go').disabled = false; $('#go').textContent = 'Create a wall ↗';
    }
  });
  try {
    const ev = await getEvent('builder-day-seoul');
    if (!ev) return;
    const { data, count, error } = await sb.from('attendees').select('*', { count: 'exact' }).eq('event_id', ev.id).order('created_at', { ascending: false }).limit(4);
    if (error || !data.length) return;
    $('#preview-grid').innerHTML = data.map(p => personCard(p, false)).join('');
    $('#preview-empty').hidden = true;
    $('#preview-count').textContent = count + (count === 1 ? ' person.' : ' people.') + ' Endless possibilities.';
  } catch { /* Calls to action still work without a preview. */ }
});

const fmtRel = (iso) => {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

async function load() {
  document.getElementById('generated').textContent = 'loading…';
  const [status, digest] = await Promise.all([
    fetch('/api/status').then(r => r.json()),
    fetch('/api/digest').then(r => r.json()),
  ]);
  render(status, digest);
}

function render(status, digest) {
  document.getElementById('generated').textContent = `updated ${fmtRel(status.generated_at)}`;

  const counts = digest.counts || {};
  const c = document.getElementById('counts');
  c.innerHTML = '';
  for (const [label, n] of [
    ['Open jobs', counts.jobs_open ?? 0],
    ['Invoices outstanding', counts.invoices_outstanding ?? 0],
    ['Clients', counts.clients_total ?? 0],
    ['Drafts', counts.marketing_drafts ?? 0],
  ]) {
    const div = document.createElement('div');
    div.className = 'count-card';
    div.innerHTML = `<div class="n">${n}</div><div class="l">${label}</div>`;
    c.appendChild(div);
  }

  const lanes = { high: [], medium: [], low: [] };
  for (const n of status.needs) lanes[n.urgency]?.push(n);
  for (const k of ['high', 'medium', 'low']) {
    const ul = document.getElementById(`lane-${k}`);
    const countEl = document.getElementById(`count-${k}`);
    ul.innerHTML = '';
    countEl.textContent = lanes[k].length;
    if (!lanes[k].length) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = k === 'high' ? 'Nothing on fire.' : 'Nothing here.';
      ul.appendChild(empty);
      continue;
    }
    for (const item of lanes[k]) {
      const li = document.createElement('li');
      const tag = `<span class="tag">${item.domain}</span>`;
      const id = item.id ? `<span class="tag">${item.id}</span>` : '';
      const due = item.due ? `due ${item.due}` : '';
      const owner = item.owner ? `owner: ${item.owner}` : '';
      const amount = item.amount ? `£${item.amount}` : '';
      li.innerHTML = `
        <div class="action">${tag}${id}${escape(item.action)}</div>
        <div class="row">${[due, amount, owner].filter(Boolean).join(' · ')}</div>
      `;
      ul.appendChild(li);
    }
  }

  document.getElementById('digest').textContent = digest.markdown;
}

function escape(s) {
  return String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
}

document.getElementById('refresh').addEventListener('click', load);
load().catch(err => {
  document.getElementById('generated').textContent = 'error: ' + err.message;
});
setInterval(load, 60_000);

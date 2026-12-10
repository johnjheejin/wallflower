const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.WALLFLOWER;
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const param = (k) => new URLSearchParams(location.search).get(k);

function slugify(name) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "meet";
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeLink(raw) {
  const v = (raw || "").trim();
  if (!v) return null;
  if (/^@?[A-Za-z0-9_.-]{1,40}$/.test(v) && !v.includes(".")) return `https://x.com/${v.replace(/^@/, "")}`;
  if (/^[a-z][a-z\d+.-]*:/i.test(v) && !/^https?:\/\//i.test(v)) throw new Error('Invalid link');
  const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error('Invalid link');
  return url.href;
}

function platform(link) {
  if (!link) return null;
  try {
    const h = new URL(link).hostname.replace(/^www\./, "");
    if (h === 'linkedin.com' || h.endsWith('.linkedin.com')) return "LinkedIn";
    if (h === "x.com" || h === 'twitter.com') return "X";
    if (h === 'github.com') return "GitHub";
    if (h === 'instagram.com') return "Instagram";
    return h;
  } catch { return null; }
}

function personCard(p, isNew) {
  const initial = esc((Array.from((p.name || '').trim())[0] || '?').toUpperCase());
  const tone = Array.from(p.name || '').reduce((sum, c) => sum + c.codePointAt(0), 0) % 5;
  let link = null;
  try { if (p.link) link = normalizeLink(p.link); } catch { /* Ignore unsafe profile URLs from stored records. */ }
  const plat = platform(link);
  const inner = `<div class="avatar" data-tone="${tone}">${initial}</div>
    <div class="name">${esc(p.name)}</div>
    ${p.intro ? `<div class="intro">${esc(p.intro)}</div>` : ""}
    ${plat ? `<span class="tag">${esc(plat)} ↗</span>` : ""}`;
  const attrs = `class="person${isNew ? " new" : ""}" data-id="${esc(p.id || '')}"`;
  return link
    ? `<a ${attrs} href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(p.name)} — open ${esc(plat || 'profile')} in a new tab">${inner}</a>`
    : `<div ${attrs}>${inner}</div>`;
}

async function getEvent(slug) {
  const { data, error } = await sb.from("events").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}

function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement("div");
  t.className = "toast";
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

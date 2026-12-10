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
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

function platform(link) {
  if (!link) return null;
  try {
    const h = new URL(link).hostname.replace(/^www\./, "");
    if (h.includes("linkedin")) return "LinkedIn";
    if (h === "x.com" || h.includes("twitter")) return "X";
    if (h.includes("github")) return "GitHub";
    if (h.includes("instagram")) return "Instagram";
    return h;
  } catch { return null; }
}

function personCard(p, isNew) {
  const initial = esc((p.name || "?").trim().charAt(0).toUpperCase());
  const plat = platform(p.link);
  const inner = `<div class="avatar">${initial}</div>
    <div class="name">${esc(p.name)}</div>
    ${p.intro ? `<div class="intro">${esc(p.intro)}</div>` : ""}
    ${plat ? `<span class="tag">${esc(plat)} ↗</span>` : ""}`;
  return p.link
    ? `<a class="person${isNew ? " new" : ""}" href="${esc(p.link)}" target="_blank" rel="noopener">${inner}</a>`
    : `<div class="person${isNew ? " new" : ""}">${inner}</div>`;
}

async function getEvent(slug) {
  const { data, error } = await sb.from("events").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

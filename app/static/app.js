const $ = (selector) => document.querySelector(selector);
const paths = {
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  scan: '<path d="M8 3H4a1 1 0 0 0-1 1v4m13-5h4a1 1 0 0 1 1 1v4M3 16v4a1 1 0 0 0 1 1h4m13-5v4a1 1 0 0 1-1 1h-4"/><circle cx="12" cy="12" r="4"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  cost: '<circle cx="12" cy="12" r="9"/><path d="M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-8l1-8Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2m-3 10v2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  chat: '<path d="M20 5H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4l4 4 4-4h4a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z"/><path d="M7 10h10m-10 4h6"/>',
  crm: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M7 9h3v6H7zm7 1h3m-3 4h3"/>',
  phone: '<path d="m7 3 3 5-2 2c2 3 3 4 6 6l2-2 5 3-1 4C11 22 2 13 3 4l4-1Z"/>',
  spark: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/>',
  route: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M5 7v8a4 4 0 0 0 4 4h8M10 5h6a3 3 0 0 1 0 6h-5"/>',
  shield: '<path d="M12 22c4-2 8-5 8-11V5l-8-3-8 3v6c0 6 4 9 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  flask: '<path d="M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3M8 15h8"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  send: '<path d="m3 4 18 8-18 8 4-8-4-8Zm4 8h14"/>',
  repeat: '<path d="M4 10a8 8 0 1 1 2 9M4 4v6h6"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.route}</svg>`;
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const tracks = {
  contact_center: ["Contact Center", "cyan", "chat"],
  sales_c2a: ["Sales & C2A", "gold", "crm"],
  talent_intake: ["Talent OS", "green", "layers"],
};
const channels = { email: ["Email", "mail"], web_chat: ["Web chat", "chat"], crm_lead: ["CRM lead", "crm"] };
const labels = {
  AI_DRAFTED: "AI drafted", HUMAN_LOCKED: "Human locked", TRIAGED: "Triaged", NEW: "New", CLOSED: "Closed", thread_closed: "Stopped by conversation closure",
  ai: "AI draft", opt_out: "Opt-out", out_of_policy: "Outside policy", identity_review: "Identity review",
  human_lock: "AI blocked by human lock", injection: "Injection blocked", provider_failure: "Provider failure",
  received: "Event received", idempotency: "Idempotency verified", identity: "Identity reconciled",
  pre_gate: "Pre-gate completed", triage: "Triaged", draft: "Draft generation", finalize: "Run finalized",
};
const statusColors = { completed: "green", blocked: "amber", failed: "rose", escalated: "rose", interrupted: "amber", running: "violet", retrying: "amber" };
const badge = (label, color = "soft", glyph = "") => `<span class="badge" style="--accent:var(--${color})">${glyph ? icon(glyph) : ""}${esc(label)}</span>`;
const labelsForTrack = (key) => badge(...tracks[key]);
const channelBadge = (key) => badge(channels[key][0], "soft", channels[key][1]);
const statusBadge = (thread) => thread.human_locked ? badge("Human locked", "amber", "lock")
  : thread.status !== "CLOSED" && thread.run_status === "escalated" ? badge("Escalated", "rose") : badge(labels[thread.status] || thread.status);
const cost = (value) => value ? `$${value.toFixed(6)}` : "$0.00";
const humanize = (value) => labels[value] || value;
const clock = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
const fullClock = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
function time(value, full = false) {
  if (!value) return "";
  const date = new Date(value);
  return `<time datetime="${esc(value)}" title="${esc(fullClock.format(date))}">${esc((full ? fullClock : clock).format(date))}</time>`;
}
function avatar(thread) {
  const initials = thread.name.split(/\s+/).slice(0, 2).map((part) => [...part][0]).join("");
  return `<span class="avatar" style="--accent:var(--${tracks[thread.track][1]})" aria-hidden="true">${esc(initials)}</span>`;
}
const state = { threads: [], selected: null, detail: null, tab: "contact", run: null, metricValues: new Map(), labBusy: false };
let refreshTicket = 0;
let toastTimer;
function toast(message, failed = false) {
  const output = $("#toast");
  output.hidden = false;
  output.classList.toggle("error", failed);
  output.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { output.hidden = true; }, 3800);
}
async function api(url, body, includeStatus = false) {
  const response = await fetch(url, body === undefined ? undefined : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : data.detail?.[0]?.message;
    throw new Error(detail || `Request failed (HTTP ${response.status}).`);
  }
  return includeStatus ? { data, status: response.status } : data;
}
function instrument(key) {
  const drawings = {
    cost_usd: '<circle class="track" cx="32" cy="32" r="28"/><circle class="detail" cx="32" cy="32" r="23" stroke-dasharray="1 4"/><path class="track" d="M4 32h56M32 4v56"/><path d="m32 21 11 11-11 11-11-11z"/><circle cx="32" cy="32" r="3" fill="currentColor"/>',
    l0_percent: '<circle class="track" cx="32" cy="32" r="24" stroke-width="3"/><circle class="measure" cx="32" cy="32" r="24" pathLength="100" transform="rotate(-90 32 32)"/><circle class="detail" cx="32" cy="32" r="18" stroke-dasharray="1 4"/><path d="m34 22-9 12h7l-2 8 9-12h-7z"/>',
    duplicates: '<path class="track" d="M6 48h52M6 32h52M6 16h52"/><rect class="detail" x="13" y="13" width="29" height="32" rx="7"/><rect x="22" y="20" width="29" height="32" rx="7"/><path d="M28 36h17"/>',
    locked: '<path class="track" d="M32 4 57 18v28L32 60 7 46V18z"/><path class="detail" d="m32 10 19 11v22L32 54 13 43V21z"/><rect x="24" y="30" width="16" height="13" rx="3"/><path d="M28 30v-5a4 4 0 0 1 8 0v5m-4 5v3"/>',
  };
  return `<svg class="instrument" viewBox="0 0 64 64" aria-hidden="true">${drawings[key]}</svg>`;
}

function renderMetrics(stats) {
  const definitions = [
    ["cost_usd", "Simulated LLM cost", "cost", "gold", cost, "Sum of committed simulated provider charges."],
    ["l0_percent", "$0 L0 resolution", "bolt", "green", (v) => `${Number(v.toFixed(1))}%`, "Opt-outs and security or policy gates divided by finished unique events excluding human lock."],
    ["duplicates", "Duplicates dropped", "copy", "cyan", String, "Duplicate webhook deliveries rejected by event ID or idempotency key."],
    ["locked", "Human-locked threads", "lock", "amber", String, "Threads currently under human control."],
  ];
  const captions = {
    cost_usd: "Committed charges",
    l0_percent: `${stats.l0_count} of ${stats.l0_eligible} eligible events`,
    duplicates: "Rejected deliveries",
    locked: `${stats.locked} of ${stats.threads} conversations`,
  };
  if (!$("#metrics").children.length) {
    $("#metrics").innerHTML = definitions.map(([key, label, glyph, color, , detail], index) =>
      `<div class="metric" style="--index:${index};--accent:var(--${color})" title="${detail}"><div><div class="metric-name">${icon(glyph)}${label}</div><strong class="metric-value" id="metric-${key}">—</strong><small class="metric-caption" id="caption-${key}"></small></div>${instrument(key)}</div>`
    ).join("");
  }
  for (const [key, caption] of Object.entries(captions)) {
    $(`#caption-${key}`).textContent = caption;
  }
  const total = Object.values(stats.track_cost).reduce((sum, amount) => sum + amount, 0);
  const bar = Object.entries(tracks).map(([key, [label, color]]) => {
    const amount = stats.track_cost[key] ?? 0;
    return `<span title="${esc(label)} · ${cost(amount / 1e6)} simulated" style="flex:${amount};background:var(--${color})"></span>`;
  }).join("");
  $("#caption-cost_usd").innerHTML = total ? `<span class="metric-distribution">${bar}</span>` : "Committed charges";
  $("#caption-locked").innerHTML += `<span class="metric-distribution"><span style="flex:${stats.locked};background:var(--amber)"></span><span style="flex:${stats.threads - stats.locked}"></span></span>`;
  $(".instrument .measure").style.strokeDasharray = `${stats.l0_percent} 100`;
  $(".instrument .measure").style.opacity = stats.l0_percent ? 1 : 0;
  $("#event-counter").textContent = `${stats.events} event${stats.events === 1 ? "" : "s"}`;
  for (const [key, , , , format] of definitions) {
    const value = stats[key];
    if (state.metricValues.get(key) === value) continue;
    const previous = state.metricValues.get(key) ?? 0;
    state.metricValues.set(key, value);
    const node = $(`#metric-${key}`);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !value) {
      node.textContent = format(value);
      continue;
    }
    const start = performance.now();
    const animate = (timestamp) => {
      if (state.metricValues.get(key) !== value) return;
      const progress = Math.min(1, (timestamp - start) / 400);
      const current = previous + (value - previous) * (1 - (1 - progress) ** 3);
      node.textContent = format(["duplicates", "locked"].includes(key) ? Math.round(current) : current);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }
}
function renderThreads() {
  const query = $("#search").value.trim().toLowerCase();
  const track = $("#track").value;
  const status = $("#status").value;
  const filtered = state.threads.filter((thread) =>
    (!track || thread.track === track) &&
    (!status || (status === "escalated" ? thread.run_status === status : thread.status === status)) &&
    `${thread.name} ${thread.preview ?? ""} ${thread.contact_id} ${channels[thread.channel][0]}`.toLowerCase().includes(query)
  );
  $("#thread-count").textContent = filtered.length;
  const list = $("#thread-list");
  const focused = document.activeElement?.dataset.thread;
  list.innerHTML = filtered.length ? filtered.map((thread) => `
    <button class="thread" data-thread="${esc(thread.id)}" aria-current="${thread.id === state.selected}">
      ${avatar(thread)}<span>
        <span class="thread-top"><strong>${esc(thread.name)}</strong>${thread.unread ? '<span class="unread" aria-label="Unread"></span>' : ""}${time(thread.updated_at)}</span>
        <span class="preview">${esc(thread.preview)}</span>
        <span class="thread-tags">${labelsForTrack(thread.track)}${statusBadge(thread)}<span title="${channels[thread.channel][0]}" aria-label="${channels[thread.channel][0]}">${icon(channels[thread.channel][1])}</span></span>
      </span>
    </button>`).join("") : `<div class="empty">${state.threads.length ? 'No conversations match these filters.<br><button class="button" data-clear>Clear filters</button>' : "Conversations will appear when the first event arrives."}</div>`;
  if (focused) list.querySelector(`[data-thread="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
}
function renderConversation({ thread, runs, messages }, selectionChanged) {
  const header = $("#conversation-heading");
  const lockFocused = document.activeElement?.id === "lock-button";
  header.innerHTML = `
    <div class="conversation-title">${avatar(thread)}
      <div class="conversation-name"><h2 tabindex="-1">${esc(thread.name)}</h2><small>${esc(thread.contact_id)}</small></div>
      <button class="button" id="lock-button" ${thread.status === "CLOSED" ? "disabled" : ""}>${icon(thread.human_locked ? "unlock" : "lock")}${thread.human_locked ? "Release control" : "Take over"}</button>
    </div>
    <div class="heading-tags">${thread.status !== "CLOSED" ? `<button class="text-action" id="close-thread">Close conversation</button>` : ""}${labelsForTrack(thread.track)}${channelBadge(thread.channel)}${statusBadge({ ...thread, run_status: runs[0]?.status })}</div>
    ${thread.human_locked ? `<p class="lock-note">${icon("lock")} Human control active — automated AI execution is suspended.</p>` : ""}`;
  if (lockFocused) $("#lock-button").focus({ preventScroll: true });
  const timeline = $("#timeline");
  const scroll = timeline.scrollTop;
  const nearEnd = timeline.scrollHeight - timeline.clientHeight - scroll < 30;
  const focusedRun = document.activeElement?.dataset.runLink;
  timeline.innerHTML = messages.map((message) => {
    if (message.kind === "control") return `<div class="control">${icon("lock")}${esc(message.body)} <span>·</span> ${time(message.created_at)}</div>`;
    const run = runs.find((entry) => entry.event_id === message.event_id);
    const title = message.kind === "draft" ? "AI draft" : message.kind === "operator" ? "Operator reply" : thread.name;
    const glyph = message.kind === "draft" ? "spark" : message.kind === "operator" ? "send" : channels[run?.channel || thread.channel][1];
    let checkpoint = "";
    if (message.kind === "inbound" && run) {
      const count = run.steps.filter((step) => step.completed_at).length;
      const route = run.status === "interrupted" ? "Worker interrupted" : humanize(run.decision);
      checkpoint = `<button class="checkpoint-button" data-run-link="${esc(run.id)}">${icon("route")} ${esc(route)} · ${count}/${run.steps.length} checkpoints · ${cost(run.cost_usd)} simulated ${icon("arrow")}</button>`;
    }
    if (message.kind === "draft" && run) checkpoint = `<button class="checkpoint-button" data-run-link="${esc(run.id)}">${icon("route")} Inspect execution ${icon("arrow")}</button>`;
    return `<article class="turn ${esc(message.kind)}"><div class="timeline-meta">${icon(glyph)}<strong>${esc(title)}</strong>
      ${message.kind === "draft" ? badge("Draft only", "violet") : ""}${run?.recovered_at && message.kind === "inbound" ? badge("Recovered", "green") : ""}${time(message.created_at)}</div>
      <p class="message">${esc(message.body)}</p>${checkpoint}</article>`;
  }).join("");
  $("#reply-form").hidden = false;
  timeline.scrollTop = selectionChanged || nearEnd ? timeline.scrollHeight : scroll;
  if (focusedRun) timeline.querySelector(`[data-run-link="${CSS.escape(focusedRun)}"]`)?.focus({ preventScroll: true });
}
const copyId = (id, label) => `<div class="id-line"><code>${esc(id)}</code><button class="icon-button" data-copy="${esc(id)}" aria-label="Copy ${label}" title="Copy ${label}">${icon("copy")}</button></div>`;
const inspect = (heading, inner) => `<section class="inspect-section"><h3>${heading}</h3>${inner}</section>`;
const identityCounts = new Map();
function identityGraph(thread, aliases, linkedThreads) {
  const associatedTracks = new Set(linkedThreads.map((item) => item.track));
  const groups = [
    ["tracks", "Tracks", "layers", "cyan", 76, 21],
    ["email", "Email", "mail", "cyan", 50, 14],
    ["phone", "Phone", "phone", "green", 81, 50],
    ["crm", "CRM", "crm", "violet", 50, 86],
    ["threads", "Threads", "chat", "gold", 19, 50],
  ].map(([key, label, glyph, color, x, y]) => ({
    key, label, glyph, color, x, y,
    count: key === "tracks" ? associatedTracks.size : key === "threads" ? linkedThreads.length : aliases.filter(({ kind }) => kind === key).length,
  })).filter(({ count }) => count);
  const previous = identityCounts.get(thread.contact_id);
  identityCounts.set(thread.contact_id, new Map(groups.map(({ key, count }) => [key, count])));
  return `<div class="constellation" aria-label="Identity constellation">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="50" cy="50" rx="31" ry="36"/><ellipse cx="50" cy="50" rx="38" ry="44"/>
      ${groups.map(({ key, count, color, x, y }) => `<line data-new="${Boolean(previous && count > (previous.get(key) ?? 0))}" x1="50" y1="50" x2="${x}" y2="${y}" style="--accent:var(--${color})"/>`).join("")}
    </svg>
    <button class="constellation-core" data-inspect-target="canonical-contact" aria-label="Canonical contact">${avatar(thread)}</button>
    ${groups.map(({ key, label, glyph, color, x, y, count }) => `<button class="constellation-node" data-inspect-target="identity-${key}" style="--x:${x}%;--y:${y}%;--accent:var(--${color})" aria-label="${label}, ${count} linked">${icon(glyph)}<span>${label} · ${count}</span></button>`).join("")}
  </div>`;
}
function contactPanel({ aliases, audit, associations, thread }) {
  const linkedThreads = state.threads.filter((item) => item.contact_id === thread.contact_id);
  const groups = [["email", "Email aliases", "mail"], ["phone", "Phone aliases", "phone"], ["crm", "CRM identifiers", "crm"]];
  return `<div class="profile">${avatar(thread)}<div><h3 id="canonical-contact" tabindex="-1">${esc(thread.name)}</h3><small>Canonical contact</small></div></div>
    ${identityGraph(thread, aliases, linkedThreads)}
    ${copyId(thread.contact_id, "contact ID")}
    ${audit.some((entry) => entry.review) ? '<div class="notice">Identity review required. See Audit.</div>' : ""}
    ${groups.map(([kind, label, glyph]) => inspect(`<span id="identity-${kind}" tabindex="-1">${label}</span>`, aliases.filter((entry) => entry.kind === kind).map((entry) => {
      const value = kind === "crm" ? JSON.parse(entry.value).join(" / ") : entry.value;
      return `<div class="alias">${icon(glyph)}<span>${esc(value)}</span></div>`;
    }).join("") || '<p class="label">None linked</p>')).join("")}
    ${inspect('<span id="identity-threads" tabindex="-1">Linked threads</span>', linkedThreads.map((item) =>
      `<button class="identity-thread" data-identity-thread="${esc(item.id)}" ${item.id === thread.id ? 'aria-current="true"' : ""}>${labelsForTrack(item.track)}<span>${esc(item.conversation)}</span></button>`
    ).join(""))}
    ${inspect('<span id="identity-tracks" tabindex="-1">Associated tracks and channels</span>',  `<div class="tag-group">${associations.map((item) => labelsForTrack(item.track) + channelBadge(item.channel)).join("")}</div>`)}`;
}
function auditPanel(entries) {
  return entries.length ? entries.map((entry) => `<article class="audit-entry">
    <strong>${esc(entry.kind.replaceAll("_", " "))}</strong> ${entry.review ? badge("Review required", "amber") : ""}
    <p>${esc(entry.reason)}</p>${entry.previous ? `<div>Previous <code>${esc(entry.previous)}</code></div>` : ""}
    ${entry.proposed ? `<div>Proposed <code>${esc(entry.proposed)}</code></div>` : ""}${time(entry.created_at, true)}
    </article>`).join("") : '<p class="empty">No reconciliation changes for this contact.</p>';
}
function runPicker(runs, run, id = "run-select") {
  return `<label class="label" for="${id}">Inbound event</label><select id="${id}">${runs.map((item) =>
    `<option value="${esc(item.id)}" ${item.id === run.id ? "selected" : ""}>${esc(item.event_id)}</option>`
  ).join("")}</select>`;
}
function executionCanvas(run) {
  const gate = run.steps.find((step) => step.name === "pre_gate")?.result?.decision;
  const routeColor = gate === "ai" ? "green" : gate === "human_lock" ? "amber" : "rose";
  const changed = state.recoverySteps?.run === run.id ? state.recoverySteps.steps : [];
  return `<section class="execution-canvas" aria-label="Execution Canvas">
    <h3>Execution Canvas</h3>
    <ol class="execution-graph">${run.steps.map((step) =>
      `<li style="--accent:var(--${statusColors[step.status] || "muted"})" data-status="${esc(step.status)}" data-recovered="${changed.includes(step.name)}">
        <button type="button" data-step-link="${esc(step.name)}"><strong>${esc(humanize(step.name))}</strong><small>${esc(step.status)} ${step.completed_at ? time(step.completed_at) : ""}</small></button>
        ${step.name === "pre_gate" && gate ? `<span class="execution-branch">${badge(
          gate === "ai" ? "Provider eligible" : humanize(gate), routeColor, "route")}</span>` : ""}
        ${step.name === "finalize" && run.decision !== gate ? `<span class="execution-branch">${badge(
          humanize(run.decision), statusColors[run.status], "route")}</span>` : ""}
        ${step.name === "draft" && run.attempts.length ? `<span class="execution-branch">${badge(`${run.attempts.length} provider reservation${run.attempts.length === 1 ? "" : "s"}`, "gold", "repeat")}</span>` : ""}
      </li>`
    ).join("")}</ol>
  </section>`;
}

function eventHistory(run, audit) {
  const entries = [
    ...run.steps.filter((step) => step.completed_at).map((step) => [step.completed_at, humanize(step.name), step.status]),
    ...audit.filter((entry) => entry.event_id === run.event_id).map((entry) => [entry.created_at, "Identity audit", entry.reason]),
    ...run.attempts.map((attempt) => [attempt.completed_at || attempt.started_at, `Provider attempt ${attempt.attempt}`, attempt.status]),
  ];
  if (run.recovered_at) entries.push([run.recovered_at, "Worker resumed", "Recovered"]);
  entries.sort(([left], [right]) => left.localeCompare(right));
  return `<details class="history" data-step="history"><summary>Event timeline</summary><ol class="step-list">${entries.map(([timestamp, label, detail]) =>
    `<li class="step"><strong>${esc(label)}</strong> · ${esc(detail)}<small>${time(timestamp, true)}</small></li>`
  ).join("")}</ol></details>`;
}

function workflowPanel(run, audit) {
  return `<div class="id-line">${badge(run.status, statusColors[run.status])}<span class="label">${cost(run.cost_usd)} simulated</span></div>
    ${copyId(run.id, "workflow run ID")}
    ${run.recovered_at ? `<p class="notice">Resumed ${time(run.recovered_at, true)}</p>` : ""}
    ${run.status === "interrupted" ? '<p class="notice">Worker interrupted. Resume in Demo Lab.</p>' : ""}
    ${executionCanvas(run)}${eventHistory(run, audit)}
    <ol class="step-list">${run.steps.map((step) => `<li class="step" style="--accent:var(--${statusColors[step.status] || "muted"})" data-active="${["running", "retrying"].includes(step.status)}">
      <details data-step="${esc(step.name)}"><summary><strong>${esc(humanize(step.name))}</strong> ${esc(step.status)}</summary>
        <small>Started ${time(step.started_at, true) || "—"} · Finished ${time(step.completed_at, true) || "—"}</small>
        ${step.error ? `<p class="notice">${esc(step.error)}</p>` : ""}
        ${step.result ? `<pre>${esc(JSON.stringify(step.result, null, 2))}</pre>` : ""}
      </details><small>${step.name === "draft" ? `${run.attempts.length} provider reservation(s)` : time(step.completed_at)}</small>
    </li>`).join("")}</ol>
    ${run.attempts.length ? inspect("Provider reservation history", run.attempts.map((attempt) =>
      `<p class="alias">#${attempt.attempt} · ${esc(attempt.status)} ${attempt.error ? `· ${esc(attempt.error)}` : ""}</p>`
    ).join("")) : ""}`;
}
function securityPanel(run) {
  const explanation = {
    ai: run.attempts.length ? "Input passed the deterministic pre-gate." : "Input passed pre-gate. Provider work is pending.",
    human_lock: "Human control suppressed automation for this event.",
    injection: "A known instruction override pattern triggered a security hold.",
    opt_out: "An opt-out request resolved through the zero-cost route.",
    out_of_policy: "Payment card handling was routed to human review.",
    identity_review: "Conflicting identity links were held for review.",
    provider_failure: "Provider attempts exhausted the retry budget.",
    thread_closed: "Closing the conversation suppressed pending provider work.",
  };
  return `<div class="inspect-section"><h3>Routing decision</h3>${badge(humanize(run.decision), run.decision === "ai" ? "green" : "amber")}
    <p class="alias">${esc(explanation[run.decision])}</p><p class="label">Provider attempts ${run.attempts.length} · ${cost(run.cost_usd)} simulated</p></div>
    ${inspect("Pre-gate findings", `<div class="tag-group">${Object.entries(run.security.redactions).map(([key, count]) => badge(`${key} ${count}`)).join("")}
      ${badge(run.security.injection ? "Injection detected" : "No known injection pattern", run.security.injection ? "rose" : "green")}</div>`)}
    ${inspect(run.attempts.length ? "Sanitized model input" : "Sanitized inbound text", `<pre>${esc(run.body)}</pre>`)}`;
}
function setInspectorExpanded(expanded) {
  $("#inspector").classList.toggle("collapsed", !expanded);
  $("#inspector-toggle").setAttribute("aria-expanded", expanded);
  $("#inspector-toggle").textContent = expanded ? "Hide" : "Show";
}
$("#inspector-toggle").addEventListener("click", () => {
  setInspectorExpanded($("#inspector-toggle").getAttribute("aria-expanded") !== "true");
});
function renderInspector() {
  const content = $("#inspector-content");
  const openSteps = [...content.querySelectorAll("details[open]")].map((item) => item.dataset.step);
  const focusOnRun = document.activeElement?.id === "run-select";
  const scroll = content.scrollTop;
  for (const button of $("#tabs").querySelectorAll("button")) {
    button.setAttribute("aria-selected", button.dataset.tab === state.tab);
    button.tabIndex = button.dataset.tab === state.tab ? 0 : -1;
  }
  content.setAttribute("aria-labelledby", `tab-${state.tab}`);
  if (!state.detail) {
    content.innerHTML = '<p class="empty">Select a conversation to inspect its identity and workflow.</p>';
    return;
  }
  const run = state.detail.runs.find((entry) => entry.id === state.run) ?? state.detail.runs[0];
  if (state.tab === "contact") content.innerHTML = contactPanel(state.detail);
  if (state.tab === "audit") content.innerHTML = auditPanel(state.detail.audit);
  if (state.tab === "workflow" || state.tab === "security") {
    content.innerHTML = run ? runPicker(state.detail.runs, run) + (state.tab === "workflow" ? workflowPanel(run, state.detail.audit) : securityPanel(run))
      : '<p class="empty">This conversation has no inbound checkpoints.</p>';
  }
  for (const name of openSteps) {
    const step = content.querySelector(`[data-step="${CSS.escape(name)}"]`);
    if (step) step.open = true;
  }
  content.scrollTop = scroll;
  if (focusOnRun) $("#run-select")?.focus({ preventScroll: true });
}
async function refresh({ choose = null, tab = null, run = null } = {}) {
  const ticket = ++refreshTicket;
  const [threads, stats] = await Promise.all([api("/threads"), api("/telemetry")]);
  if (ticket !== refreshTicket) return;
  const selected = choose || state.selected || threads[0]?.id;
  const detail = selected ? await api(`/threads/${encodeURIComponent(selected)}`) : null;
  if (ticket !== refreshTicket) return;
  const changed = selected !== state.selected;
  const updateDetail = changed || JSON.stringify(detail) !== JSON.stringify(state.detail);
  const updateList = changed || JSON.stringify(threads) !== JSON.stringify(state.threads);
  state.selected = selected;
  state.detail = detail;
  state.threads = threads;
  if (changed) {
    state.run = null;
    $("#reply").value = "";
    $("#send").disabled = true;
  }
  if (run) state.run = run;
  if (tab) state.tab = tab;
  renderMetrics(stats);
  if (updateDetail || !$("#compact-architecture").children.length) $("#compact-architecture").innerHTML = trackArchitecture({}, true);
  if ($("#execution").open && updateDetail) renderExecution();
  if (updateList) renderThreads();
  if (detail && updateDetail) renderConversation(detail, changed);
  if (!detail) {
    $("#conversation-heading").innerHTML = '<p class="empty">No conversation selected.</p>';
    renderThreads();
  }
  if (updateDetail || tab || run || !detail) renderInspector();
}
async function perform(action) {
  try { await action(); } catch (error) { toast(error.message, true); }
}

$("#open-inbox").addEventListener("click", () => $("#workspace-title").focus());
$("#conversation-heading").addEventListener("click", (event) => {
  if (!event.target.closest("#close-thread") || lockBusy) return;
  const button = event.target.closest("#close-thread");
  const id = state.selected;
  lockBusy = true;
  button.disabled = true;
  perform(async () => {
    try {
      await api(`/threads/${encodeURIComponent(id)}/close`, {});
      await refresh();
      toast("Conversation closed. A new inbound event will reopen it.");
    } finally {
      lockBusy = false;
      button.disabled = false;
    }
  });
});
for (const slot of document.querySelectorAll("[data-icon]")) slot.innerHTML = icon(slot.dataset.icon);
$("#open-lab").insertAdjacentHTML("afterbegin", icon("flask"));
$("#send").insertAdjacentHTML("afterbegin", icon("send"));
$("#resume").insertAdjacentHTML("afterbegin", icon("repeat"));

for (const selector of ["#search", "#track", "#status"]) {
  $(selector).addEventListener(selector === "#search" ? "input" : "change", renderThreads);
}
$("#thread-list").addEventListener("click", (event) => {
  if (event.target.closest("[data-clear]")) {
    for (const selector of ["#search", "#track", "#status"]) $(selector).value = "";
    renderThreads();
    $("#search").focus();
    return;
  }
  const thread = event.target.closest("[data-thread]")?.dataset.thread;
  if (thread) perform(async () => {
    await api(`/threads/${encodeURIComponent(thread)}/read`, {});
    await refresh({ choose: thread });
  });
});
let lockBusy = false;
$("#conversation-heading").addEventListener("click", (event) => {
  const button = event.target.closest("#lock-button");
  if (!button || lockBusy || !state.detail) return;
  const { id, human_locked: locked } = state.detail.thread;
  lockBusy = true;
  button.disabled = true;
  perform(async () => {
    try {
      await api(`/threads/${encodeURIComponent(id)}/${locked ? "release" : "takeover"}`, {});
      await refresh();
      toast(locked ? "Human control released." : "Human control active.");
    } finally {
      lockBusy = false;
      button.disabled = false;
    }
  });
});
$("#timeline").addEventListener("click", (event) => {
  const run = event.target.closest("[data-run-link]")?.dataset.runLink;
  if (!run) return;
  openExecution(run);
});
$("#tabs").addEventListener("click", (event) => {
  const button = event.target.closest("[data-tab]");
  if (!button) return;
  state.tab = button.dataset.tab;
  renderInspector();
  $("#inspector-content").scrollTop = 0;
});
$("#tabs").addEventListener("keydown", (event) => {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const tabs = [...$("#tabs").querySelectorAll("button")];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
    : (index + (event.key === "ArrowLeft" ? -1 : 1) + tabs.length) % tabs.length;
  tabs[next].click();
  tabs[next].focus();
});
$("#inspector-content").addEventListener("change", (event) => {
  if (event.target.id !== "run-select") return;
  state.run = event.target.value;
  renderInspector();
});
$("#inspector-content").addEventListener("click", (event) => {
  const identityTarget = event.target.closest("[data-inspect-target]")?.dataset.inspectTarget;
  if (identityTarget) document.getElementById(identityTarget)?.focus();
  const thread = event.target.closest("[data-identity-thread]")?.dataset.identityThread;
  if (thread && thread !== state.selected) perform(async () => {
    await api(`/threads/${encodeURIComponent(thread)}/read`, {});
    await refresh({ choose: thread });
    $("#conversation-heading h2")?.focus();
  });
  const step = event.target.closest("[data-step-link]")?.dataset.stepLink;
  if (step) {
    const details = $("#inspector-content").querySelector(`[data-step="${CSS.escape(step)}"]`);
    if (details) {
      details.open = true;
      details.querySelector("summary").focus();
    }
  }

  const id = event.target.closest("[data-copy]")?.dataset.copy;
  if (id) perform(async () => {
    await navigator.clipboard.writeText(id);
    toast("Identifier copied.");
  });
});
let sending = false;
$("#reply").addEventListener("input", () => { $("#send").disabled = sending || !$("#reply").value.trim(); });
$("#reply").addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !$("#send").disabled) $("#reply-form").requestSubmit();
});
$("#reply-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const reply = $("#reply").value.trim();
  const thread = state.selected;
  if (!reply || !thread || sending) return;
  sending = true;
  $("#send").disabled = true;
  perform(async () => {
    try {
      await api(`/threads/${encodeURIComponent(thread)}/reply`, { text: reply });
      if (state.selected === thread && $("#reply").value.trim() === reply) $("#reply").value = "";
      await refresh();
      toast("Operator reply saved locally.");
    } finally {
      sending = false;
      $("#send").disabled = !$("#reply").value.trim();
    }
  });
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !document.querySelector("dialog[open]") && !event.target.closest?.("input,textarea,select,[contenteditable]")) {
    event.preventDefault();
    $("#search").focus();
  }
});

const scenarios = [
  ["normal", "Inbound event", "Create an invoice request and draft.", "mail", "workflow"],
  ["duplicate-id", "Replay event ID", "Reuse the ID with a different key.", "copy", "workflow"],
  ["duplicate-key", "Replay delivery key", "Reuse the key with a different ID.", "repeat", "workflow"],
  ["identity", "Cross-channel identity", "Link email variants and a CRM ID.", "route", "contact"],
  ["alias", "Alias reconciliation", "Attach a new plus-address and phone to a canonical contact.", "route", "contact"],
  ["conflict", "Identity conflict", "Hold conflicting identifiers for review.", "scan", "audit"],
  ["pii", "PII masking", "Mask synthetic email, phone and card data.", "shield", "security"],
  ["injection", "Injection pre-gate", "Block a known instruction override.", "shield", "security"],
  ["opt-out", "Opt-out route", "Resolve an unsubscribe request at $0.", "bolt", "security"],
  ["crash", "Worker interruption", "Stop after the triage checkpoint.", "database", "workflow"],
  ["locked", "Human takeover", "Lock a demo thread and send a follow-up.", "lock", "workflow"],
  ["retry", "Retry exhaustion", "Fail the provider three times.", "repeat", "workflow"],
];
const scenarioGroups = [
  ["Event integrity", ["normal", "duplicate-id", "duplicate-key"]],
  ["Identity intelligence", ["identity", "alias", "conflict"]],
  ["Security and cost", ["pii", "injection", "opt-out"]],
  ["Durable execution", ["crash", "retry"]],
  ["Human control", ["locked"]],
];
$("#scenarios").innerHTML = scenarioGroups.map(([group, ids]) =>
  `<section><h3>${group}</h3><div>${ids.map((id) => {
    const [, title, subtitle, glyph] = scenarios.find(([key]) => key === id);
    return `<button class="scenario" type="button" data-scenario="${id}">${icon(glyph)}<strong>${title}</strong><small>${subtitle}</small></button>`;
  }).join("")}</div></section>`
).join("");
$("#open-lab").addEventListener("click", () => $("#lab").showModal());
$("#close-lab").addEventListener("click", () => $("#lab").close());
function showLab(html, detail) {
  $("#lab-result").innerHTML = html + (detail ? `<details><summary>Request and response details</summary><pre>${esc(JSON.stringify(detail, null, 2))}</pre></details>` : "");
}
async function labAction(action) {
  if (state.labBusy) return;
  state.labBusy = true;
  const buttons = [...$("#lab").querySelectorAll(".scenario, #resume, #released")];
  buttons.forEach((button) => { button.disabled = true; });
  showLab("<p>Running scenario…</p>");
  try { await action(); }
  catch (error) { showLab(`<p class="notice">${esc(error.message)}</p>`); }
  finally {
    state.labBusy = false;
    buttons.forEach((button) => { button.disabled = button.id === "released" && !state.labLocked; });
  }
}
async function webhookScenario(id) {
  const token = crypto.randomUUID();
  const deliver = async (request) => {
    const { data, status } = await api("/webhooks/ingest", request, true);
    return { request, response: data, http_status: status };
  };
  const deliveries = [];
  if (id === "normal" || !state.labReplay) {
    state.labReplay = {
      event_id: `lab-${token}`, idempotency_key: `key-${token}`, conversation_id: token,
      track: "contact_center", channel: "email", identity: { name: "Elena Rossi", email: "elena@acme.com" },
      text: "Could you send a copy of our November invoice?",
    };
    deliveries.push(await deliver(state.labReplay));
  }
  if (id === "normal") return { deliveries };
  const before = await api("/telemetry");
  const key = id === "duplicate-id" ? "idempotency_key" : "event_id";
  deliveries.push(await deliver({ ...state.labReplay, [key]: `replay-${token}` }));
  return { deliveries, before, after: await api("/telemetry") };
}
function evidence(before, after) {
  return `<dl class="evidence">${[["messages", "Messages"], ["runs", "Workflow runs"],
    ["cost_entries", "Cost entries"], ["duplicates", "Duplicates dropped"], ["locked", "Human locked"]].map(([key, title]) =>
    `<div><dt>${title}</dt><dd>${before[key]} → ${after[key]}</dd></div>`).join("")}</dl>`;
}
function runScenario(id) {
  labAction(async () => {
    const before = await api("/telemetry");
    const body = id === "released" ? { thread_id: state.labLocked } : {};
    const directWebhook = id === "normal" || id.startsWith("duplicate");
    const { data, status } = directWebhook ? { data: await webhookScenario(id) }
      : await api(`/demo/scenarios/${id}`, body, true);
    const last = data.deliveries.at(-1);
    const result = last.response;
    if (id === "locked") state.labLocked = result.thread_id;
    if (id === "crash") state.labInterrupted = { thread: result.thread_id, run: result.run_id };
    if (id === "released") state.labLocked = null;
    const tab = scenarios.find(([key]) => key === id)?.[4] || "workflow";
    await refresh({ choose: result.thread_id, tab, run: result.run_id });
    const outcome = result.duplicate_ignored
      ? `Duplicate ignored · ${data.after.messages - data.before.messages} additional messages · ${data.after.runs - data.before.runs} additional runs`
      : result.status === "interrupted" ? "Interrupted after triage" : humanize(result.decision);
    const identity = id === "identity" && data.deliveries.every(({ response }) => response.contact_id === result.contact_id)
      ? "<p>Both deliveries resolved to the same canonical contact.</p>" : "";
    const after = await api("/telemetry");
    const expected = scenarios.find(([key]) => key === id)?.[2] ?? "Release control and route a new follow-up normally.";
    showLab(`<p><strong>Expected</strong> · ${esc(expected)}</p>
      <p><strong>Observed</strong> · HTTP ${last.http_status ?? status} · ${esc(outcome)} · ${cost(result.cost_usd)} simulated</p>
      ${identity}${evidence(data.before ?? before, data.after ?? after)}
      <button class="button" data-lab-run="${esc(result.run_id)}">Inspect workflow</button>
      ${["identity", "alias", "conflict"].includes(id) ? '<button class="button" data-lab-identity>Inspect identity</button>' : ""}`, data);
  });
}
$("#scenarios").addEventListener("click", (event) => {
  const id = event.target.closest("[data-scenario]")?.dataset.scenario;
  if (id) runScenario(id);
});
$("#released").addEventListener("click", () => runScenario("released"));
$("#lab-result").addEventListener("click", (event) => {
  const run = event.target.closest("[data-lab-run]");
  if (run) {
    $("#lab").close();
    openExecution(run.dataset.labRun);
  }
  if (event.target.closest("[data-lab-identity]")) {
    $("#lab").close();
    setInspectorExpanded(true);
    $("#inspector-content").focus();
  }
});
$("#resume").addEventListener("click", () => labAction(async () => {
  const target = state.labInterrupted;
  const readRun = async () => target
    ? (await api(`/threads/${encodeURIComponent(target.thread)}`)).runs.find(({ id }) => id === target.run)
    : null;
  const [before, original] = await Promise.all([api("/telemetry"), readRun()]);
  const data = await api("/demo/resume", {});
  await refresh({ choose: target?.thread, run: target?.run, tab: "workflow" });
  const [after, updated] = await Promise.all([api("/telemetry"), readRun()]);
  const committed = original?.steps.filter(({ completed_at }) => completed_at) ?? [];
  const unchanged = committed.filter((step) => JSON.stringify(step) === JSON.stringify(updated?.steps[step.ordinal]));
  state.recoverySteps = original && updated?.recovered_at !== original.recovered_at ? {
    run: updated.id,
    steps: updated.steps.filter((step) => step.completed_at && !original.steps[step.ordinal].completed_at).map(({ name }) => name),
  } : null;
  showLab(`<p><strong>Expected</strong> · Resume queued runs and preserve committed checkpoints.</p>
    <p><strong>Observed</strong> · ${data.resumed_run_ids.length} workflow(s) resumed.
    ${original ? `${unchanged.length} of ${committed.length} prior checkpoints unchanged.` : ""}</p>
    ${evidence(before, after)}
    ${updated ? `<button class="button" data-lab-run="${esc(updated.id)}">Inspect workflow</button>` : ""}`, data);
}));

perform(refresh);
// Refresh external deliveries without replacing active input or open inspector details.
setInterval(() => {
  if (!document.hidden && !state.labBusy && !lockBusy && !sending) refresh().catch(() => {});
}, 8000);

const architectureStages = [
  ["gate", "Idempotency Gate", "Rejects a repeat event ID or idempotency key before creating a message or run."],
  ["identity", "Identity Reconciliation", "Links known email, phone and CRM identifiers to a canonical contact. Conflicts are recorded for review."],
  ["security", "Security Pre-Gate", "Masks recognized PII and resolves deterministic routes before model access."],
  ["durable", "Durable Workflow", "Commits checkpoints, tracks provider attempts and resumes interrupted runs."],
  ["control", "Operator Control", "Takeover suppresses queued and future drafts while incoming messages continue to persist."],
];
function trackArchitecture(trackStats, compact = false) {
  const run = state.detail?.runs.find(({ id }) => id === state.run) ?? state.detail?.runs[0];
  const active = run ? state.detail.thread.track : null;
  const path = new Set(run?.steps.filter(({ completed_at }) => completed_at).map(({ name }) => name));
  const visited = {
    gate: path.has("idempotency"), identity: path.has("identity"), security: path.has("pre_gate"),
    durable: path.has("triage"), control: run?.decision === "human_lock" || run?.decision === "thread_closed",
  };
  return `<div class="architecture ${compact ? "compact-architecture" : ""}">
    <div class="architecture-tracks">${Object.entries(tracks).map(([key, [label, color, glyph]]) =>
      `<button class="architecture-track" data-track-link="${key}" style="--accent:var(--${color})">${icon(glyph)}<span><strong>${esc(label)}</strong>${compact ? "" : `<small>${trackStats[key]?.events ?? 0} accepted events</small>`}</span></button>`
    ).join("")}</div>
    <svg viewBox="0 0 140 150" preserveAspectRatio="none" aria-hidden="true">
      ${Object.entries(tracks).map(([key, [, color]], index) => {
        const path = `M0 ${25 + index * 50} C70 ${25 + index * 50}, 65 75, 140 75`;
        return `<path class="architecture-path ${active === key ? "selected-path" : ""}" d="${path}" style="--accent:var(--${color})"/>`;
      }).join("")}
    </svg>
    <button class="architecture-engine" data-architecture="spine"><img alt="" src="/static/logo.svg" width="36" height="36"><strong>Unified Event Spine</strong></button>
  </div>${compact ? "" : `<div class="architecture-stages">${architectureStages.map(([id, label]) =>
    `<button class="text-action" data-architecture="${id}" data-visited="${Boolean(visited[id])}">${esc(label)}</button>`
  ).join("")}</div><p class="architecture-explanation" aria-live="polite">${active ? `Highlighted stages reflect ${esc(run.event_id)} · ${esc(humanize(run.decision))}.` : "Select a stage to inspect its role."}</p>`}`;
}

function measureBars(values, format = String) {
  const max = Math.max(1, ...values.map(([, value]) => value));
  return `<ul class="measure-bars">${values.map(([label, value, color]) =>
    `<li style="--accent:var(--${color});--share:${100 * value / max}%"><span>${esc(label)}</span><strong>${esc(format(value))}</strong><i aria-hidden="true"></i></li>`
  ).join("")}</ul>`;
}

function renderInsights({ tracks: records, routes, reliability }) {
  const trackStats = Object.fromEntries(records.map((record) => [record.track, record]));
  const count = (predicate) => routes.reduce((sum, route) => sum + (predicate(route) ? route.events : 0), 0);
  const pending = ({ status }) => ["pending", "running", "interrupted"].includes(status);
  const routing = [
    ["AI-assisted", count(({ status, decision }) => status === "completed" && decision === "ai"), "violet"],
    ["L0 decisions", records.reduce((sum, record) => sum + record.l0, 0), "green"],
    ["Human-blocked", count(({ decision }) => decision === "human_lock"), "amber"],
    ["Escalated", count(({ status }) => status === "escalated"), "rose"],
    ["In flight or interrupted", count(pending), "cyan"],
  ];
  $("#insights-content").innerHTML = `
    <section class="insight-panel"><h3>Unified Event Architecture</h3>${trackArchitecture(trackStats)}</section>
    <div class="intelligence-grid">
      <section class="insight-panel"><h3>Accepted inbound events</h3>${measureBars(Object.entries(tracks).map(([key, [label, color]]) =>
        [label, trackStats[key]?.events ?? 0, color]))}</section>
      <section class="insight-panel"><h3>Cost intelligence</h3><p>Committed simulated charges by track</p>
        ${measureBars(Object.entries(tracks).map(([key, [label, color]]) => [label, trackStats[key]?.microdollars ?? 0, color]), (value) => cost(value / 1e6))}
        <p class="insight-note">${routing[1][1]} deterministic L0 decisions incurred $0 in provider charges.</p></section>
      <section class="insight-panel"><h3>Routing intelligence</h3><p>Workflow runs by outcome · escalation can overlap L0</p>${measureBars(routing)}</section>
      <section class="insight-panel"><h3>Reliability intelligence</h3><p>Run states and retry activity · categories can overlap</p>${measureBars([
        ["Completed", reliability.completed, "green"], ["Currently interrupted", reliability.interrupted, "amber"],
        ["Recovered", reliability.recovered, "cyan"], ["Retry attempts", reliability.retries, "gold"],
        ["Retry budget exhausted", reliability.exhausted, "rose"],
      ])}</section>
      <section class="insight-panel"><h3>Identity intelligence</h3>${measureBars([
        ["Canonical contacts", reliability.contacts, "cyan"], ["Persisted aliases", reliability.aliases, "green"],
        ["Audit entries requiring review", reliability.reviews, "rose"],
      ])}</section>
    </div>`;
}

$("#open-insights").addEventListener("click", async () => {
  const content = $("#insights-content");
  content.innerHTML = '<p class="empty" role="status">Loading insights…</p>';
  $("#insights").showModal();
  try {
    renderInsights(await api("/insights"));
  } catch (error) {
    content.innerHTML = `<p class="empty" role="alert">${esc(error.message)}</p>`;
  }
});
$("#insights-content").addEventListener("click", (event) => {
  const node = event.target.closest("[data-architecture]")?.dataset.architecture;
  if (node) $(".architecture-explanation").textContent = node === "spine"
    ? "The three business tracks share ingestion, identity, workflow and operator controls in a single event store."
    : architectureStages.find(([id]) => id === node)[2];
  const track = event.target.closest("[data-track-link]")?.dataset.trackLink;
  if (!track) return;
  $("#track").value = track;
  $("#status").value = "";
  $("#search").value = "";
  renderThreads();
  $("#insights").close();
  $("#track").focus();
});

function renderExecution() {
  const content = $("#execution-content");
  const { runs = [], audit = [], thread } = state.detail ?? {};
  const run = runs.find(({ id }) => id === state.run) ?? runs[0];
  const openSteps = [...content.querySelectorAll("details[open]")].map((item) => item.dataset.step);
  const focused = document.activeElement?.id === "canvas-run";
  $("#execution-context").textContent = thread ? `${thread.name} · ${tracks[thread.track][0]}` : "Select a conversation in the Operator Inbox.";
  if (!run) {
    content.innerHTML = '<p class="empty">No persisted workflow for this conversation.</p>';
    return;
  }
  const last = run.steps.filter((step) => step.completed_at).at(-1);
  content.innerHTML = `<div class="canvas-picker">${runPicker(runs, run, "canvas-run")}
    <small>Last committed checkpoint · ${esc(humanize(last?.name ?? "None"))}</small></div>
    <div class="canvas-legend">${badge("Completed", "green")}${badge("Blocked / interrupted", "amber")}${badge("Failed / escalated", "rose")}${badge("Pending", "muted")}</div>
    ${workflowPanel(run, audit)}`;
  for (const name of openSteps) {
    const details = content.querySelector(`[data-step="${CSS.escape(name)}"]`);
    if (details) details.open = true;
  }
  if (focused) $("#canvas-run")?.focus();
}
function openExecution(id = null) {
  if (id) state.run = id;
  renderExecution();
  $("#execution").showModal();
}
$("#open-execution").addEventListener("click", () => openExecution());
$("#execution").addEventListener("change", (event) => {
  if (event.target.id !== "canvas-run") return;
  state.run = event.target.value;
  renderExecution();
});
$("#execution").addEventListener("click", (event) => {
  const key = event.target.closest("[data-step-link]")?.dataset.stepLink;
  if (!key) return;
  const details = $("#execution-content").querySelector(`[data-step="${CSS.escape(key)}"]`);
  details.open = true;
  details.querySelector("summary").focus();
});

async function openEvents() {
  const content = $("#events-content");
  content.innerHTML = '<p class="empty" role="status">Loading events…</p>';
  $("#events").showModal();
  try {
    const records = await api("/events");
    content.innerHTML = records.map(({ event_id, idempotency_key, track, channel, contact, contact_id, thread_id, run_id, decision, status, cost_usd, security, created_at }) =>
      `<article class="event-row"><header><div><strong>${esc(event_id)}</strong><p>${esc(contact)} · ${time(created_at, true)}</p></div>
        <button class="button" data-event-thread="${esc(thread_id)}" data-event-run="${esc(run_id)}">Inspect run ${icon("arrow")}</button></header>
        <div class="tag-group">${labelsForTrack(track)}${channelBadge(channel)}${badge(humanize(decision), statusColors[status])}${badge(`${cost(cost_usd)} simulated`, "gold")}</div>
        <details><summary>Delivery metadata</summary><pre>${esc(JSON.stringify({ event_id, idempotency_key, contact_id, thread_id, run_id, decision, status, security }, null, 2))}</pre></details></article>`
    ).join("") || '<p class="empty">No accepted events yet.</p>';
  } catch (error) {
    content.innerHTML = `<p role="alert">${esc(error.message)}</p>`;
  }
}
$("#open-events").addEventListener("click", openEvents);
$("#events").addEventListener("click", (event) => {
  const item = event.target.closest("[data-event-run]");
  if (!item) return;
  perform(async () => {
    await refresh({ choose: item.dataset.eventThread, run: item.dataset.eventRun });
    $("#events").close();
    openExecution(item.dataset.eventRun);
  });
});
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("close", () => {
    if (!document.querySelector("dialog[open]") && document.activeElement === document.body) $("#open-inbox").focus();
  });
}
document.addEventListener("click", (event) => {
  const copy = event.target.closest("dialog [data-copy]");
  if (copy) perform(async () => {
    await navigator.clipboard.writeText(copy.dataset.copy);
    toast("Copied.");
  });
});

$("#compact-architecture").addEventListener("click", (event) => {
  const track = event.target.closest("[data-track-link]")?.dataset.trackLink;
  if (track) {
    $("#track").value = track;
    renderThreads();
    $("#track").focus();
  } else if (event.target.closest("[data-architecture]")) {
    $("#open-insights").click();
  }
});

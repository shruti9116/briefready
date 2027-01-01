const $ = (id) => document.getElementById(id);
const KEY = "briefready-v1";
const EXAMPLE = "Hi, I need a modern website for my bakery quickly. It should have a gallery and a contact form, maybe online payment. No login. I will send the photos and menu.";
let state = null; // {request, replies, points, mode, blockerTopics, brief, briefEdited, changes}

function el(tag, attrs = {}, text = "") {
  const node = Object.assign(document.createElement(tag), attrs);
  if (text) node.textContent = text;
  return node;
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ }
}

async function callReview(request, reply) {
  let response;
  try {
    response = await fetch("api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request, reply }),
      signal: AbortSignal.timeout(75000),
    });
  } catch (error) {
    throw new Error("Could not reach the server. Check your connection and try again. Your text is kept.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.points) throw new Error(data.error || "The review failed. Your text is kept, so try again.");
  return data;
}

const ACTIONS = ["review", "merge", "retry", "clear", "example"];

async function busy(message, task) {
  ACTIONS.forEach((id) => ($(id).disabled = true));
  $("status").textContent = message;
  try { await task(); }
  catch (error) { $("status").textContent = error.message; }
  ACTIONS.forEach((id) => ($(id).disabled = false));
}

function modeText(mode, reason) {
  return mode === "ai" ? "Reviewed with AI. Quotes were checked against your text."
    : `AI is unavailable (${reason}), so a basic rule-based review was used. It can miss details, so check carefully.`;
}

async function reviewRequest() {
  const request = $("request").value.trim();
  if (!request) throw new Error("Paste a project request first.");
  if (!/\p{L}{2,}.*\s.*\p{L}{2,}/su.test(request)) throw new Error("Write at least a short sentence, for example: I need a website for my shop.");
  const edited = state && (state.briefEdited || state.points.some((p) => p.byUser) || state.replies.length);
  if (edited && !confirm("Review again? Your edits and merged replies will be replaced.")) {
    $("status").textContent = "Kept your current brief.";
    return;
  }
  const data = await callReview(request, "");
  state = { request, replies: [], ...data, briefEdited: false, changes: [] };
  const found = data.points.some((p) => p.status !== "Missing");
  $("status").textContent = modeText(data.mode, data.reason) + (found ? "" : " No project details were found. Check that you pasted a project request.");
  render();
}

$("review").onclick = () => busy("Reviewing… this can take up to a minute.", reviewRequest);
$("retry").onclick = () => busy("Trying the AI again…", reviewRequest);

$("merge").onclick = () => busy("Merging the reply…", async () => {
  const reply = $("reply").value.trim();
  if (!reply) throw new Error("Paste the client's reply first.");
  if (state.replies.includes(reply)) throw new Error("This reply has already been merged.");
  const all = [...state.replies, reply].join("\n");
  if (all.length > 5000) throw new Error("The replies are over 5000 characters in total. Paste only the lines that answer your questions.");
  const data = await callReview(state.request, all);
  mergePoints(data.points);
  state.replies.push(reply);
  state.mode = data.mode;
  $("reply").value = "";
  $("status").textContent = modeText(data.mode, data.reason) + (state.briefEdited ? " Your edited brief was kept. Select “Rebuild from points” to update it." : "");
  render();
});

// Only quotes from the reply may change points, so the user's earlier edits are never lost.
function mergePoints(fresh) {
  const changes = [];
  const fromReply = fresh.filter((p) => p.source === "reply" && p.status !== "Missing");
  for (const item of fromReply) {
    if (state.points.some((p) => p.topic === item.topic && p.quote === item.quote)) continue;
    const open = state.points.find((p) => p.topic === item.topic && p.status !== "Confirmed");
    if (open) {
      changes.push(`${item.title}: ${open.status} → ${item.status} (“${item.quote}”)`);
      Object.assign(open, item, { id: open.id });
    } else {
      changes.push(`${item.title}: new point from the reply (“${item.quote}”). Check it against earlier points.`);
      state.points.push({ ...item, id: "p" + (state.points.length + 1) });
    }
  }
  state.changes = changes.length ? changes : ["The reply did not settle any point that could be verified."];
}

function highlight(point) {
  const box = $("original");
  box.textContent = "";
  const texts = [["request", "Request", state.request]];
  if (state.replies.length) texts.push(["reply", "Client reply", state.replies.join("\n")]);
  for (const [source, title, text] of texts) {
    if (source === "reply") box.append(el("h3", {}, title));
    const block = el("div");
    const at = point && point.source === source && point.quote ? text.indexOf(point.quote) : -1;
    if (at < 0) block.textContent = text;
    else block.append(text.slice(0, at), el("mark", {}, point.quote), text.slice(at + point.quote.length));
    box.append(block);
  }
  const mark = box.querySelector("mark");
  if (mark) mark.scrollIntoView({ block: "nearest" });
}

function renderPoints() {
  $("points").textContent = "";
  for (const point of state.points) {
    const card = el("div", { className: "point " + point.status });
    const head = el("div", { className: "head" });
    const select = el("select", { ariaLabel: "Status of " + point.title });
    for (const s of ["Confirmed", "Unclear", "Missing"]) select.append(el("option", { value: s }, s));
    select.value = point.status;
    select.onchange = () => {
      point.status = select.value;
      point.byUser = true;
      if (point.status !== "Confirmed" && !point.question) point.question = `Can you confirm the ${point.title.toLowerCase()}?`;
      render();
    };
    head.append(el("strong", {}, point.title), select);
    const value = el("input", { value: point.value, placeholder: "To be confirmed", ariaLabel: point.title + " detail" });
    value.oninput = () => { point.value = value.value; point.byUser = true; refreshText(); };
    card.append(head, value);
    if (point.quote) {
      const quote = el("p", { className: "quote" }, `“${point.quote}” (${point.source}) `);
      const show = el("button", { className: "link", type: "button" }, "Show source");
      show.onclick = () => highlight(point);
      quote.append(show);
      card.append(quote);
    }
    if (point.excluded) card.append(el("p", { className: "note" }, "Not included in the work"));
    if (point.byUser) card.append(el("p", { className: "note" }, "Edited by you"));
    if (point.status !== "Confirmed") card.append(el("p", { className: "note" }, "Ask: " + point.question));
    $("points").append(card);
  }
}

const isDone = (p) => p.status === "Confirmed" && p.value.trim();

function buildBrief() {
  const lines = ["PROJECT BRIEF", ""];
  const titles = [...new Set(state.points.map((p) => p.title))];
  for (const title of titles) {
    const group = state.points.filter((p) => p.title === title);
    lines.push(title + ":");
    group.filter(isDone).forEach((p) => lines.push((p.excluded ? "- Not included: " : "- ") + p.value));
    if (group.some((p) => !isDone(p))) lines.push("- To be confirmed");
    lines.push("");
  }
  lines.push("DELIVERABLES CHECKLIST");
  const work = state.points.filter((p) => ["deliverable", "feature"].includes(p.topic) && isDone(p) && !p.excluded);
  work.forEach((p) => lines.push("[ ] " + p.value));
  if (!work.length) lines.push("[ ] To be confirmed");
  return lines.join("\n");
}

function refreshText() {
  const open = state.points.filter((p) => !isDone(p));
  $("questions").value = [...new Set(open.map((p) => p.question || `Can you confirm the ${p.title.toLowerCase()}?`))]
    .map((q, i) => `${i + 1}. ${q}`).join("\n") || "No open questions.";
  if (!state.briefEdited) state.brief = buildBrief();
  $("brief").value = state.brief;
  const blockers = [...new Set(open.filter((p) => state.blockerTopics.includes(p.topic)).map((p) => p.title))];
  const ready = $("ready");
  ready.className = "card " + (blockers.length ? "no" : "yes");
  ready.textContent = "";
  ready.append(el("h2", {}, blockers.length ? "Not ready to start" : "Ready to start"),
    el("p", {}, blockers.length ? "Still open: " + blockers.join(", ") + "." : "Scope, deadline, content and definition of done are confirmed."));
  save();
}

function render() {
  $("results").hidden = false;
  $("intro").hidden = true;
  $("retry").hidden = state.mode === "ai";
  highlight(null);
  renderPoints();
  $("changes").textContent = "";
  state.changes.forEach((c) => $("changes").append(el("li", {}, c)));
  refreshText();
}

$("brief").oninput = () => { state.brief = $("brief").value; state.briefEdited = true; save(); };
$("rebuild").onclick = () => {
  if (state.briefEdited && !confirm("Replace your edited brief with a new one?")) return;
  state.briefEdited = false;
  refreshText();
};
document.querySelectorAll("[data-copy]").forEach((button) => {
  button.onclick = async () => {
    const box = $(button.dataset.copy);
    try { await navigator.clipboard.writeText(box.value); }
    catch (e) { box.select(); document.execCommand("copy"); }
    const label = button.textContent;
    button.textContent = "Copied";
    setTimeout(() => (button.textContent = label), 1500);
  };
});
$("example").onclick = () => { $("request").value = EXAMPLE; $("request").focus(); };
$("clear").onclick = () => {
  state = null;
  try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
  $("request").value = $("reply").value = $("status").textContent = "";
  $("results").hidden = true;
  $("intro").hidden = false;
  $("retry").hidden = true;
};

try {
  state = JSON.parse(localStorage.getItem(KEY));
  if (state && !(Array.isArray(state.points) && Array.isArray(state.replies))) state = null; // damaged save
  if (state) { $("request").value = state.request; render(); }
} catch (e) { state = null; }

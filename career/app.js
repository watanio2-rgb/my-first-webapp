(function () {
  "use strict";
  const L = window.CareerLogic;
  const $ = (id) => document.getElementById(id);
  const KEY = "career-log-v1";
  const CATS = ["業務改善", "売上・成果", "品質", "顧客対応", "チーム・育成", "その他"];
  const PAGE = 30;

  // ---- 保存（このブラウザの localStorage のみ） ----
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || "null");
      if (d && Array.isArray(d.achievements) && Array.isArray(d.certs) && Array.isArray(d.sessions)) return d;
    } catch (e) { /* 壊れたデータは無視 */ }
    return { achievements: [], certs: [], sessions: [] };
  }
  let state = load();
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); render(); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => L.ymd(new Date());

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function showError(id, msg) { const e = $(id); e.textContent = msg || ""; e.hidden = !msg; }
  let toastTimer;
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 1800);
  }
  // 全角数字・カンマを許容し、正の整数のみ受け付ける
  function parseInt2(raw, max) {
    const s = String(raw).trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，]/g, "");
    if (!/^\d+$/.test(s)) return null;
    const n = Number(s);
    return n > 0 && n <= max ? n : null;
  }

  // ---- タブ ----
  const TITLES = {
    log: ["実績ログ", "帰り道に30秒。今日やったことを残す"],
    study: ["学習・資格", "勉強時間と目標資格の進み具合"],
    draft: ["面談準備", "期間で絞り込んで自己評価シートの下書きに"],
  };
  function showTab(name) {
    document.querySelectorAll(".tabbar button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === name)));
    document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== "tab-" + name));
    $("page-title").textContent = TITLES[name][0];
    $("page-sub").textContent = TITLES[name][1];
    if (name === "draft") renderDraft();
    window.scrollTo(0, 0);
    try { sessionStorage.setItem("career-tab", name); } catch (e) {}
  }
  document.querySelectorAll(".tabbar button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

  // =========================================================
  // 実績ログ
  // =========================================================
  let logCat = CATS[0];
  let editingId = null;
  let logLimit = PAGE;

  function renderCats() {
    const box = $("log-cats"); box.textContent = "";
    CATS.forEach((c) => {
      const b = el("button", null, c);
      b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(c === logCat));
      b.addEventListener("click", () => { logCat = c; renderCats(); });
      box.appendChild(b);
    });
  }

  function resetLogForm() {
    editingId = null;
    $("log-form").reset();
    $("log-date").value = today();
    $("log-form-title").textContent = "今日の実績";
    $("log-submit").textContent = "記録する";
    $("log-cancel").hidden = true;
    showError("log-error", "");
  }

  $("log-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const what = $("log-what").value.trim();
    const date = $("log-date").value;
    if (!what) return showError("log-error", "やったことを入力してください。");
    if (!L.isYmd(date)) return showError("log-error", "日付を正しく入力してください。");
    const data = { date, category: logCat, what, effect: $("log-effect").value.trim(), metric: $("log-metric").value.trim() };
    if (editingId) {
      const a = state.achievements.find((x) => x.id === editingId);
      if (a) Object.assign(a, data);
      toast("更新しました");
    } else {
      state.achievements.push({ id: uid(), createdAt: Date.now(), ...data });
      toast(data.metric ? "記録しました" : "記録しました（数字はあとで追記できます）");
    }
    resetLogForm();
    save();
  });
  $("log-cancel").addEventListener("click", resetLogForm);

  function editAchievement(a) {
    editingId = a.id;
    $("log-date").value = a.date;
    logCat = CATS.includes(a.category) ? a.category : "その他";
    renderCats();
    $("log-what").value = a.what;
    $("log-effect").value = a.effect || "";
    $("log-metric").value = a.metric || "";
    $("log-form-title").textContent = "実績を編集";
    $("log-submit").textContent = "更新する";
    $("log-cancel").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("log-what").focus();
  }

  function removeAchievement(a) {
    if (!confirm(`「${a.what}」を削除しますか？`)) return;
    state.achievements = state.achievements.filter((x) => x.id !== a.id);
    if (editingId === a.id) resetLogForm();
    save();
  }

  function renderLogList() {
    const q = $("log-search").value;
    const list = L.filterAchievements(state.achievements, { q }).reverse();
    $("log-count").textContent = `${state.achievements.length}件`;
    const ul = $("log-list"); ul.textContent = "";
    if (!list.length) {
      ul.appendChild(el("li", "empty", state.achievements.length ? "見つかりませんでした。" : "まだ記録がありません。上のフォームから1件目を記録しましょう。"));
    }
    list.slice(0, logLimit).forEach((a) => {
      const li = el("li");
      const info = el("div", "info");
      const meta = el("span", "meta");
      meta.appendChild(el("span", "tag", a.category || "その他"));
      meta.appendChild(document.createTextNode(L.fmtDate(a.date)));
      info.appendChild(meta);
      info.appendChild(el("span", "title", a.what));
      if (a.effect) info.appendChild(el("span", "sub", "→ " + a.effect));
      if (a.metric) info.appendChild(el("span", "metric", a.metric));
      else info.appendChild(el("span", "no-metric", "数字なし（あとで追記すると説得力が上がります）"));
      const act = el("div", "actions");
      const e = el("button", "icon-btn", "編集"); e.type = "button"; e.addEventListener("click", () => editAchievement(a));
      const d = el("button", "icon-btn danger", "削除"); d.type = "button"; d.addEventListener("click", () => removeAchievement(a));
      act.append(e, d);
      li.append(info, act);
      ul.appendChild(li);
    });
    $("log-more").hidden = list.length <= logLimit;
  }
  $("log-search").addEventListener("input", () => { logLimit = PAGE; renderLogList(); });
  $("log-more").addEventListener("click", () => { logLimit += PAGE; renderLogList(); });

  // =========================================================
  // 学習・資格
  // =========================================================
  let sessionLimit = PAGE;
  const certName = (id) => (state.certs.find((c) => c.id === id) || {}).name || "（削除された資格）";

  $("study-quick").addEventListener("click", (ev) => {
    const m = ev.target.dataset && ev.target.dataset.min;
    if (!m) return;
    $("study-min").value = m;
  });

  $("study-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const certId = $("study-cert").value;
    const date = $("study-date").value;
    const minutes = parseInt2($("study-min").value, 24 * 60);
    if (!state.certs.some((c) => c.id === certId)) return showError("study-error", "先に「目標資格」を追加してください。");
    if (!L.isYmd(date)) return showError("study-error", "日付を正しく入力してください。");
    if (minutes === null) return showError("study-error", "時間は1〜1440分の整数で入力してください。");
    state.sessions.push({ id: uid(), createdAt: Date.now(), certId, date, minutes, note: $("study-note").value.trim() });
    $("study-min").value = ""; $("study-note").value = "";
    showError("study-error", "");
    try { localStorage.setItem("career-last-cert", certId); } catch (e) {}
    toast(`${L.fmtMin(minutes)} 記録しました`);
    save();
  });

  $("cert-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const name = $("cert-name").value.trim();
    const examDate = $("cert-exam").value;
    const hoursRaw = $("cert-hours").value.trim();
    const allowRaw = $("cert-allowance").value.trim();
    if (!name) return showError("cert-error", "資格名を入力してください。");
    if (state.certs.some((c) => c.name === name)) return showError("cert-error", "同じ名前の資格がすでにあります。");
    if (examDate && !L.isYmd(examDate)) return showError("cert-error", "試験日を正しく入力してください。");
    const targetHours = hoursRaw ? parseInt2(hoursRaw, 10000) : null;
    if (hoursRaw && targetHours === null) return showError("cert-error", "目標学習時間は1〜10000の整数（時間）で入力してください。");
    const allowance = allowRaw ? parseInt2(allowRaw, 10000000) : null;
    if (allowRaw && allowance === null) return showError("cert-error", "資格手当は整数（円）で入力してください。");
    const c = { id: uid(), createdAt: Date.now(), name, examDate: examDate || null, targetHours, allowance, status: "studying", passedDate: null };
    state.certs.push(c);
    $("cert-form").reset();
    $("cert-add").open = false;
    showError("cert-error", "");
    try { localStorage.setItem("career-last-cert", c.id); } catch (e) {}
    toast("目標資格を追加しました");
    save();
  });

  function markPassed(c) {
    const d = prompt("合格日（例：2026-11-20）", today());
    if (d === null) return;
    if (!L.isYmd(d.trim())) return alert("日付は YYYY-MM-DD の形で入力してください。");
    c.status = "passed"; c.passedDate = d.trim();
    toast("合格おめでとうございます！");
    save();
  }
  function undoPassed(c) {
    if (!confirm(`「${c.name}」を学習中に戻しますか？`)) return;
    c.status = "studying"; c.passedDate = null; save();
  }
  function removeCert(c) {
    const n = state.sessions.filter((s) => s.certId === c.id).length;
    if (!confirm(`「${c.name}」を削除しますか？` + (n ? `\nこの資格の学習記録 ${n}件 も削除されます。` : ""))) return;
    state.certs = state.certs.filter((x) => x.id !== c.id);
    state.sessions = state.sessions.filter((s) => s.certId !== c.id);
    save();
  }
  function removeSession(s) {
    if (!confirm(`${L.fmtDate(s.date)} ${certName(s.certId)}（${L.fmtMin(s.minutes)}）を削除しますか？`)) return;
    state.sessions = state.sessions.filter((x) => x.id !== s.id);
    save();
  }

  function renderStudy() {
    const t = today();
    // 資格セレクト
    const sel = $("study-cert"); const prev = sel.value || localStorage.getItem("career-last-cert");
    sel.textContent = "";
    const active = state.certs.filter((c) => c.status === "studying");
    const opts = active.length ? active : state.certs;
    if (!opts.length) { const o = el("option", null, "（まず下で目標資格を追加）"); o.value = ""; sel.appendChild(o); }
    opts.forEach((c) => { const o = el("option", null, c.name); o.value = c.id; sel.appendChild(o); });
    if (opts.some((c) => c.id === prev)) sel.value = prev;

    // 資格手当
    const passed = state.certs.filter((c) => c.status === "passed" && c.allowance);
    const pending = state.certs.filter((c) => c.status === "studying" && c.allowance);
    const al = $("allowance"); al.textContent = "";
    if (passed.length || pending.length) {
      al.hidden = false;
      const sum = (a) => a.reduce((t, c) => t + c.allowance, 0);
      if (passed.length) { al.append("獲得済みの資格手当 月額 "); al.appendChild(el("b", null, sum(passed).toLocaleString("ja-JP") + "円")); al.appendChild(el("br")); }
      if (pending.length) al.append(`学習中の資格に合格すると さらに月額 ${sum(pending).toLocaleString("ja-JP")}円（年 ${(sum(pending) * 12).toLocaleString("ja-JP")}円）`);
    } else al.hidden = true;

    // 資格一覧（学習中→合格の順、試験日が近い順）
    const ul = $("cert-list"); ul.textContent = "";
    if (!state.certs.length) ul.appendChild(el("li", "empty", "目標資格がまだありません。「＋ 目標資格を追加」から登録してください。"));
    const sorted = state.certs.slice().sort((a, b) =>
      (a.status === b.status ? 0 : a.status === "studying" ? -1 : 1) || (a.examDate || "9999") .localeCompare(b.examDate || "9999"));
    sorted.forEach((c) => {
      const st = L.certStats(c, state.sessions, t);
      const li = el("li", "cert" + (c.status === "passed" ? " passed" : ""));
      const head = el("div", "cert-head");
      head.appendChild(el("span", "cert-name", c.name));
      if (c.status === "passed") head.appendChild(el("span", "badge passed", `合格 ${L.fmtDate(c.passedDate)}`));
      else if (st.daysLeft != null) {
        const txt = st.daysLeft > 0 ? `試験まで${st.daysLeft}日` : st.daysLeft === 0 ? "今日が試験日" : "試験日を過ぎています";
        head.appendChild(el("span", "badge" + (st.daysLeft <= 14 ? " urgent" : ""), txt));
      }
      li.appendChild(head);
      if (st.progress != null) {
        const bar = el("div", "bar"); const fill = el("span"); fill.style.width = Math.round(st.progress * 100) + "%";
        bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuenow", String(Math.round(st.progress * 100)));
        bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
        bar.appendChild(fill); li.appendChild(bar);
      }
      const nums = el("div", "cert-nums");
      const num = (label, val) => { const s = el("span", null, label + " "); s.appendChild(el("b", null, val)); nums.appendChild(s); };
      num("累計", L.fmtMin(st.totalMin) + (c.targetHours ? ` / ${c.targetHours}時間` : ""));
      if (st.progress != null) num("達成", Math.floor(st.progress * 100) + "%");
      num("直近7日", L.fmtMin(st.weekMin));
      if (c.status === "studying" && st.perDayMin) num("1日あたり必要", "約" + L.fmtMin(st.perDayMin));
      if (c.allowance) num("手当", `月${c.allowance.toLocaleString("ja-JP")}円`);
      li.appendChild(nums);
      const act = el("div", "cert-actions");
      const btn = (txt, cls, fn) => { const b = el("button", "icon-btn" + (cls ? " " + cls : ""), txt); b.type = "button"; b.addEventListener("click", fn); act.appendChild(b); };
      if (c.status === "studying") btn("合格した", null, () => markPassed(c));
      else btn("学習中に戻す", null, () => undoPassed(c));
      btn("削除", "danger", () => removeCert(c));
      li.appendChild(act);
      ul.appendChild(li);
    });

    // 学習履歴
    const list = state.sessions.slice().sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));
    const sl = $("session-list"); sl.textContent = "";
    if (!list.length) sl.appendChild(el("li", "empty", "まだ学習記録がありません。"));
    list.slice(0, sessionLimit).forEach((s) => {
      const li = el("li"); const info = el("div", "info");
      info.appendChild(el("span", "meta", L.fmtDate(s.date)));
      info.appendChild(el("span", "title", `${certName(s.certId)}　${L.fmtMin(s.minutes)}`));
      if (s.note) info.appendChild(el("span", "sub", s.note));
      const d = el("button", "icon-btn danger", "削除"); d.type = "button"; d.addEventListener("click", () => removeSession(s));
      li.append(info, d); sl.appendChild(li);
    });
    $("session-more").hidden = list.length <= sessionLimit;
  }
  $("session-more").addEventListener("click", () => { sessionLimit += PAGE; renderStudy(); });

  // =========================================================
  // 面談準備（下書き）
  // =========================================================
  let preset = "half";
  function applyPreset(key) {
    preset = key;
    const p = L.periodPreset(key, today());
    $("draft-from").value = p.from; $("draft-to").value = p.to;
    renderDraft();
  }
  $("period-presets").addEventListener("click", (ev) => { if (ev.target.dataset && ev.target.dataset.preset) applyPreset(ev.target.dataset.preset); });
  ["draft-from", "draft-to"].forEach((id) => $(id).addEventListener("change", () => { preset = null; renderDraft(); }));
  $("draft-study").addEventListener("change", renderDraft);
  $("draft-regen").addEventListener("click", () => { renderDraft(); toast("作り直しました"); });

  function renderDraft() {
    document.querySelectorAll("#period-presets button").forEach((b) => b.classList.toggle("on", b.dataset.preset === preset));
    let from = $("draft-from").value || null, to = $("draft-to").value || null;
    if (from && to && from > to) [from, to] = [to, from];
    const r = L.buildDraft({ achievements: state.achievements, certs: state.certs, sessions: state.sessions, from, to, includeStudy: $("draft-study").checked });
    $("draft-text").value = r.text;
    $("d-count").textContent = r.count + "件";
    $("d-metric").textContent = r.withMetric + "件";
    const note = $("d-nometric"); note.textContent = "";
    if (r.noMetric) {
      note.hidden = false;
      note.append(`数字のない実績が${r.noMetric}件あります。件数・時間・金額・％などを追記すると評価で伝わりやすくなります。`);
      const ul = el("ul");
      L.filterAchievements(state.achievements, { from, to }).filter((a) => !a.metric).slice(0, 5).forEach((a) => {
        const li = el("li"); const link = el("a", null, `${L.fmtDate(a.date)} ${a.what}`); link.href = "#";
        link.addEventListener("click", (ev) => { ev.preventDefault(); showTab("log"); editAchievement(a); $("log-metric").focus(); });
        li.appendChild(link); ul.appendChild(li);
      });
      note.appendChild(ul);
    } else note.hidden = true;
  }

  $("draft-copy").addEventListener("click", async () => {
    const txt = $("draft-text").value;
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { $("draft-text").select(); document.execCommand("copy"); }
    toast("コピーしました");
  });

  // ---- バックアップ ----
  $("export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "career-log", version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `career-log-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("import").addEventListener("change", async (ev) => {
    const f = ev.target.files[0]; ev.target.value = "";
    if (!f) return;
    const msg = $("data-msg");
    try {
      const d = JSON.parse(await f.text());
      if (!Array.isArray(d.achievements) || !Array.isArray(d.certs) || !Array.isArray(d.sessions)) throw new Error("format");
      if (!confirm(`実績${d.achievements.length}件・資格${d.certs.length}件・学習${d.sessions.length}件 を読み込みます。\n今このスマホにあるデータは置き換えられます。よろしいですか？`)) return;
      state = { achievements: d.achievements, certs: d.certs, sessions: d.sessions };
      save();
      msg.textContent = "読み込みました。"; msg.hidden = false;
    } catch (e) {
      msg.textContent = "このファイルは読み込めませんでした（このアプリで書き出したファイルを選んでください）。"; msg.hidden = false;
    }
  });

  // ---- 全体描画 ----
  function render() {
    renderLogList();
    renderStudy();
    if (!$("tab-draft").hidden) renderDraft();
  }

  // 起動
  renderCats();
  resetLogForm();
  $("study-date").value = today();
  applyPreset("half");
  render();
  let startTab = "log";
  try { startTab = sessionStorage.getItem("career-tab") || "log"; } catch (e) {}
  showTab(TITLES[startTab] ? startTab : "log");
})();

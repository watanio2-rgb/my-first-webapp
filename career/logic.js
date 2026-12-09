// 実績ログ・学習トラッカーの計算ロジック（画面から独立。入力された記録だけを使い、推測で補わない）
(function (global) {
  "use strict";

  // ---- 日付（"YYYY-MM-DD" 文字列で扱う） ----
  const pad = (n) => String(n).padStart(2, "0");
  function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseYmd(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
  function addDays(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
  function isYmd(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseYmd(s)) === s; }
  function fmtDate(s) { return s.replace(/-/g, "/"); }

  /** 期間プリセット。today は "YYYY-MM-DD"。上期=4〜9月、下期=10〜3月（日本の一般的な会計年度） */
  function periodPreset(key, today) {
    const d = parseYmd(today);
    const y = d.getFullYear(), m = d.getMonth() + 1;
    switch (key) {
      case "3m": { const s = new Date(y, m - 1 - 3, d.getDate()); return { from: addDays(ymd(s), 1), to: today }; }
      case "6m": { const s = new Date(y, m - 1 - 6, d.getDate()); return { from: addDays(ymd(s), 1), to: today }; }
      case "half": {
        if (m >= 4 && m <= 9) return { from: `${y}-04-01`, to: `${y}-09-30` };
        const fy = m >= 10 ? y : y - 1;
        return { from: `${fy}-10-01`, to: `${fy + 1}-03-31` };
      }
      case "prevhalf": {
        if (m >= 4 && m <= 9) return { from: `${y - 1}-10-01`, to: `${y}-03-31` };
        const fy = m >= 10 ? y : y - 1;
        return { from: `${fy}-04-01`, to: `${fy}-09-30` };
      }
      case "fy": { const fy = m >= 4 ? y : y - 1; return { from: `${fy}-04-01`, to: `${fy + 1}-03-31` }; }
      case "year": return { from: `${y}-01-01`, to: `${y}-12-31` };
      default: return null;
    }
  }

  function inPeriod(date, from, to) { return (!from || date >= from) && (!to || date <= to); }

  // ---- 実績ログ ----
  function filterAchievements(list, { from, to, category, q } = {}) {
    const query = (q || "").trim().toLowerCase();
    return list
      .filter((a) => inPeriod(a.date, from, to))
      .filter((a) => !category || a.category === category)
      .filter((a) => !query || [a.what, a.effect, a.metric, a.category].some((t) => (t || "").toLowerCase().includes(query)))
      .slice()
      .sort((a, b) => (a.date === b.date ? (a.createdAt || 0) - (b.createdAt || 0) : a.date < b.date ? -1 : 1));
  }

  // ---- 学習 ----
  /** 資格ごとの集計。sessions: {certId, date, minutes} */
  function certStats(cert, sessions, today) {
    const mine = sessions.filter((s) => s.certId === cert.id);
    const totalMin = mine.reduce((t, s) => t + s.minutes, 0);
    const weekFrom = addDays(today, -6);
    const weekMin = mine.filter((s) => inPeriod(s.date, weekFrom, today)).reduce((t, s) => t + s.minutes, 0);
    const targetMin = cert.targetHours ? cert.targetHours * 60 : 0;
    const res = {
      totalMin, weekMin, sessions: mine.length,
      progress: targetMin ? Math.min(1, totalMin / targetMin) : null,
      remainMin: targetMin ? Math.max(0, targetMin - totalMin) : null,
      daysLeft: null, perDayMin: null,
    };
    if (cert.examDate && cert.status === "studying") {
      const dl = daysBetween(today, cert.examDate);
      res.daysLeft = dl;
      if (dl > 0 && res.remainMin != null) res.perDayMin = Math.ceil(res.remainMin / dl);
    }
    return res;
  }

  function studySummary(certs, sessions, from, to) {
    const inP = sessions.filter((s) => inPeriod(s.date, from, to));
    const byCert = {};
    inP.forEach((s) => (byCert[s.certId] = (byCert[s.certId] || 0) + s.minutes));
    return {
      totalMin: inP.reduce((t, s) => t + s.minutes, 0),
      byCert: certs.filter((c) => byCert[c.id]).map((c) => ({ name: c.name, minutes: byCert[c.id] })),
      passed: certs.filter((c) => c.status === "passed" && c.passedDate && inPeriod(c.passedDate, from, to)),
    };
  }

  function fmtMin(min) {
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return `${m}分`;
    return m ? `${h}時間${m}分` : `${h}時間`;
  }

  // ---- 自己評価シートの下書き ----
  function buildDraft({ achievements, certs, sessions, from, to, includeStudy = true }) {
    const list = filterAchievements(achievements, { from, to });
    const lines = [];
    lines.push(`【対象期間】${from ? fmtDate(from) : "最初"} 〜 ${to ? fmtDate(to) : "現在"}`);
    lines.push("");
    lines.push("■ 主な成果・取り組み");
    if (!list.length) lines.push("（この期間の実績ログはありません）");
    const groups = [];
    list.forEach((a) => {
      const key = a.category || "その他";
      let g = groups.find((x) => x.key === key);
      if (!g) groups.push((g = { key, items: [] }));
      g.items.push(a);
    });
    groups.forEach((g) => {
      lines.push("");
      lines.push(`【${g.key}】（${g.items.length}件）`);
      g.items.forEach((a) => {
        lines.push(`・${a.what}（${fmtDate(a.date).slice(5)}）`);
        if (a.effect) lines.push(`　→ 効果：${a.effect}`);
        if (a.metric) lines.push(`　→ 数字：${a.metric}`);
      });
    });

    if (includeStudy) {
      const st = studySummary(certs, sessions, from, to);
      if (st.totalMin || st.passed.length) {
        lines.push("");
        lines.push("■ 自己啓発・資格");
        if (st.totalMin) {
          lines.push(`・学習時間 合計${fmtMin(st.totalMin)}`);
          st.byCert.forEach((c) => lines.push(`　- ${c.name}：${fmtMin(c.minutes)}`));
        }
        st.passed.forEach((c) => lines.push(`・${c.name} 合格（${fmtDate(c.passedDate)}）`));
      }
    }

    const noMetric = list.filter((a) => !a.metric).length;
    return {
      text: lines.join("\n"),
      count: list.length,
      withMetric: list.length - noMetric,
      noMetric,
    };
  }

  const api = { ymd, addDays, daysBetween, isYmd, fmtDate, fmtMin, periodPreset, filterAchievements, certStats, studySummary, buildDraft };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.CareerLogic = api;
})(this);

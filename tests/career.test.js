const assert = require("assert");
const L = require("../career/logic.js");

// 期間プリセット（上期=4〜9月、下期=10〜3月）
assert.deepStrictEqual(L.periodPreset("half", "2026-12-09"), { from: "2026-10-01", to: "2027-03-31" });
assert.deepStrictEqual(L.periodPreset("half", "2027-02-01"), { from: "2026-10-01", to: "2027-03-31" });
assert.deepStrictEqual(L.periodPreset("half", "2026-06-15"), { from: "2026-04-01", to: "2026-09-30" });
assert.deepStrictEqual(L.periodPreset("prevhalf", "2026-12-09"), { from: "2026-04-01", to: "2026-09-30" });
assert.deepStrictEqual(L.periodPreset("prevhalf", "2026-06-15"), { from: "2025-10-01", to: "2026-03-31" });
assert.deepStrictEqual(L.periodPreset("fy", "2027-01-10"), { from: "2026-04-01", to: "2027-03-31" });
assert.deepStrictEqual(L.periodPreset("3m", "2026-12-09"), { from: "2026-09-10", to: "2026-12-09" });
assert.deepStrictEqual(L.periodPreset("year", "2026-12-09"), { from: "2026-01-01", to: "2026-12-31" });

assert.ok(L.isYmd("2026-02-28"));
assert.ok(!L.isYmd("2026-02-30"));
assert.strictEqual(L.fmtMin(45), "45分");
assert.strictEqual(L.fmtMin(120), "2時間");
assert.strictEqual(L.fmtMin(95), "1時間35分");

// 実績の絞り込み（期間の端を含む・古い順）
const ach = [
  { id: "1", date: "2026-10-01", category: "業務改善", what: "テンプレ作成", effect: "回答品質が均一に", metric: "15分→5分", createdAt: 1 },
  { id: "2", date: "2026-09-30", category: "品質", what: "前期の仕事", effect: "", metric: "", createdAt: 2 },
  { id: "3", date: "2026-11-15", category: "業務改善", what: "定例の自動化", effect: "", metric: "", createdAt: 3 },
  { id: "4", date: "2026-10-20", category: "売上・成果", what: "新規受注", effect: "", metric: "300万円", createdAt: 4 },
];
let f = L.filterAchievements(ach, { from: "2026-10-01", to: "2027-03-31" });
assert.deepStrictEqual(f.map((a) => a.id), ["1", "4", "3"]);
assert.deepStrictEqual(L.filterAchievements(ach, { q: "自動化" }).map((a) => a.id), ["3"]);

// 学習集計
const certs = [
  { id: "c1", name: "AWS SAA", targetHours: 10, examDate: "2026-12-19", status: "studying" },
  { id: "c2", name: "基本情報", status: "passed", passedDate: "2026-11-01" },
];
const ses = [
  { certId: "c1", date: "2026-12-09", minutes: 60 },
  { certId: "c1", date: "2026-12-03", minutes: 60 },
  { certId: "c1", date: "2026-12-02", minutes: 120 }, // 直近7日の外
  { certId: "c2", date: "2026-08-01", minutes: 30 },
];
const st = L.certStats(certs[0], ses, "2026-12-09");
assert.strictEqual(st.totalMin, 240);
assert.strictEqual(st.weekMin, 120);
assert.strictEqual(st.progress, 0.4);
assert.strictEqual(st.remainMin, 360);
assert.strictEqual(st.daysLeft, 10);
assert.strictEqual(st.perDayMin, 36);
// 目標時間なしなら進捗は出さない（推測しない）
assert.strictEqual(L.certStats({ id: "c2", status: "passed" }, ses, "2026-12-09").progress, null);

// 下書き
const d = L.buildDraft({ achievements: ach, certs, sessions: ses, from: "2026-10-01", to: "2027-03-31" });
assert.strictEqual(d.count, 3);
assert.strictEqual(d.withMetric, 2);
assert.strictEqual(d.noMetric, 1);
assert.ok(d.text.includes("【対象期間】2026/10/01 〜 2027/03/31"));
assert.ok(d.text.includes("【業務改善】（2件）"));
assert.ok(d.text.includes("・テンプレ作成（10/01）\n　→ 効果：回答品質が均一に\n　→ 数字：15分→5分"));
assert.ok(!d.text.includes("前期の仕事"));
assert.ok(d.text.includes("・学習時間 合計4時間"));
assert.ok(d.text.includes("・基本情報 合格（2026/11/01）"));
assert.ok(!L.buildDraft({ achievements: ach, certs, sessions: ses, from: "2026-10-01", to: "2027-03-31", includeStudy: false }).text.includes("自己啓発"));
assert.ok(L.buildDraft({ achievements: [], certs: [], sessions: [], from: "2026-01-01", to: "2026-01-31" }).text.includes("実績ログはありません"));

console.log("career tests passed");

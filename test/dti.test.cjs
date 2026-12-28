"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../assets/dti.js");
const R = require("../assets/rules.js");

const nm = (dominant, descriptor, owner) => ({ dominant, descriptor, owner: owner || "" });
const codes = (r) => r.findings.map((f) => f.level + ":" + f.code);
const here = (o) => Object.assign({ label: "", region: "IVA", province: "Rizal", city: "Antipolo", barangay: "San Isidro", when: "now" }, o);
// Every tick a ready case needs, signed for the state it is given.
function tickAll(s) {
  const v = D.verdict(s); const ticks = {};
  v.open.concat(v.done).forEach((i) => { if (!i.answer) ticks[i.code] = { sig: i.sig, date: "2026-12-29" }; });
  return Object.assign({}, s, { ticks });
}
const ready = () => ({ name: nm("Aling Nena's", "Bakery"), compareText: "", places: [here()],
  applicant: { nationality: "filipino", adult: "yes", filer: "self" }, over: {}, watch: [] });

// Risk 1: saying a name is fine when this tool cannot see DTI's register or IPOPHL.
test("never ready until the user has searched BNRS and IPOPHL for this exact name", () => {
  const v = D.verdict(ready());
  assert.equal(v.status, "not-yet");
  assert.ok(v.open.some((i) => i.code === "bnrs-search"));
  assert.ok(v.open.some((i) => i.code === "ipophl"));
  assert.equal(v.compare.compared, 0, "no names compared is reported as zero, not as 'no matches found'");
  const t = tickAll(ready());
  assert.equal(D.verdict(t).status, "ready");
  // Changing the name afterwards voids every name tick (a search done for another name proves nothing).
  t.name = nm("Aling Nena's", "Bakeshop");
  const v2 = D.verdict(t);
  assert.equal(v2.status, "not-yet");
  assert.deepEqual(v2.open.map((i) => i.code).sort(), ["bnrs-search", "grounds", "ipophl"]);
});

test("a blank name gives no verdict but a block, never a pass", () => {
  const s = tickAll(ready()); s.name = nm("  ", "");
  const v = D.verdict(s);
  assert.equal(v.status, "no-go");
  assert.ok(v.blocks.some((b) => b.code === "no-name"));
  assert.ok(D.checkName(nm("", "")).empty);
});

// Risk 4: restricted words hidden by case, punctuation, hyphens or plural; and no false hit inside another word.
test("restricted words are found however they are typed", () => {
  assert.ok(codes(D.checkName(nm("JUAN'S", "Trading Company"))).includes("fail:restricted:company"));
  assert.ok(codes(D.checkName(nm("Juan", "Bakery INCORPORATED,"))).includes("fail:restricted:incorporated"));
  assert.ok(codes(D.checkName(nm("Juan Co-operative", "Store"))).includes("fail:restricted:cooperative"));
  assert.ok(codes(D.checkName(nm("Juan", "Bakery Corporations"))).includes("fail:restricted:corporation"));
  assert.ok(codes(D.checkName(nm("Juan & Co.", "Bakery"))).includes("warn:abbrev:co"));
  assert.ok(codes(D.checkName(nm("Juan", "Trading Inc"))).includes("warn:abbrev:inc"));
  assert.ok(codes(D.checkName(nm("Juan Co-op", "Store"))).includes("warn:abbrev:coop"));
  // no false positives inside other words
  const clean = D.checkName(nm("Coopers Incognito", "Corporate Gifts Shop"));
  assert.deepEqual(codes(clean).filter((c) => /restricted|abbrev/.test(c)), []);
});

test("structure: a missing dominant portion or descriptor is a block, generic-only and watch-list words are warnings", () => {
  assert.ok(codes(D.checkName(nm("", "Bakery"))).includes("fail:no-dominant"));
  assert.ok(codes(D.checkName(nm("Rosa", ""))).includes("fail:no-descriptor"));
  assert.ok(codes(D.checkName(nm("The", "Drugstore"))).includes("warn:generic"));
  assert.ok(codes(D.checkName(nm("Health Care", "Health Care Clinic"))).includes("warn:generic"));
  assert.ok(!codes(D.checkName(nm("Rosa", "Health Care Clinic"))).includes("warn:generic"));
  assert.ok(codes(D.checkName(nm("RedCross", "Pharmacy"))).includes("warn:watch:redcross"));
  assert.ok(codes(D.checkName(nm("N.B.I.", "Private Investigation Services"))).includes("warn:watch:nbi"));
  assert.ok(!codes(D.checkName(nm("Crisis", "Counselling Services"))).includes("warn:watch:isis"), "isis inside crisis is not a hit");
  const extra = [{ phrase: "Pilipinas", ground: "3.8", note: "my own check" }];
  assert.ok(codes(D.checkName(nm("Pilipinas", "Lechon House"), extra)).includes("warn:watch:pilipinas"));
  assert.ok(codes(D.checkName(nm("Juan dela Cruz", "", "Juan Dela Cruz"))).includes("info:true-name"));
  // every seeded watch phrase points at a real ground
  R.WATCH.forEach((w) => assert.ok(R.GROUNDS.some((g) => g.ref === w.ground)));
});

// Risk 5: one name typed two ways counted as two names.
test("names you listed are compared after removing case, spacing, punctuation and filler words", () => {
  const me = nm("Juan's", "Bakery");
  const r = D.compareNames(me, ["JUANS BAKERY", "Juan Bakeries", "The Juan's Bakery", "Juan's Bakeshop", "Juans Bakary",
    "Maria's Bakery", "", "juans   bakery"].join("\n"));
  const by = Object.fromEntries(r.matches.map((m) => [m.name, m.kind]));
  assert.equal(r.compared, 6, "blank and duplicate lines are not counted");
  assert.equal(by["JUANS BAKERY"], "identical");
  assert.equal(by["Juan Bakeries"], "look-alike");
  assert.equal(by["The Juan's Bakery"], "look-alike");
  assert.equal(by["Juan's Bakeshop"], "same-dominant");
  assert.equal(by["Juans Bakary"], "look-alike");
  assert.equal(by["Maria's Bakery"], undefined);
  const s = tickAll(ready()); s.name = me; s.compareText = "JUANS BAKERY";
  assert.equal(D.verdict(s).status, "no-go", "an identical listed name blocks");
});

// Risk 2: too narrow a scope.
test("scope covers every place over the validity period, keyed by region, province and city", () => {
  assert.equal(D.pickScope([here(), here({ barangay: "Brgy. San Isidro" })]).all, "barangay");
  assert.equal(D.pickScope([here(), here({ barangay: "Dela Paz" })]).all, "city");
  assert.equal(D.pickScope([here(), here({ city: "Cainta", barangay: "San Juan" })]).all, "regional");
  assert.equal(D.pickScope([here(), here({ region: "NCR", province: "", city: "Quezon City" })]).all, "national");
  // Same barangay name, different cities: not one barangay.
  assert.equal(D.pickScope([here({ barangay: "Poblacion" }), here({ city: "Taytay", barangay: "Poblacion" })]).all, "regional");
  // Same municipality name in two provinces of one region (San Jose, Tarlac vs San Jose, Nueva Ecija is not the same place).
  assert.equal(D.pickScope([here({ region: "III", province: "Tarlac", city: "San Jose" }), here({ region: "III", province: "Batangas", city: "San Jose" })]).all, "regional");
  // A branch planned later in the 5 years widens the scope; the "now only" scope is shown beside it.
  const p = D.pickScope([here(), here({ when: "later", city: "Cebu City", province: "Cebu", region: "VII" })]);
  assert.equal(p.all, "national"); assert.equal(p.now, "barangay");
  // Blank barangay: barangay scope is impossible.
  const nb = D.pickScope([here({ barangay: "" })]);
  assert.equal(nb.all, "city"); assert.deepEqual(nb.noBarangay, ["Place 1"]);
  // One incomplete row means no scope at all, rather than a scope from the rows that happen to be complete.
  const bad = D.pickScope([here(), here({ region: "" }), here({ when: "soon" })]);
  assert.equal(bad.all, null); assert.equal(bad.errors.length, 2);
  assert.equal(D.pickScope([]).all, null);
  assert.equal(D.pickScope([here({ region: "IV-A" })]).all, null, "unknown region code is refused");
});

test("look-alike place spellings are named, and never merged into a narrower scope", () => {
  const p = D.pickScope([here({ city: "Quezon City", region: "NCR", province: "" }), here({ city: "City of Quezon", region: "NCR", province: "" })]);
  assert.equal(p.all, "regional", "as typed they are two cities");
  assert.equal(p.lookalikes.length, 1);
  const s = tickAll(ready()); s.places = [here(), here({ barangay: "San Isidrо" /* Cyrillic o */ }), here({ barangay: "San Isdro" })];
  const v = D.verdict(s);
  assert.ok(v.open.some((i) => i.code.startsWith("ack:place:")), "look-alike barangays must be acknowledged");
  const q = D.pickScope([here({ region: "III", province: "Tarlac", city: "San Jose" }), here({ region: "III", province: "", city: "San Jose" })]);
  assert.equal(q.errors.length, 1, "province is required outside NCR");
});

test("Rule V reading: who else can still take the name", () => {
  assert.match(D.othersMayRegister("barangay"), /another barangay of your city/);
  assert.match(D.othersMayRegister("national"), /No later application/);
  assert.equal(D.othersMayRegister("x"), "");
});

// Risk 3: a wrong fee.
test("fee = scope fee + ₱30 stamp tax, in centavos, from the DTI figures", () => {
  const f = D.figures({});
  assert.deepEqual(f.edited, []);
  const want = { barangay: 23000, city: 53000, regional: 103000, national: 203000 };
  Object.keys(want).forEach((k) => assert.equal(D.fee(k, f).totalC, want[k]));
  assert.equal(D.formatPeso(203000), "₱2,030.00");
  assert.equal(D.formatPeso(5), "₱0.05");
  const v = D.verdict(ready());
  assert.equal(v.fee.totalC, 23000);
  const fc = v.open.find((i) => i.code === "fee-checked");
  assert.match(fc.text, /₱200\.00 \+ stamp tax ₱30\.00 = ₱230\.00/);
});

test("an edited figure is reported, a bad one blocks, and a fee tick lapses when the fee changes", () => {
  const f = D.figures({ national: "2,500", dst: "" });
  assert.equal(f.v.national, 250000);
  assert.deepEqual(f.edited, ["National ₱2,500.00 (DTI: ₱2,000.00)"]);
  assert.equal(D.figures({ national: "2000.00" }).edited.length, 0, "typing the same figure is not an edit");
  const s = tickAll(ready());
  assert.equal(D.verdict(s).status, "ready");
  s.over = { barangay: "250" };
  assert.ok(D.verdict(s).open.some((i) => i.code === "fee-checked"), "fee changed: the old 'checked' tick no longer applies");
  s.over = { barangay: "2,5" };
  assert.equal(D.verdict(s).status, "no-go");
  assert.equal(D.verdict(s).fee, null, "no fee shown from a figure that could not be read");
});

// Risk 6: a number read wrongly.
test("money parser: commas only as thousands separators", () => {
  assert.equal(D.parsePeso("2,000"), 200000);
  assert.equal(D.parsePeso("₱ 1,00,000"), 10000000);
  assert.equal(D.parsePeso("100,000.50"), 10000050);
  assert.equal(D.parsePeso("30"), 3000);
  assert.equal(D.parsePeso(""), null);
  for (const bad of ["1,5", "1,00,00", "80,50", "2.000,00", "-30", "1.234", "abc", "1,0000"]) assert.throws(() => D.parsePeso(bad), bad);
  assert.throws(() => D.parsePeso("1,5"), /comma can only separate thousands/);
});

test("applicant rules: age, nationality and the documents each needs", () => {
  const base = tickAll(ready());
  assert.equal(D.verdict(Object.assign({}, base, { applicant: { nationality: "filipino", adult: "no", filer: "self" } })).status, "no-go");
  const f = D.verdict(Object.assign({}, base, { applicant: { nationality: "foreign", adult: "yes", filer: "self" } }));
  assert.ok(f.open.some((i) => i.code === "q-authority")); assert.ok(f.info.some((i) => i.code === "office"));
  assert.equal(D.verdict(Object.assign({}, base, { applicant: { nationality: "foreign", adult: "yes", authority: "no", filer: "self" } })).status, "no-go");
  const r = D.verdict(Object.assign({}, base, { applicant: { nationality: "refugee", adult: "yes", authority: "no", filer: "self" } }));
  assert.ok(r.blocks.some((b) => /DOJ/.test(b.text)));
  const rep = D.verdict(Object.assign({}, base, { applicant: { nationality: "filipino", adult: "yes", filer: "rep" } }));
  assert.ok(rep.open.some((i) => i.code === "rep-letter"));
  const none = D.verdict(Object.assign({}, base, { applicant: {} }));
  assert.deepEqual(none.open.filter((i) => i.answer).map((i) => i.code).sort(), ["q-adult", "q-filer", "q-nationality"]);
});

test("rules file: four scopes narrowest first, 11 grounds, 18 regions with unique codes", () => {
  assert.deepEqual(R.SCOPES, ["barangay", "city", "regional", "national"]);
  assert.equal(R.GROUNDS.length, 11);
  assert.equal(R.REGIONS.length, 18);
  assert.equal(new Set(R.REGIONS.map((r) => r[0])).size, 18);
  R.FEES.forEach((f) => assert.ok(Number.isInteger(f.centavos) && f.src.startsWith("https://bnrs.dti.gov.ph/")));
});

// Review 29 Dec 2026: BNRS judges availability per territorial scope (Rule V s1), so a search ticked at one
// scope must not carry over when the places, and so the scope, change.
test("the BNRS search tick is tied to the scope as well as the name", () => {
  const s = tickAll(ready());
  assert.equal(D.verdict(s).status, "ready");
  assert.match(D.verdict(s).done.find((i) => i.code === "bnrs-search").text, /with Barangay scope selected/);
  s.places = [here(), here({ when: "later", city: "Cainta", barangay: "San Juan" })];
  const v = D.verdict(s);
  assert.equal(v.scope.all, "regional");
  const open = v.open.find((i) => i.code === "bnrs-search");
  assert.ok(open, "a Barangay-scope search does not show the name free at Regional scope");
  assert.match(open.text, /with Regional scope selected/);
});

// Review: Rule IV s1 says the dominant portion and descriptor come "in no particular order".
test("a listed name with the same words in another order is a look-alike, not a clean result", () => {
  const r = D.compareNames(nm("Aling Nena's", "Sari-Sari Store"), "Sari-Sari Store Aling Nena's\nNena Sari Sari");
  assert.deepEqual(r.matches.map((m) => [m.name, m.kind]), [["Sari-Sari Store Aling Nena's", "look-alike"]]);
  const s = tickAll(ready()); s.compareText = "Bakery Aling Nena's";
  assert.ok(D.verdict(s).open.some((i) => i.code === "ack:cmp:bakeryalingnenas"));
});

// Review: the user picks the region, so a region that cannot hold the province would give a wrong scope.
test("a Negros or Siquijor place outside NIR, and one province under two regions, must be checked", () => {
  const nir = D.pickScope([here({ region: "VI", province: "Negros Occidental", city: "Bacolod City", barangay: "Taculing" }),
    here({ region: "VI", province: "Iloilo", city: "Iloilo City", barangay: "Jaro" })]);
  assert.equal(nir.all, "regional", "as typed: one region");
  assert.ok(nir.lookalikes.some((l) => /Negros Island Region/.test(l.text) && l.ref === "RA 12000 (2024)"));
  assert.equal(D.pickScope([here({ region: "NIR", province: "Negros Occidental", city: "Bacolod City" })]).lookalikes.length, 0);
  const two = D.pickScope([here(), here({ region: "NCR", province: "Rizal", city: "Cainta", when: "later" })]);
  assert.equal(two.all, "national");
  assert.ok(two.lookalikes.some((l) => /entered under two regions/.test(l.text)));
  const s = tickAll(ready()); s.places = [here(), here({ region: "NCR", province: "Rizal", city: "Cainta" })];
  assert.ok(D.verdict(s).open.some((i) => i.code.startsWith("ack:place:region")), "it blocks READY until acknowledged");
});

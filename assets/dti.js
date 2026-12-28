/* DTI Business-Name Registration Readiness — pure engine. No DOM, no network.
   Money is integer centavos. Rules and figures live in rules.js. Browser global or CommonJS. */
(function (root) {
  "use strict";
  var R = (typeof module !== "undefined" && module.exports) ? require("./rules.js") : root.DtiRules;

  // ---- text ----
  function fold(s) {
    return String(s == null ? "" : s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ");
  }
  // Apostrophes and full stops join ("Juan's" -> "juans", "Inc." -> "inc"); any other mark splits words.
  // joinHyphens: "Co-operative" -> "cooperative" instead of "co" + "operative".
  function words(s, joinHyphens) {
    var t = fold(s).replace(/['\u2019`.]/g, "");
    if (joinHyphens) t = t.replace(/[-\u2010-\u2015]/g, "");
    return t.split(/[^a-z0-9]+/).filter(Boolean);
  }
  function compact(s) { return words(s, true).join(""); }
  function coreWords(s) { // for look-alikes: no filler words, no plural s
    return words(s, true).filter(function (w) { return R.FILLER.indexOf(w) < 0; })
      .map(function (w) { return w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; });
  }
  function core(s) { return coreWords(s).join(""); }
  function lev(a, b, max) { // edit distance, gives up past max
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      var lo = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < lo) lo = cur[j];
      }
      if (lo > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function tokenSet(s) { // both ways of reading hyphens, so neither "co-op" nor "Co-operative" slips through
    var set = {};
    words(s, false).concat(words(s, true)).forEach(function (w) { set[w] = true; });
    return set;
  }
  function hasPhrase(s, phrase) {
    var p = words(phrase, true); if (!p.length) return false;
    var set = tokenSet(s);
    if (set[p.join("")]) return true; // "RedCross" typed as one word
    var ws = [words(s, false), words(s, true)];
    return ws.some(function (t) {
      for (var i = 0; i + p.length <= t.length; i++) {
        var ok = true;
        for (var j = 0; j < p.length; j++) if (t[i + j] !== p[j]) { ok = false; break; }
        if (ok) return true;
      }
      return false;
    });
  }
  function forms(w) { return [w, w + "s", w.replace(/y$/, "ies")]; }

  // ---- 1. the proposed name ----
  // n = { dominant, descriptor, owner }; extraWatch = [{ phrase, ground, note }] added by the user.
  function checkName(n, extraWatch) {
    var dom = String(n && n.dominant || "").trim().replace(/\s+/g, " ");
    var desc = String(n && n.descriptor || "").trim().replace(/\s+/g, " ");
    var full = (dom + " " + desc).trim();
    var out = { dominant: dom, descriptor: desc, full: full, key: compact(full), findings: [] };
    if (!out.key) { out.empty = true; return out; }
    function f(level, code, ref, text) { out.findings.push({ level: level, code: code, ref: ref, text: text }); }

    if (!compact(dom)) f("fail", "no-dominant", "Rule IV s1.1", "There is no dominant portion: the main identifying word(s), letters or numerals of the name.");
    if (!compact(desc)) f("fail", "no-descriptor", "Rule IV s1.2", "There is no descriptor: the word(s) that describe the nature of the business, picked in BNRS from the Philippine Standard Industrial Classification (PSIC).");

    var set = tokenSet(full);
    R.RESTRICTED.forEach(function (r) {
      if (forms(r.word).some(function (w) { return set[w]; }))
        f("fail", "restricted:" + r.word, "BNRS FAQ", "“" + r.word + "” can only be used by " + r.who + ". A sole proprietor's business name cannot carry it.");
    });
    R.ABBREVIATIONS.forEach(function (a) {
      if (set[a.word] && !set[a.of])
        f("warn", "abbrev:" + a.word, "BNRS FAQ (full word only)", "“" + a.word + "” reads as a short form of “" + a.of + "”, which a sole proprietor cannot use. The FAQ names only the full word, so DTI may still refuse the short form. Remove it, or ask DTI.");
    });
    R.WATCH.concat(extraWatch || []).forEach(function (w) {
      if (w && compact(w.phrase) && hasPhrase(full, w.phrase)) {
        var g = R.GROUNDS.filter(function (x) { return x.ref === w.ground; })[0];
        f("warn", "watch:" + compact(w.phrase), g ? "Rule IV s" + g.ref : "your watch list",
          "“" + String(w.phrase).trim() + "” is on the watch list" + (g ? " under ground " + g.ref + ": " + g.text.toLowerCase() : "") + (w.note ? " (" + w.note + ")" : "") + ". DTI is likely to refuse it unless you hold the authority it needs.");
      }
    });
    var dw = coreWords(dom), descSet = {};
    coreWords(desc).forEach(function (w) { descSet[w] = true; });
    // Only filler ("The") or only descriptor words: nothing distinctive is left.
    if (compact(dom) && compact(desc) && dw.every(function (w) { return descSet[w]; }))
      f("warn", "generic", "Rule IV s3.5", "The dominant portion only repeats words of the descriptor, so the name may be “composed purely of generic words” (DTI's examples: The Drugstore, Health Care Clinic). Add a distinctive word.");
    var owner = compact(n && n.owner);
    if (owner && (owner === out.key || (owner === compact(dom) && !compact(desc))))
      f("info", "true-name", "Rule IV s2; BNRS FAQ", "This is your own true name. Only a name other than your true name is registered as a business name; trading under your true name alone needs no DTI business-name registration.");
    var order = { fail: 0, warn: 1, info: 2 };
    out.findings.sort(function (a, b) { return order[a.level] - order[b.level]; });
    return out;
  }

  // ---- 2. names the user found (BNRS search results, shops nearby) ----
  // This is NOT an availability check: only DTI's register can say that.
  function compareNames(n, text) {
    var me = checkName(n), out = { compared: 0, matches: [] };
    if (me.empty) return out;
    var myCore = core(me.full), mySorted = coreWords(me.full).sort().join(" "), domCore = coreWords(me.dominant), seen = {};
    String(text == null ? "" : text).split(/\r?\n/).forEach(function (line) {
      var other = line.trim().replace(/\s+/g, " "), ck = compact(other);
      if (!ck || seen[ck]) return;
      seen[ck] = true; out.compared++;
      var oc = coreWords(other), d, m = null;
      if (ck === me.key) m = { level: "fail", kind: "identical", why: "the same name once capitals, spaces and punctuation are ignored" };
      else if (oc.join("") === myCore) m = { level: "warn", kind: "look-alike", why: "the same once spacing, punctuation, “the/and/ang/mga” and a plural s are ignored" };
      // Rule IV s1: the dominant portion and descriptor come "in no particular order"
      else if (oc.slice().sort().join(" ") === mySorted) m = { level: "warn", kind: "look-alike", why: "the same words in another order (a name's parts may come in any order, Rule IV s1)" };
      else if ((d = lev(ck, me.key, me.key.length >= 10 ? 2 : 1)) <= (me.key.length >= 10 ? 2 : 1))
        m = { level: "warn", kind: "look-alike", why: "it differs from yours by " + d + " letter" + (d > 1 ? "s" : "") };
      else if (domCore.length && domCore.join("").length >= 2 && domCore.every(function (w, i) { return oc[i] === w; }))
        m = { level: "warn", kind: "same-dominant", why: "it starts with your dominant portion, so only the descriptor tells them apart" };
      if (m) { m.name = other; m.code = "cmp:" + ck; out.matches.push(m); }
    });
    return out;
  }

  // ---- 3. territorial scope ----
  var REGION_OK = {};
  R.REGIONS.forEach(function (r) { REGION_OK[r[0]] = r[1]; });
  function place(s) { return words(s, true).join(" "); }
  function brgy(s) {
    var w = words(s, true);
    while (w.length > 1 && /^(barangay|brgy|bgy|brg)$/.test(w[0])) w.shift();
    return w.join(" ");
  }
  function cityCore(s) { return words(s, true).filter(function (w) { return !/^(city|of|municipality|municipal|mun)$/.test(w); }).join(""); }
  function alike(a, b, coreFn) {
    var x = coreFn(a), y = coreFn(b);
    if (!x || !y) return false;
    return x === y || lev(x, y, 2) <= (Math.min(x.length, y.length) >= 6 ? 2 : 1);
  }
  function scopeOf(rows) {
    if (!rows.length) return null;
    var first = rows[0];
    if (rows.every(function (r) { return r.b && r.bk === first.bk; })) return "barangay";
    if (rows.every(function (r) { return r.ck === first.ck; })) return "city";
    if (rows.every(function (r) { return r.region === first.region; })) return "regional";
    return "national";
  }
  // places = [{ label, region, province, city, barangay, when: "now" | "later" }]
  function pickScope(places) {
    var out = { errors: [], rows: [], lookalikes: [], noBarangay: [], now: null, all: null };
    (places || []).forEach(function (p, i) {
      var name = String(p && p.label || "").trim() || "Place " + (i + 1), miss = [];
      if (!REGION_OK[p && p.region]) miss.push("region");
      if (p && p.region !== "NCR" && !place(p.province)) miss.push("province");
      if (!place(p && p.city)) miss.push("city or municipality");
      if (p && p.when !== "now" && p.when !== "later") miss.push("when (now or later)");
      if (miss.length) { out.errors.push(name + ": fill in the " + miss.join(", ")); return; }
      var pk = p.region === "NCR" ? "" : place(p.province);
      var ck = p.region + "|" + pk + "|" + place(p.city), b = brgy(p.barangay);
      out.rows.push({ name: name, when: p.when, region: p.region, province: String(p.province || "").trim(), city: String(p.city).trim(),
        barangay: String(p.barangay || "").trim(), ck: ck, b: b, bk: ck + "|" + b });
      if (!b) out.noBarangay.push(name);
    });
    if (!out.errors.length && !out.rows.length) out.errors.push("Add at least one place where the business will have an office, store, branch, plant or other structure.");
    // Look-alike spellings: as typed they count as different places (wider scope), never merged silently.
    var rows = out.rows, seen = {};
    function pair(kind, a, b, where) {
      var k = kind + ":" + [a, b].sort().join("|");
      if (seen[k]) return; seen[k] = true;
      out.lookalikes.push({ code: "place:" + compact(k), text: "“" + a + "” and “" + b + "”" + where + " look alike. As typed they count as two different " + kind + ". If they are the same, type them the same way." });
    }
    rows.forEach(function (r) { // RA 12000 moved these provinces out of Regions VI and VII
      if (r.region !== "NIR" && R.NIR_PROVINCES.indexOf(place(r.province)) >= 0 && !seen["nir:" + place(r.province)]) {
        seen["nir:" + place(r.province)] = true;
        out.lookalikes.push({ code: "place:nir" + compact(r.province), ref: "RA 12000 (2024)", text: "“" + r.province + "” is entered under " + REGION_OK[r.region] + ". Since RA 12000 of 2024 it is in the Negros Island Region (NIR). A Regional scope for the wrong region does not cover the place: pick NIR, or check which region BNRS lists for it." });
      }
    });
    for (var i = 0; i < rows.length; i++) for (var j = i + 1; j < rows.length; j++) {
      var a = rows[i], c = rows[j];
      if (a.region !== c.region) {
        var pv = place(a.province), rk = "region:" + pv;
        if (pv && pv === place(c.province) && !seen[rk]) { // a province lies in one region only
          seen[rk] = true;
          out.lookalikes.push({ code: "place:" + compact(rk), text: "“" + a.province + "” is entered under two regions, " + REGION_OK[a.region] + " and " + REGION_OK[c.region] + ". A province is in one region only. As typed the places count as two regions, a wider and dearer scope: fix the region." });
        }
        continue;
      }
      if (a.ck !== c.ck && (alike(a.city, c.city, cityCore) && (place(a.province) === place(c.province) || !place(a.province) || !place(c.province)))) pair("cities or municipalities", a.city, c.city, "");
      if (a.ck !== c.ck && place(a.city) === place(c.city) && place(a.province) !== place(c.province)) pair("provinces", a.province || "(blank)", c.province || "(blank)", " for " + a.city);
      if (a.ck === c.ck && a.b && c.b && a.b !== c.b && alike(a.b, c.b, function (s) { return s.replace(/ /g, ""); })) pair("barangays", a.barangay, c.barangay, " in " + a.city);
    }
    if (!out.errors.length) {
      out.all = scopeOf(rows);
      out.now = scopeOf(rows.filter(function (r) { return r.when === "now"; }));
    }
    return out;
  }
  // This tool's reading of Rule V s1 (which names each application is checked against).
  function othersMayRegister(scope) {
    return {
      barangay: "Another applicant can still register the same name with barangay scope in another barangay of your city or municipality, with barangay or city scope elsewhere in your region, and up to regional scope in other regions.",
      city: "Another applicant can still register the same name with barangay or city scope in another city or municipality of your region, and up to regional scope in other regions.",
      regional: "Another applicant can still register the same name up to regional scope in another region.",
      national: "No later application at any scope can take the same or a confusingly similar name: every application is checked against national names."
    }[scope] || "";
  }
  function scopeLabel(s) { var f = R.FEES.filter(function (x) { return x.key === s; })[0]; return f ? f.label : ""; }

  // ---- 4. money ----
  // A comma counts only as a thousands separator (1,000 or 1,00,000): "1,5" must not become 15.
  function parsePeso(s) { // "" -> null; throws Error with a plain message
    var raw = String(s == null ? "" : s), t = raw.trim().replace(/^(?:₱|php|p)\s*/i, "");
    if (t === "") return null;
    var i = t.indexOf("."), whole = i < 0 ? t : t.slice(0, i), frac = i < 0 ? "" : t.slice(i);
    if (/,/.test(frac) || (/,/.test(whole) && !/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})$/.test(whole)))
      throw new Error("“" + raw + "”: a comma can only separate thousands, as in 1,000. For centavos, type a point, as in 30.50");
    var m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t.replace(/,/g, ""));
    if (!m) throw new Error("“" + raw + "” is not an amount in pesos (digits, up to 2 decimals, no minus sign)");
    var c = Number(m[1]) * 100 + Number(((m[2] || "") + "00").slice(0, 2));
    if (!Number.isSafeInteger(c)) throw new Error("“" + raw + "” is too large");
    return c;
  }
  function formatPeso(c) {
    var w = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ","), f = String(c % 100).padStart(2, "0");
    return "₱" + w + "." + f;
  }
  // over = { barangay: "200", dst: "30", ... } as typed in the Rules tab ("" or missing = DTI figure)
  function figures(over) {
    var out = { v: {}, edited: [], errors: [] };
    R.FEES.forEach(function (f) {
      var typed = over && over[f.key], c = f.centavos;
      if (typed != null && String(typed).trim() !== "") {
        try { c = parsePeso(typed); } catch (e) { out.errors.push(f.label + ": " + e.message); c = null; }
        if (c != null && c !== f.centavos) out.edited.push(f.label + " " + formatPeso(c) + " (DTI: " + formatPeso(f.centavos) + ")");
      }
      out.v[f.key] = c;
    });
    return out;
  }
  function fee(scope, fig) {
    if (!scope || !fig || fig.errors.length) return null;
    var a = fig.v[scope], d = fig.v.dst;
    return { scope: scope, feeC: a, dstC: d, totalC: a + d };
  }

  // ---- 5. go / no-go ----
  // s = { name, compareText, places, applicant: { nationality, adult, authority, filer }, ticks: { code: { sig } }, over, watch }
  function verdict(s) {
    s = s || {};
    var name = checkName(s.name || {}, s.watch), cmp = compareNames(s.name || {}, s.compareText);
    var scope = pickScope(s.places), fig = figures(s.over), ap = s.applicant || {}, ticks = s.ticks || {};
    var cost = fee(scope.all, fig), costNow = scope.now && scope.now !== scope.all ? fee(scope.now, fig) : null;
    var out = { status: "", name: name, compare: cmp, scope: scope, figures: fig, fee: cost, feeNow: costNow, blocks: [], open: [], done: [], info: [] };
    function block(code, ref, text) { out.blocks.push({ code: code, ref: ref, text: text }); }
    function ask(code, ref, text, sig) {
      var t = ticks[code], item = { code: code, ref: ref, text: text, sig: sig || "" };
      if (t && t.sig === item.sig) { item.date = t.date || ""; out.done.push(item); } else out.open.push(item);
    }
    function need(code, ref, text) { out.open.push({ code: code, ref: ref, text: text, answer: true }); }

    // name
    if (name.empty) block("no-name", "Rule IV s1", "Type the proposed name (dominant portion and descriptor) on the Name tab.");
    name.findings.forEach(function (f) {
      if (f.level === "fail") block(f.code, f.ref, f.text);
      else if (f.level === "warn") ask("ack:" + f.code, f.ref, "I checked this and will change the name or get the authority: " + f.text, name.key);
      else out.info.push(f);
    });
    cmp.matches.forEach(function (m) {
      var t = "“" + m.name + "” — " + m.why + ".";
      if (m.level === "fail") block(m.code, "Rule IV s3.3", "A name you listed is identical to yours: " + t);
      else ask("ack:" + m.code, "Rule IV s3.3; Rule V s1", "I checked a name I listed that may be confusingly similar (DTI judges that): " + t, name.key);
    });
    if (!name.empty) {
      // Rule V s1: availability is judged per scope, so a search at one scope says nothing about a wider one
      ask("bnrs-search", "Rule IV s3.3; Rule V s1; Registration Guide step 3", "I searched this exact name in BNRS (“Check Name Availability”) with " +
        (scope.all ? scopeLabel(scope.all) + " scope" : "the scope I will apply for (complete the Places tab)") + " selected, and it showed as available. This tool cannot see DTI's register.", name.key + "|" + (scope.all || ""));
      ask("ipophl", "Rule IV s3.3", "I searched IPOPHL's trademark records for the dominant portion. A registered trademark blocks the name.", name.key);
      ask("grounds", "Rule IV s3", "I read the 11 grounds DTI refuses a name on (shown below) and my name falls under none of them.", name.key);
    }
    // scope and fee
    scope.errors.forEach(function (e, i) { block("place-" + i, "Rule V s1", e); });
    scope.lookalikes.forEach(function (l) { ask("ack:" + l.code, l.ref || "Rule V s1", "I checked these places: " + l.text, l.code); });
    fig.errors.forEach(function (e, i) { block("figure-" + i, "Rules tab", e); });
    if (cost) ask("fee-checked", "Annex E; BNRS FAQ", "I checked the fee on bnrs.dti.gov.ph today: " + scopeLabel(cost.scope) + " " + formatPeso(cost.feeC) + " + stamp tax " + formatPeso(cost.dstC) + " = " + formatPeso(cost.totalC) + ". DTI is revising DAO 18-07.", cost.scope + "|" + cost.totalC);
    // applicant
    if (ap.nationality !== "filipino" && ap.nationality !== "foreign" && ap.nationality !== "refugee") need("q-nationality", "Rule II s1", "Answer on the Applicant tab: who is applying (Filipino citizen, non-Philippine national, or refugee/stateless person).");
    if (ap.adult === "no") block("minor", "Rule II s1", "The applicant must be at least 18 years old (a non-Philippine national whose home law sets a lower age must prove it).");
    else if (ap.adult !== "yes") need("q-adult", "Rule II s1", "Answer on the Applicant tab: is the applicant at least 18 years old?");
    if (ap.nationality === "foreign" || ap.nationality === "refugee") {
      var doc = ap.nationality === "foreign"
        ? "a Certificate of Registration of Sole Proprietorship / Certificate of Authority to Engage in Business under RA 7042 (Foreign Investment Act)"
        : "a written recognition from the DOJ Refugee and Stateless Persons Protection Unit that is not subject to cancellation, revocation or cessation";
      var ref = ap.nationality === "foreign" ? "Rule II s1.2, s2.2.1" : "Rule II s1.3, s2.2.2";
      if (ap.authority === "no") block("authority", ref, "You need " + doc + " before you can register.");
      else if (ap.authority !== "yes") need("q-authority", ref, "Answer on the Applicant tab: do you have " + doc + "?");
      out.info.push({ code: "office", ref: "Rule II s2.3; Registration Guide step 2", text: "Your application is processed only once your supporting documents are submitted at a DTI office." });
    }
    if (ap.filer !== "self" && ap.filer !== "rep") need("q-filer", "Rule II s2.1.3", "Answer on the Applicant tab: will you file yourself or through a representative?");
    ask("id", "Rule II s2.1.1; Annex A", "I have one valid government-issued ID from DTI's Annex A list.");
    if (ap.filer === "rep") ask("rep-letter", "Rule II s2.1.3; BNRS FAQ", "My representative has an authorisation letter signed by me and their own valid ID from Annex A.");
    ask("email", "Registration Guide steps 6 and 8", "I have an email address I can open: the receipt and the certificate are sent by email.");
    ask("pay", "Registration Guide step 8", "I can pay within " + R.FIXED.payWithinDays + " calendar days of applying, or the application is deemed abandoned.");

    out.status = out.blocks.length ? "no-go" : out.open.length ? "not-yet" : "ready";
    return out;
  }

  var api = { words: words, compact: compact, core: core, lev: lev, checkName: checkName, compareNames: compareNames,
    pickScope: pickScope, othersMayRegister: othersMayRegister, scopeLabel: scopeLabel, parsePeso: parsePeso,
    formatPeso: formatPeso, figures: figures, fee: fee, verdict: verdict };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Dti = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

/* Page wiring for DTI business-name readiness. Rules live in rules.js, logic in dti.js. No network. */
(function () {
  "use strict";
  var D = window.Dti, R = window.DtiRules, KEY = "omsme-dti-bn-readiness";
  var $ = function (id) { return document.getElementById(id); };

  function blankPlace(id) { return { id: id, label: "", region: "", province: "", city: "", barangay: "", when: "now" }; }
  function defaults() {
    return { v: 1, seq: 1, name: { dominant: "", descriptor: "", owner: "" }, compareText: "", places: [blankPlace(1)],
      applicant: { nationality: "", adult: "", authority: "", filer: "" }, ticks: {}, over: {}, watchText: "" };
  }
  function valid(s) {
    return s && s.v === 1 && typeof s.seq === "number" && s.name && typeof s.name === "object" && typeof s.compareText === "string" &&
      Array.isArray(s.places) && s.places.every(function (p) { return p && typeof p === "object"; }) &&
      s.applicant && typeof s.applicant === "object" && s.ticks && typeof s.ticks === "object" &&
      s.over && typeof s.over === "object" && typeof s.watchText === "string";
  }

  var state, broken = false, raw = null, saveErr = "";
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
  if (raw === null) state = defaults();
  else {
    try { state = JSON.parse(raw); } catch (e) { state = null; }
    if (!valid(state)) { broken = true; state = defaults(); }
  }
  function save() {
    if (broken) return; // never write over entries we could not read
    try { localStorage.setItem(KEY, JSON.stringify(state)); saveErr = ""; }
    catch (e) { saveErr = "Could not save in this browser (" + e.name + "). Your entries will be lost when you close the page: print the checklist now."; }
  }
  if (broken) $("broken").hidden = false;
  $("broken-reset").addEventListener("click", function () {
    broken = false; state = defaults(); $("broken").hidden = true; save(); bindAll(); renderPlaces(); render();
  });
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

  // ---- tabs ----
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[role=tab]"));
  function show(name) {
    tabs.forEach(function (t) { var on = t.dataset.tab === name; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; $("panel-" + t.dataset.tab).hidden = !on; });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { show(t.dataset.tab); });
    t.addEventListener("keydown", function (e) {
      var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
      var n = tabs[(i + step + tabs.length) % tabs.length]; n.focus(); show(n.dataset.tab); e.preventDefault();
    });
  });
  show("name");

  // ---- DOM helpers ----
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k]; else if (k === "cls") e.className = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (k) { if (k) e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); });
    return e;
  }
  function fill(node, kids) { node.textContent = ""; kids.forEach(function (k) { if (k) node.appendChild(k); }); }
  var LV = { fail: "Refused:", warn: "Check:", info: "Note:", ok: "OK:" };
  function item(level, text, ref) {
    return el("li", { cls: level }, [el("span", { cls: "lvl", text: LV[level] }), text, ref ? el("span", { cls: "ref", text: ref }) : null]);
  }
  function link(href, text) { return el("a", { href: href, text: text || href }); }

  // ---- inputs bound once ----
  function bindText(id, get, set) {
    var n = $(id); n.value = get();
    n.oninput = function () { set(n.value); save(); render(); };
  }
  function bindAll() {
    bindText("n-dom", function () { return state.name.dominant || ""; }, function (v) { state.name.dominant = v; });
    bindText("n-desc", function () { return state.name.descriptor || ""; }, function (v) { state.name.descriptor = v; });
    bindText("n-owner", function () { return state.name.owner || ""; }, function (v) { state.name.owner = v; });
    bindText("n-cmp", function () { return state.compareText; }, function (v) { state.compareText = v; });
    bindText("watch", function () { return state.watchText; }, function (v) { state.watchText = v; });
    var a = state.applicant;
    [["a-nat", "nationality"], ["a-adult", "adult"], ["a-auth", "authority"], ["a-filer", "filer"]].forEach(function (p) {
      var n = $(p[0]); n.value = a[p[1]] || "";
      if (n.value !== (a[p[1]] || "")) { a[p[1]] = ""; n.value = ""; } // an unknown saved value is dropped, not trusted
      n.onchange = function () {
        a[p[1]] = n.value;
        if (p[1] === "nationality") { a.authority = ""; $("a-auth").value = ""; } // the authority answer belongs to the old choice
        save(); render();
      };
    });
  }

  // ---- places ----
  function regionSelect(id, value) {
    var s = el("select", { id: id }, [el("option", { value: "", text: "— choose —" })]);
    R.REGIONS.forEach(function (r) { var o = el("option", { value: r[0], text: r[1] }); if (r[0] === value) o.selected = true; s.appendChild(o); });
    return s;
  }
  function renderPlaces() {
    var box = $("places"); box.textContent = "";
    state.places.forEach(function (p, i) {
      var pre = "p" + p.id + "-";
      function txt(key, label, hint, ph) {
        var inp = el("input", { type: "text", id: pre + key, autocomplete: "off", placeholder: ph });
        inp.value = p[key] || "";
        inp.oninput = function () { p[key] = inp.value; save(); render(); };
        return el("div", { cls: "field" }, [el("label", { for: pre + key }, [label, hint ? el("span", { cls: "hint", text: " " + hint }) : null]), inp]);
      }
      var reg = regionSelect(pre + "region", p.region);
      reg.onchange = function () { p.region = reg.value; save(); render(); };
      var when = el("select", { id: pre + "when" }, [el("option", { value: "now", text: "Now, when I register" }), el("option", { value: "later", text: "Later, within the 5 years" })]);
      when.value = p.when === "later" ? "later" : "now";
      when.onchange = function () { p.when = when.value; save(); render(); };
      var del = el("button", { type: "button", cls: "btn ghost", text: "Remove this place" });
      del.onclick = function () { state.places.splice(i, 1); save(); renderPlaces(); render(); };
      box.appendChild(el("fieldset", { cls: "place" }, [
        el("legend", { text: "Place " + (i + 1) }),
        txt("label", "What is here", "optional", "e.g. stall, office, home base"),
        el("div", { cls: "row2" }, [el("div", { cls: "field" }, [el("label", { for: pre + "region", text: "Region" }), reg]),
          txt("province", "Province", "not needed in NCR", "province")]),
        el("div", { cls: "row2" }, [txt("city", "City or municipality", "", "city or municipality"), txt("barangay", "Barangay", "", "barangay")]),
        el("div", { cls: "field" }, [el("label", { for: pre + "when", text: "When you set up here" }), when]),
        state.places.length > 1 ? el("div", { cls: "btnrow" }, [del]) : null
      ]));
    });
  }
  $("add-place").onclick = function () { state.seq += 1; state.places.push(blankPlace(state.seq)); save(); renderPlaces(); render(); };

  // ---- watch list typed by the user: "phrase | 3.8" ----
  function watchList() {
    return state.watchText.split(/\r?\n/).map(function (l) {
      var parts = l.split("|"), phrase = parts[0].trim(), g = (parts[1] || "").trim();
      return phrase ? { phrase: phrase, ground: g, note: "your watch list" } : null;
    }).filter(Boolean);
  }

  // ---- rendering ----
  var V;
  function render() {
    var w = watchList();
    V = D.verdict({ name: state.name, compareText: state.compareText, places: state.places, applicant: state.applicant, ticks: state.ticks, over: state.over, watch: w });
    renderName(); renderScope(); renderApplicant(); renderPack(); renderRules(w); renderStatus();
  }
  var STATUS = { "no-go": "NO-GO", "not-yet": "NOT YET", ready: "READY TO APPLY" };
  function renderStatus() {
    var f = V.fee;
    fill($("status"), [el("span", {}, ["Checklist: ", el("strong", { text: STATUS[V.status] }),
      " · " + V.blocks.length + " to fix · " + V.open.length + " open · Scope: ",
      el("strong", { text: V.scope.all ? D.scopeLabel(V.scope.all) : "not yet" }),
      " · Fee: ", el("strong", { text: f ? D.formatPeso(f.totalC) : "—" }),
      V.figures.edited.length ? " (your edited figures)" : "",
      saveErr ? el("span", { cls: "bad", text: " " + saveErr }) : null])]);
  }
  function renderName() {
    var n = V.name;
    $("n-full").textContent = n.empty ? "" : "Proposed name: " + n.full;
    if (n.empty) fill($("n-findings"), [el("p", { cls: "fine", text: "Type a dominant portion and a descriptor to check the name." })]);
    else {
      var lis = n.findings.map(function (f) { return item(f.level, f.text, f.ref); });
      if (!n.findings.some(function (f) { return f.level !== "info"; }))
        lis.push(item("ok", "No problem found by the checks this tool can run. The grounds that need judgement, and the BNRS and IPOPHL searches, are on the Checklist tab.", ""));
      fill($("n-findings"), [el("ul", { cls: "finds" }, lis)]);
    }
    var c = V.compare, out = [];
    if (n.empty) out.push(el("p", { cls: "fine", text: "Type the name first." }));
    else if (!c.compared) out.push(el("ul", { cls: "finds" }, [item("info", "No names compared yet. This is not an availability check: only BNRS can say whether the name is free.", "")]));
    else {
      var lis2 = c.matches.map(function (m) { return item(m.level, "“" + m.name + "”: " + m.why + ".", m.kind === "identical" ? "Rule IV s3.3" : "DTI judges confusing similarity"); });
      if (!lis2.length) lis2.push(item("info", "None of the " + c.compared + " name" + (c.compared > 1 ? "s" : "") + " you listed is identical or a near look-alike by this tool's tests. DTI may still judge a name confusingly similar, and names you did not list were not compared.", ""));
      out.push(el("ul", { cls: "finds" }, lis2));
    }
    fill($("n-cmp-out"), out);
  }
  function feeLine(f) { return D.scopeLabel(f.scope) + " " + D.formatPeso(f.feeC) + " + stamp tax " + D.formatPeso(f.dstC) + " = " + D.formatPeso(f.totalC); }
  function renderScope() {
    var s = V.scope, kids = [];
    if (s.errors.length) kids.push(el("ul", { cls: "finds" }, s.errors.map(function (e) { return item("fail", e, "No scope is picked until every place is complete."); })));
    else {
      var f = V.fee;
      kids.push(el("div", { cls: "result-primary" }, [el("div", { cls: "k", text: "Territorial scope that covers every place over 5 years" }),
        el("div", { cls: "v", text: D.scopeLabel(s.all) }),
        el("div", { cls: "sub", text: f ? "Fee: " + feeLine(f) : "Fee: fix the figures on the Rules tab" })]));
      if (V.feeNow && f) kids.push(el("ul", { cls: "finds" }, [item("info", "The places you set up now fit " + D.scopeLabel(s.now) + " scope (" + D.formatPeso(V.feeNow.totalC) + "). Opening the later places outside it would mean a new application at " + D.scopeLabel(s.all) + " scope (" + D.formatPeso(f.totalC) + "), " + D.formatPeso(V.feeNow.totalC + f.totalC) + " in all, instead of " + D.formatPeso(f.totalC) + " now.", R.FIXED.scopeChangeRef)]));
      kids.push(el("p", { cls: "fine", text: "This tool's reading of Rule V s1: " + D.othersMayRegister(s.all) }));
      var tb = el("tbody");
      s.rows.forEach(function (r) {
        var reg = R.REGIONS.filter(function (x) { return x[0] === r.region; })[0][1];
        tb.appendChild(el("tr", {}, [el("td", { "data-label": "Place", text: r.name }), el("td", { "data-label": "Barangay", text: r.barangay || "(blank)" }),
          el("td", { "data-label": "City / municipality", text: r.city }), el("td", { "data-label": "Province", text: r.province || "—" }),
          el("td", { "data-label": "Region", text: reg }), el("td", { "data-label": "When", text: r.when === "later" ? "later" : "now" })]));
      });
      kids.push(el("h3", { text: "Places counted" }));
      kids.push(el("div", { cls: "scroll", tabindex: "0", role: "region", "aria-label": "Places counted" }, [el("table", { cls: "tbl" }, [
        el("thead", {}, [el("tr", {}, ["Place", "Barangay", "City / municipality", "Province", "Region", "When"].map(function (h) { return el("th", { text: h }); }))]), tb])]));
      var notes = s.lookalikes.map(function (l) { return item("warn", l.text, l.ref || "Typed differently, counted differently"); });
      if (s.noBarangay.length) notes.push(item("info", "No barangay given for: " + s.noBarangay.join(", ") + ". Barangay scope needs every place in one named barangay.", ""));
      if (notes.length) kids.push(el("ul", { cls: "finds" }, notes));
    }
    fill($("scope"), kids);
  }
  function renderApplicant() {
    var nat = state.applicant.nationality, wrap = $("a-auth-wrap");
    wrap.hidden = nat !== "foreign" && nat !== "refugee";
    if (nat === "foreign") {
      $("a-auth-label").textContent = "Do you have a Certificate of Registration of Sole Proprietorship / Certificate of Authority to Engage in Business?";
      $("a-auth-note").textContent = "Required under RA 7042 (Foreign Investment Act), DAO 18-07 Rule II s1.2. Supporting documents are filed at a DTI office.";
    } else if (nat === "refugee") {
      $("a-auth-label").textContent = "Do you have a written recognition from the DOJ Refugee and Stateless Persons Protection Unit?";
      $("a-auth-note").textContent = "It must not be subject to cancellation, revocation or cessation (Rule II s1.3). Supporting documents are filed at a DTI office.";
    }
  }
  function tickRow(i) {
    var id = "t-" + i.code.replace(/[^a-z0-9]+/gi, "-"), box = el("input", { type: "checkbox", id: id });
    box.checked = !!i.date || V.done.indexOf(i) >= 0;
    box.onchange = function () {
      if (box.checked) state.ticks[i.code] = { sig: i.sig, date: today() }; else delete state.ticks[i.code];
      save(); render();
      var again = $(id); if (again) again.focus(); // the list is redrawn: keep keyboard focus on the same item
    };
    return el("li", {}, [el("label", { for: id }, [box, el("span", {}, [i.text, el("span", { cls: "ref", text: i.ref + (i.date ? " · ticked " + i.date : "") })])])]);
  }
  function renderPack() {
    var k = [], s = V.status;
    var head = { "no-go": "NO-GO: fix " + V.blocks.length + " item" + (V.blocks.length > 1 ? "s" : "") + " before you apply.",
      "not-yet": "NOT YET: " + V.open.length + " item" + (V.open.length > 1 ? "s" : "") + " to answer or check.",
      ready: "READY TO APPLY, as far as this tool can check." }[s];
    k.push(el("div", { cls: "verdict " + s }, [el("div", { cls: "k", text: head }),
      el("p", { text: s === "ready" ? "DTI's BNRS decides whether the name is registered. Its “Check Name Availability” step is the real test, and DTI may still refuse a name it judges confusingly similar or misleading." : "Nothing here means DTI will accept or refuse the name; it shows what is left before you file." }),
      el("p", { text: R.FIXED.revision }),
      V.figures.edited.length ? el("p", { cls: "bad", text: "Fee figures you changed from DTI's: " + V.figures.edited.join("; ") }) : null]));

    var facts = el("tbody");
    // only money is right-aligned and kept on one line; a long text value must wrap (trap 19)
    function fact(a, b, money) { facts.appendChild(el("tr", {}, [el("td", { "data-label": "Item", text: a }), el("td", { "data-label": "Value", cls: money ? "num" : "", text: b })])); }
    fact("Proposed name", V.name.empty ? "—" : V.name.full);
    fact("Territorial scope", V.scope.all ? D.scopeLabel(V.scope.all) : "not picked yet");
    if (V.scope.rows.length) fact("Places it covers", V.scope.rows.map(function (r) {
      return [r.barangay, r.city, r.province, r.region].filter(Boolean).join(", ") + (r.when === "later" ? " (later)" : "");
    }).join("; "));
    if (V.fee) {
      fact("Registration fee (" + D.scopeLabel(V.fee.scope) + ")", D.formatPeso(V.fee.feeC), true);
      fact("Documentary stamp tax", D.formatPeso(V.fee.dstC), true);
      facts.appendChild(el("tr", { cls: "total" }, [el("td", { "data-label": "Item", text: "Total to pay" }), el("td", { "data-label": "Value", cls: "num", text: D.formatPeso(V.fee.totalC) })]));
    }
    k.push(el("div", { cls: "scroll", tabindex: "0", role: "region", "aria-label": "Name, scope and fee" }, [el("table", { cls: "tbl" }, [
      el("thead", {}, [el("tr", {}, [el("th", { text: "Item" }), el("th", { text: "Value", cls: "num" })])]), facts])]));

    if (V.blocks.length) { k.push(el("h3", { text: "To fix" })); k.push(el("ul", { cls: "finds" }, V.blocks.map(function (b) { return item("fail", b.text, b.ref); }))); }
    if (V.open.length) {
      k.push(el("h3", { text: "To answer or check" }));
      k.push(el("ul", { cls: "ticks" }, V.open.map(function (i) {
        return i.answer ? el("li", {}, [el("span", { cls: "q" }, [el("span", {}, [i.text, el("span", { cls: "ref", text: i.ref })])])]) : tickRow(i);
      })));
    }
    if (V.done.length) { k.push(el("h3", { text: "Done" })); k.push(el("ul", { cls: "ticks" }, V.done.map(tickRow))); }
    if (V.info.length) { k.push(el("h3", { text: "Notes" })); k.push(el("ul", { cls: "finds" }, V.info.map(function (i) { return item("info", i.text, i.ref); }))); }

    k.push(el("h3", { text: "The 11 grounds DTI refuses a name on (DAO 18-07, Rule IV s3)" }));
    k.push(el("ul", { cls: "plain" }, R.GROUNDS.map(function (g) { return el("li", { text: g.ref + " " + g.text + (g.eg ? " (DTI's examples: " + g.eg + ")" : "") }); })));
    k.push(el("h3", { text: "After you register" }));
    k.push(el("ul", { cls: "plain" }, [
      el("li", { text: "A business name is not a permit to operate: get your Mayor's / business permit. Failing to get one within " + R.FIXED.permitMonths + " months is a ground for revoking the name (Rule X s1.2)." }),
      el("li", { text: "Display the name on a sign outside the place of business and the certificate conspicuously inside (Rule VIII s4)." }),
      el("li", { text: "The registration lasts " + R.FIXED.validityYears + " years from issue (Rule VIII s3). This tool does not cover renewal." })
    ]));
    k.push(el("p", { cls: "fine", text: "Prepared " + today() + " with the Open MSME DTI business-name readiness tool. This is not a DTI document. Rules read from " + R.FIXED.instrument + " and bnrs.dti.gov.ph on " + R.FIXED.checked + "." }));
    fill($("pack"), [el("div", { cls: "pack" }, k)]);
  }
  function renderRules(w) {
    $("rules-note").textContent = "Read from Annex E of " + R.FIXED.instrument + " and the BNRS FAQ, both confirmed on " + R.FIXED.checked + ". " + R.FIXED.revision + " If DTI changes a figure you can change it here; the checklist will say you did.";
    var box = $("rules");
    if (!box.childNodes.length) R.FEES.forEach(function (f) {
      var id = "r-" + f.key, inp = el("input", { type: "text", id: id, inputmode: "decimal", autocomplete: "off", placeholder: D.formatPeso(f.centavos).slice(1) });
      inp.value = state.over[f.key] || "";
      inp.oninput = function () { if (inp.value.trim()) state.over[f.key] = inp.value; else delete state.over[f.key]; save(); render(); };
      box.appendChild(el("div", { cls: "field rule" }, [el("label", { for: id }, [f.label, el("span", { cls: "hint", text: " DTI: " + D.formatPeso(f.centavos) })]), inp,
        el("p", { cls: "fine" }, [f.ref + " · ", link(f.src)]), el("p", { cls: "fine bad", id: id + "-err" })]));
    });
    R.FEES.forEach(function (f) {
      var err = V.figures.errors.filter(function (e) { return e.indexOf(f.label + ": ") === 0; })[0];
      $("r-" + f.key + "-err").textContent = err ? err.slice(f.label.length + 2) : "";
    });
    var bad = w.filter(function (x) { return x.ground && !R.GROUNDS.some(function (g) { return g.ref === x.ground; }); });
    fill($("watch-out"), [w.length ? el("p", { cls: "fine", text: w.length + " extra word" + (w.length > 1 ? "s" : "") + " flagged." + (bad.length ? " Not a ground in Rule IV s3 (use 3.1 to 3.11): " + bad.map(function (x) { return x.ground; }).join(", ") + ". Those words are still flagged." : "") }) : null]);
    var tb = $("sources").tBodies[0];
    if (!tb.rows.length) [
      ["Name rules, scope, eligibility, fees (Annex E), IDs (Annex A), undertaking (Annex F): " + R.FIXED.instrument, R.FIXED.download],
      ["Fees, stamp tax, validity, who may register, restricted words", R.FIXED.faq],
      ["Dominant name and descriptor in BNRS, 7-day payment, filing steps", R.FIXED.guide],
      ["The 18 regions (Negros Island Region, RA 12000 of 2024)", R.REGIONS_SRC]
    ].forEach(function (r) { tb.appendChild(el("tr", {}, [el("td", { "data-label": "What", text: r[0] }), el("td", { "data-label": "Where" }, [link(r[1])])])); });
  }
  $("rules-reset").onclick = function () {
    state.over = {}; R.FEES.forEach(function (f) { $("r-" + f.key).value = ""; }); save(); render();
  };
  $("print").onclick = function () { window.print(); };
  fill($("ids"), R.IDS.map(function (x) { return el("li", { text: x }); }));

  bindAll(); renderPlaces(); render();
})();

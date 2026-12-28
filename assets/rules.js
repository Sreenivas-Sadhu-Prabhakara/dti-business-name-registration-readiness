/* DTI Business-Name Registration Readiness — the ONE file of rule figures and rule text. No DOM, no network.
   Read on 29 Dec 2026 from DTI's own pages and the scanned DAO 18-07 on its download page:
   - Revised Implementing Rules and Regulations of 2018 of Act No. 3883 (DTI Department Administrative Order
     No. 18-07), with Annex A (IDs), Annex E (Schedule of Fees) and Annex F (Undertaking):
     https://bnrs.dti.gov.ph/resources/download
   - BNRS FAQ https://bnrs.dti.gov.ph/faq (fees, stamp tax and validity also confirmed there on 22 Dec 2026)
   - BNRS Registration Guide https://bnrs.dti.gov.ph/resources/registration-guide
   DTI has said it is revising DAO 18-07; no outcome was found by 29 Dec 2026.
   Money is integer centavos (₱1 = 100). Browser global or CommonJS. */
(function (root) {
  "use strict";
  var FAQ = "https://bnrs.dti.gov.ph/faq";
  var DL = "https://bnrs.dti.gov.ph/resources/download";
  var GUIDE = "https://bnrs.dti.gov.ph/resources/registration-guide";
  var CHECKED = "2026-12-29";

  // Editable fee figures (Annex E of DAO 18-07; BNRS FAQ). Keys are the territorial scopes.
  var FEES = [
    { key: "barangay", label: "Barangay", centavos: 20000, ref: "Annex E, A(a)", src: FAQ },
    { key: "city", label: "City / Municipality", centavos: 50000, ref: "Annex E, A(b)", src: FAQ },
    { key: "regional", label: "Regional", centavos: 100000, ref: "Annex E, A(c)", src: FAQ },
    { key: "national", label: "National", centavos: 200000, ref: "Annex E, A(d)", src: FAQ },
    { key: "dst", label: "Documentary stamp tax, added to every registration fee", centavos: 3000, ref: "Annex E, A (+DST); FAQ", src: FAQ }
  ];
  var SCOPES = ["barangay", "city", "regional", "national"]; // narrowest first

  // Fixed facts the tool prints but does not compute with.
  var FIXED = {
    validityYears: 5, validityRef: "Rule VIII s3; FAQ",
    payWithinDays: 7, payRef: "BNRS Registration Guide, step 8", payNote: "or the application is deemed abandoned",
    permitMonths: 6, permitRef: "Rule X s1.2 (failure to secure a business permit within 6 months is a ground for revocation)",
    scopeChangeRef: "Rule V s2; FAQ (a change of scope is a new application with a new certificate and validity)",
    scopeDefRef: "Rule I s4.17 and Rule V s1",
    instrument: "DTI Department Administrative Order No. 18-07 (Revised IRR of 2018 of Act No. 3883, the Business Name Law)",
    revision: "DTI has said it is revising DAO 18-07. This tool found no outcome by " + CHECKED + ". Check the fee and rules on bnrs.dti.gov.ph before you pay.",
    checked: CHECKED, faq: FAQ, download: DL, guide: GUIDE
  };

  // Rule IV s3 of DAO 18-07: names that shall not be registered. Examples are DTI's own, from Annex F.
  var GROUNDS = [
    { ref: "3.1", text: "Connotes activities or norms that are unlawful, immoral, scandalous or contrary to propriety" },
    { ref: "3.2", text: "Names, words, terms or expressions used to designate or distinguish, or suggestive of quality, of any class of goods, articles, merchandise, products or services" },
    { ref: "3.3", text: "Already registered as a trade name, trademark or business name by any government agency authorised to register names or trademarks" },
    { ref: "3.4", text: "Inimical to the security of the State" },
    { ref: "3.5", text: "Composed purely of generic word or words", eg: "The Drugstore, Health Care Clinic" },
    { ref: "3.6", text: "Restricted by law or regulation, or cannot be appropriated", eg: "Red Cross, Red Crescent, ISIS" },
    { ref: "3.7", text: "Officially used by the government in its non-proprietary functions", eg: "NBI Private Investigation Services, PNP Security Agency" },
    { ref: "3.8", text: "Names or abbreviations of any nation, intergovernmental or international organisation, unless authorised by it" },
    { ref: "3.9", text: "Ordered or declared by an administrative body or court not to be registered" },
    { ref: "3.10", text: "Names of other persons" },
    { ref: "3.11", text: "Deceptive, misleading, or misrepresenting the nature of the business" }
  ];

  // Words a sole proprietor may not use. Source: BNRS FAQ ("Can I use the terms ...").
  var RESTRICTED = [
    { word: "company", who: "a partnership or corporation registered with the SEC" },
    { word: "corporation", who: "a partnership or corporation registered with the SEC" },
    { word: "incorporated", who: "a partnership or corporation registered with the SEC" },
    { word: "cooperative", who: "a cooperative registered with the CDA" }
  ];
  // Short forms of the words above. The FAQ names only the full words, so these are warnings to check.
  var ABBREVIATIONS = [
    { word: "inc", of: "incorporated" }, { word: "corp", of: "corporation" },
    { word: "co", of: "company" }, { word: "coop", of: "cooperative" }
  ];
  // Seed watch list: ONLY DTI's own examples (Annex F). Not a complete list; the user adds more in the Rules tab.
  var WATCH = [
    { phrase: "red cross", ground: "3.6" }, { phrase: "red crescent", ground: "3.6" }, { phrase: "isis", ground: "3.6" },
    { phrase: "nbi", ground: "3.7" }, { phrase: "pnp", ground: "3.7" }
  ];
  // Joining words ignored when this tool compares two names for look-alikes (the tool's own convention).
  var FILLER = ["the", "a", "an", "and", "ang", "mga"];

  // The 18 regions (PSA PSGC; Negros Island Region re-created by RA 12000 of 11 June 2024).
  var REGIONS = [
    ["NCR", "NCR — National Capital Region"], ["CAR", "CAR — Cordillera Administrative Region"],
    ["I", "Region I — Ilocos Region"], ["II", "Region II — Cagayan Valley"], ["III", "Region III — Central Luzon"],
    ["IVA", "Region IV-A — CALABARZON"], ["MIMAROPA", "MIMAROPA Region"], ["V", "Region V — Bicol Region"],
    ["VI", "Region VI — Western Visayas"], ["NIR", "NIR — Negros Island Region"], ["VII", "Region VII — Central Visayas"],
    ["VIII", "Region VIII — Eastern Visayas"], ["IX", "Region IX — Zamboanga Peninsula"], ["X", "Region X — Northern Mindanao"],
    ["XI", "Region XI — Davao Region"], ["XII", "Region XII — SOCCSKSARGEN"], ["XIII", "Region XIII — Caraga"],
    ["BARMM", "BARMM — Bangsamoro Autonomous Region in Muslim Mindanao"]
  ];
  var REGIONS_SRC = "https://psa.gov.ph/classification/psgc";
  // RA 12000 (11 June 2024): the Negros Island Region is Negros Occidental, Negros Oriental and Siquijor (as normalised by dti.js).
  var NIR_PROVINCES = ["negros occidental", "negros oriental", "siquijor"];

  // Annex A: government-issued IDs DTI accepts.
  var IDS = ["Passport", "Driver's License", "PRC ID", "NBI Clearance", "Police Clearance", "Postal ID", "Voter's ID",
    "Unified Multi-Purpose ID", "OWWA ID", "Seaman's Book", "IBP ID", "Senior Citizen's ID", "PWD ID", "Government Office ID",
    "Validated State College/University ID", "PhilID or printed ePhilID"];

  var api = { FEES: FEES, SCOPES: SCOPES, FIXED: FIXED, GROUNDS: GROUNDS, RESTRICTED: RESTRICTED, ABBREVIATIONS: ABBREVIATIONS,
    WATCH: WATCH, FILLER: FILLER, REGIONS: REGIONS, REGIONS_SRC: REGIONS_SRC, NIR_PROVINCES: NIR_PROVINCES, IDS: IDS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DtiRules = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

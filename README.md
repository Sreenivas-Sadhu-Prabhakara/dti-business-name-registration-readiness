# DTI business-name registration readiness

A free, single-page tool for a Filipino sole proprietor who is about to register a business name on DTI's
Business Name Registration System (BNRS). It checks the proposed name against the rules DTI refuses names on,
picks the territorial scope that covers every place the business will set up, works out the fee with the
₱30 documentary stamp tax, and prints a go/no-go checklist. Part of the **Open MSME** family of free tools
for micro and small businesses in India and the Philippines.

## What it does

1. **Name** — you type the *dominant portion* and the *descriptor* the way BNRS asks for them. The tool:
   - blocks a name without a dominant portion or a descriptor (Rule IV s1);
   - blocks *company*, *corporation*, *incorporated* and *cooperative*, however they are typed (case,
     punctuation, hyphens as in "Co-operative", plurals), and warns on short forms (Inc, Corp, Co, Coop);
   - warns on DTI's own example words (Red Cross, Red Crescent, ISIS, NBI, PNP) and on words you add;
   - warns when the dominant portion only repeats the descriptor ("The Drugstore");
   - notes when the name is just your own true name, which needs no business-name registration;
   - compares your name with names you copy in from a BNRS search, ignoring capitals, spacing, punctuation,
     "the/and/ang/mga" and a plural s, and flags identical names, look-alikes (including the same words in
     another order, since Rule IV s1 lets the parts come in any order) and names that start with your
     dominant portion.
2. **Scope** — you list every place the business will have an office, store, stall, branch or plant during the
   5-year validity, now or later. Each place is keyed by region, province, city/municipality and barangay; the
   tool picks the narrowest of Barangay, City/Municipality, Regional or National that holds them all, shows
   what registering only for today's places would cost if you then need to re-apply, and explains, from
   Rule V s1, who could still register the same name elsewhere. It flags a province entered under two
   regions, and Negros Occidental, Negros Oriental or Siquijor entered outside the Negros Island Region
   (RA 12000 of 2024).
3. **Fee** — scope fee + ₱30 stamp tax, in integer centavos.
4. **Checklist** — NO-GO (something to fix), NOT YET (questions or checks left) or READY TO APPLY *as far as
   this tool can check*. The checks it cannot do itself — the BNRS availability search, an IPOPHL trademark
   search, the eleven refusal grounds that need judgement, the fee on DTI's site today — are tick boxes tied to
   the exact name and fee, and the BNRS search also to the scope (BNRS judges availability per scope, Rule V
   s1); change the name, scope or fee and those ticks no longer count.

## Who it's for

New Filipino sole proprietors (and the Negosyo Center staff or bookkeepers who help them) preparing a first
DTI business-name registration.

## Rules it implements

| Rule | What the tool uses | Source (read 29 Dec 2026) |
|------|--------------------|---------------------------|
| DAO 18-07 (Revised IRR of 2018 of Act No. 3883), Rule II s1–s2 | Who may apply (Filipino 18+, authorised non-Philippine national with an RA 7042 certificate, recognised refugee/stateless person); ID and representative letter | https://bnrs.dti.gov.ph/resources/download (scanned DAO 18-07) |
| DAO 18-07 Rule IV s1 | A name = dominant portion + descriptor (PSIC) | same |
| DAO 18-07 Rule IV s2–s3 | Only a name other than your true name is registered; the 11 grounds of refusal (examples from Annex F) | same; Annex F Undertaking |
| BNRS FAQ | *company / corporation / incorporated* only for SEC-registered partnerships and corporations; *cooperative* only for CDA-registered cooperatives | https://bnrs.dti.gov.ph/faq |
| DAO 18-07 Rule I s4.17, Rule V s1–s2 | Territorial scope: where you may locate and use the name, not where you may sell; how each scope is checked; a change of scope is a new application | download page; FAQ |
| DAO 18-07 Annex E; BNRS FAQ | Barangay ₱200, City/Municipality ₱500, Regional ₱1,000, National ₱2,000, + ₱30 documentary stamp tax (confirmed on the FAQ on 22 Dec 2026) | https://bnrs.dti.gov.ph/faq |
| DAO 18-07 Rule VIII s3–s4, Rule X s1.2 | 5-year validity; signage and certificate display; business permit within 6 months | download page |
| BNRS Registration Guide | Pay within 7 calendar days or the application is abandoned; certificate by email; non-Philippine nationals and refugees file documents at a DTI office | https://bnrs.dti.gov.ph/resources/registration-guide |
| PSA PSGC; RA 12000 (2024) | The 18 regions, including the Negros Island Region (Negros Occidental, Negros Oriental, Siquijor) | https://psa.gov.ph/classification/psgc |

**Not settled:** DTI has said it is revising DAO 18-07. No outcome was found by 29 December 2026. The page
says so on the checklist and Rules tab, and every fee figure can be changed there (the checklist then names
each figure you changed).

The comparison of names, the reading of Rule V s1 ("who else can still register") and the treatment of short
forms such as *Inc* are this tool's own conventions, not DTI's published method. DTI alone judges whether two
names are confusingly similar.

## Install and run

A static page: no build step, no dependencies, no network calls. Your entries stay in this browser's
localStorage (anyone using this browser profile on this device can read them); nothing is sent anywhere.

```sh
python3 -m http.server 8137      # then open http://localhost:8137/
node --test                      # engine tests
```

## Scope and accuracy

- It cannot see DTI's register or IPOPHL's trademark records. A name it raises nothing on may still be taken.
- It does not decide confusing similarity, deceptive names, names of other persons or the other judgement
  grounds; it asks you to check them.
- The watch list holds only DTI's own examples plus what you add. A word not on it is not cleared.
- It does not cover renewals or the late-renewal surcharge, the Mayor's/business permit, BIR registration,
  or SEC/CDA registration.
- DTI does not say how an online-only business should pick its scope; the tool uses the places you set up.
- It is not a DTI form and does not file anything. DTI's BNRS decides.

MIT licensed.

# Documentation Studio — user guide

Open **Documentation Studio** in the left nav.

- **QA Compliant (locked, default):** SA Notes are exactly
  `VOC / Issue / Action / Emotion` in that order with the default ` - ` separator.
  The template fields are disabled; imported attempts to weaken this profile are
  rejected and reset to defaults (with a message).
- **Built-in profiles:** Ultra Concise (fewer action phrases, still 4 fields),
  Detailed Investigation (explicitly permits an extra TAT field — shown only when a
  verified TAT was actually communicated), Transfer Only, Personal Style
  (Customer wording), Trainer-Specific (SDA wording).
- **Customise:** select a profile → edit SA/UDial/Task/Transfer/Callback/Escalation
  templates, separator, Cx-vs-Customer, pickup-executive-vs-SDA, action style
  (concise/standard/detailed), capitalisation, default emotion. Click a `{{variable}}`
  chip to append it, or type variables directly. Variables: `voc issue action
  actionShort emotion sep customer tat taskStatus transferSkill scenarioName
  category logisticsPartner productContext conditions verification`.
  Unresolved variables render **empty** — never fabricated values.
- **Set active** makes a profile drive Live Assist notes. **Duplicate / Delete /
  Reset defaults / Export JSON / Import JSON** manage profiles (saved locally).
- **Live preview** renders the selected profile against the current case; copy each
  output independently there or in Live Assist.
- **Manual edits** in Live Assist are never overwritten: a Draft chip appears, a
  diff line (“differs from generated from line N”), Undo/Redo buttons, and
  “Reset to generated”. Copying never submits anything to Smart Assist/UDial.
- Action truthfulness is profile-independent: unticked complaint/transfer stays
  “pending”; TAT appears only when ticked + entered.

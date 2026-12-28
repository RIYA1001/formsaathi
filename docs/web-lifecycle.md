# Web product lifecycle

1. **Understand.** Applicants comfortable with Hindi or an international
   language can struggle with formal English instructions and typing. Voice
   and editable transcripts reduce typing while keeping control with the
   applicant. The extension separately supports Gujarati.
2. **Define.** A public supported form can be loaded, prepared and explicitly
   submitted with a receipt. Private forms and special fields require Google Forms.
3. **Design.** Load, choose a language, answer, edit, confirm, review, and submit.
   See [architecture](web-architecture.md) for the server boundary and privacy.
4. **Build.** Keep the WXT extension independent. Use browser capabilities and a
   small Node function for public forms. Reuse the extension's review pattern,
   native field conventions and Hindi terminology. Keep the web and extension
   language sets distinct.
5. **Test.** Run the web tests and the live read-only probe in the manual script.
   Verify browser feature fallbacks and write only to a test form you own.
6. **Launch.** See [installation](web-installation.md) and
   [usage](using-formsaathi.md#web-application) for local and Vercel workflows.
7. **Measure.** Record aggregate counts in consented usability sessions:
   successful loads per attempt, parsed questions per known question set,
   valid translations per request, receipts per confirmed submission,
   unsupported questions per load, median completion time, and corrected
   suggestions per suggestion reviewed. No production telemetry is installed.
8. **Automate.** Run Node tests on parser or API changes. They exercise the same
   normalization and encoding as production, with controlled upstream responses
   for failure, retry and receipt. Use sanitized errors for issue reports.

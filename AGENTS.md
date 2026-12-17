# FormSaathi

- \`web/\` is the standalone Node.js web product. Run \`npm start\`, \`npm test\`,
  and \`npm run build\` from that directory. Vercel uses \`web/\` as its root.
- \`extension/\` is the WXT Chrome extension. Run \`npm run compile\` and
  \`npm run build\` there. Browser extension behavior is independent of the web UI.
- \`translation/\` contains optional local speech and translation services for
  the extension. The live web app uses browser language capabilities.
- Use public respondent URLs only. Never use a live Google Form for automated
  writes. Use a test form you own for submission QA and fictional data only.
- Keep original answers editable, keep sessions ephemeral, and do not log
  answers or claim a successful submission without Google confirmation.

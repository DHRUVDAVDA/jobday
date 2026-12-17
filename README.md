# Jobday

Mobile-first React Native job finder website. Static HTML/CSS/JavaScript, no login or dependencies.

## Try it privately

To test the GitHub Pages version locally:

```sh
npm test
npm start
```

Open http://localhost:8080. Pull real listings with `npm run refresh` (Node 24 with network access). The preview ships with a real snapshot collected from the feeds. Listings without an employer date are not labelled as newly posted. The list uses employer-hosted Greenhouse, Lever and Ashby boards configured in `scripts/feeds.mjs`, not every employer using those services. The remote toggle means remote as listed, not universal eligibility. Always check the original role.

## Drafting and privacy

Only job descriptions with an explicit application email get a Draft Email button. A listing that uses an application form gets Apply instead. The browser can generate a portable unsent .eml with a local PDF. Compatibility with editing .eml varies by mail app. Mailto opens a compose window without an attachment; attach the PDF yourself in that path. This site does not connect to your mailbox, write Gmail Drafts, send mail, or upload résumés. Do not commit private PDFs, credentials or personal data to GitHub. Job saves are local to each browser.

## GitHub Pages

This repo includes a public website served from the `docs/` folder. The two-hour schedule is not active yet. To enable it once workflow write access is available, put `deployment/pages.yml.example` at `.github/workflows/pages.yml`, switch Settings → Pages to GitHub Actions, set Actions variable `ENABLE_JOBDAY_DEPLOY` to `true`, and run the workflow manually. The public site links to employers for their original descriptions.

No personal résumé or credentials are included. Browsers save bookmarks locally and can generate an unsent email file; Jobday does not send email.

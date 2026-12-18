# AutoInspect AI

University of Lahore | Introduction to AI | Asad Sattar | 70177634

A used-car buyer records paint readings and body observations, reviews photo texture, compares costs and saves private inspection reports. The production app runs on Vercel with Neon PostgreSQL. Local development uses SQLite. The photo pilot uses three licensed images. No user interviews or field accuracy results are claimed.

## [Open the live application](https://autoinspect-ai-70177634.vercel.app)

Choose **Explore sample report** for temporary guest access. For persistent reports, create a personal account or use the separately supplied evaluator login. Open **Demo Alto 2022** for a synthetic inspection. The bonnet median of 245 µm stands out against a 108 µm vehicle median. Ask an inspector to recheck it before drawing conclusions about repairs.

The production check on 17 December 2026 covered the health endpoint, both course accounts, a report save and retrieval after signing out, refreshing and signing in again. The app sends images to the server for texture analysis. Each account can request up to eight scans per hour. Only upload photos you have permission to use.

## Start locally

Use Node 24 and npm. Run npm install and npm run dev, then open http://127.0.0.1:3000. The SQLite database is created on first launch. After npm run build, open public/index.html for the standalone guest sample. preview.html is the source template only.

Choose Explore sample report and compare the two cars. To test photos, create a disposable buyer account using an unused lowercase name and a long unique password. Save the recovery code privately. There are no public default credentials. Start an inspection, choose a panel, select a close-up, scan and review it. You can accept a suggestion, correct it manually, and save. Use only consented images without people or identifiable plates.

## Architecture

- workspace.jsx contains React components for navigation, accounts, the garage, reports and scan overlays. build.cjs bundles them with esbuild into public/index.html. The editor, login and comparison retain their existing browser handlers.
- server.cjs runs the local HTTP service with SQLite. The local service uses memory sessions and counters.
- api/index.js dispatches hosted requests to cloud.cjs. Express uses PostgreSQL for users, reports, quotas and session digests. The owner is obtained from the session. The browser never supplies it.
- analysis.cjs calculates medians, K-means groups, separate review thresholds, asking-price references and budgets. Guest data is temporary and browser-only.
- vision.cjs uses Sharp to decode bounded images, reject poor exposures and cluster texture scores. A highlight is a location for review, never a confirmed defect. Optional Gemini classification is configured with GEMINI_API_KEY and GEMINI_MODEL on the server. The optional provider path was not tested live. An approved suggestion is saved in the notes and observations. Photos are not persisted by the app.

## Publish

Import the Git repository into Vercel with the Other preset, Node 24, npm install, npm run build and public as the output directory. Use a new managed PostgreSQL database and keep the TLS pooled DATABASE_URL exclusively in Vercel environment settings. The startup schema needs table and index creation rights. Set ADMIN_PASSWORD and EVALUATOR_PASSWORD to distinct random strings of 12 to 128 characters. The reserved admin and evaluator users are provisioned on database startup. The admin has an aggregate inspection count and no access to other buyer records. Preview and production should have separate databases. No local account or database is included. Review provider costs before enabling optional classification.

Verify /healthz, /features, sign-up, save, reload, sign-out, second-device login, edit and delete on the public URL. Confirm that a second buyer cannot read or modify the first account. Check logs and rotate any exposed credentials. The private project archive includes a Git bundle. To restore history use git clone AutoInspect.bundle AutoInspect and push the cloned main branch to your own empty GitHub repository. The commits are genuine development checkpoints from one session, not semester-long evidence.

## Reproduce the checks

- npm test runs local API and persistence checks. Install Playwright and its Chromium browser for npm run test:mobile. On Windows the test can fall back to Edge. node verify.cjs also runs browser tests when Playwright is installed.
- cloud-test.cjs is restricted to a dedicated, disposable local PostgreSQL database at postgres://tester@127.0.0.1:55671/postgres. Set DATABASE_URL to that isolated test instance only. Run node cloud-test.cjs. It creates temporary test accounts. Discard the test database afterward.
- node submission.cjs regenerates the PDF files after browser tests produce the screenshots. Requires Playwright, Chromium or Edge and Sharp. Update the narrative if results change.
- node evaluate.cjs field-data/labels.json scores independently labelled photos locally. Use an array of objects like {"file":"example.jpg","consent":true,"source":"anonymous collection code","cells":[[3,2]]}. An empty cells array denotes a clean control. Cell coordinates are zero-based column then row. Keep raw photos and notes in field-data, excluded from Git and Vercel. Only include images licensed or consented for this use.

## Credits and limits

The fixed Lahore asking-price snapshot contains individual PakWheels source links visible in the editor. It is not a transaction dataset or a guarantee of fair value. Gauge review was tested with controlled perturbations only. OpenAI Codex assisted with code, testing, documentation, analysis and slides. Review and explain each part before presenting. Third-party components include React, Express, Sharp, postgres.js, esbuild and Playwright. See package metadata for licenses.

## Reproducible photo pilot

Run node evaluate.cjs evaluation/labels.json. The three licensed Commons photos, author credits, source URLs, licence links and preliminary AI-assisted labels are in evaluation/. The redistributed JPEGs are unmodified Wikimedia previews. The first annotated derivative is under CC BY-SA 4.0. Report Appendix A explains the annotated previews. Two of three damaged examples had at least one matching highlight, with six matches in twelve highlights. No clean images were included. Labels were chosen before prediction but lack independent expert review.


## Buyer review and validation, 18 December 2026

Open a report and select **View next actions** for a list based on the entered costs, unresolved panels, gauge deviations and outstanding checks. A repeat reminder is a precaution within 10% below the calculated deviation threshold, separate from the original review count. Use comparable metal panels. A uniform repaint can go undetected. Texture-only scans append notes without overwriting manual findings. Rejected images need a retake.

Run `node validation.cjs` for the checks recorded in `validation.json`. The median of the other listings for each trim had a mean absolute error of PKR 347,708 across 24 held-out asking prices. No transactions or future listings were tested. In 189 synthetic gauge scenarios, changes of 40% in either direction were flagged in all 54 trials, compared with 18 of 54 at 25%. These are simulations, not vehicle-level accuracy estimates. The same two of three original photos had a matching highlight across brightness and compression variants. The missed door dent remained a miss. Synthetic flat fields test image quality rejection only. Independent clean vehicles and technician labels are still needed.

Run `node mobile.cjs` after building for viewport and interaction regression tests. For isolated development only, `stress-local.cjs` uses a disposable PostgreSQL instance on loopback port 55671 and creates test data. Never point load tests at production.

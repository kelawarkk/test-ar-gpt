# ReproScience AR — prototype V2

## Publish on GitHub Pages
1. Extract the separate GitHub-ready ZIP. Upload its **contents** (index.html, css, js, lib, assets, etc.) to the root of a new GitHub repository. Do not upload the ZIP itself.
2. Commit to main. In Settings > Pages choose Deploy from a branch, main, / (root), then Save.
3. Open the published HTTPS URL on your phone. Use Continue as guest for the first demo.
4. Open AR Cards, print the PDF or display a marker on another screen. Open Scan AR, grant camera access, and point at the card.
5. For local development, open a terminal in app and run `python -m http.server 8000`, then open http://localhost:8000 on the same computer. Do not double-click index.html.

## Edit later
- app/css/style.css: visual design, V2 tokens at end.
- app/js/content.js: lessons, quizzes, model paths and animation captions.
- app/js/models.js: procedural models and animations.
- app/js/firebase-config.js: optional Firebase setup (see README).
- app/assets/models: Blender GLB exports; no custom Blender files supplied.

## Validation and limitations
JavaScript syntax checked with Node. Browser execution attempt was blocked by the test environment (ERR_BLOCKED_BY_ADMINISTRATOR); no successful runtime, camera, mobile or Firebase test is claimed for V2. Existing AR tracking implementation and marker data are retained. Camera-overlay animations are not world-tracked. Use guest or fictional accounts for the demo; local storage is not production authentication. Do not collect real student data until privacy, consent and security requirements are addressed. Verify learning content against the official textbook before evaluation. See README for original technical setup.

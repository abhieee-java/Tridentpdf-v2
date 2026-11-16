# TridentPDF interface redesign

Research and implementation: 16 November 2026. Platform: responsive web, keyboard and touch. The design borrows Apple's clarity, hierarchy, spacing and restrained surfaces; it remains a web application with real links and browser history.

## Research basis

- [Apple Human Interface Guidelines: design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles/): hierarchy, consistency and accessibility.
- [Apple UI Design Dos and Don'ts](https://developer.apple.com/design/tips/): legibility, appropriately sized touch controls, alignment, and layouts that fit the device.
- [Nielsen's ten usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/): system status, familiar vocabulary, user control, consistency, prevention, recognition, efficiency, minimalism, error recovery and help.
- [W3C WCAG 2.2 additions](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/): unobscured focus, target size, and alternatives to dragging. This is a design/engineering review, not a full accessibility certification or a user study.

UX laws are decision aids, not a universal checklist that can guarantee usability. The following are the relevant applications to this product; they are implementation judgments rather than measured improvements in conversion or task speed.

## Findings and decisions

| Principle | Repository observation | Implemented response |
| --- | --- | --- |
| Hierarchy / aesthetic usability | Competing colored badges, repeated shortcuts, separate desktop/mobile layouts | One headline, one primary upload action, neutral surfaces, a single responsive library |
| Hick–Hyman / progressive disclosure | 25 tools compete with overlapping quick-start lists | Visible categories and search; specific controls remain in each tool |
| Fitts / touch accessibility | Several small icon controls and a mouse-only shared upload area | 44px primary targets, whole-card links, keyboard activation for the shared dropzone |
| Gestalt proximity and similarity | Tool descriptions and actions repeated across different card versions | Consistent icon/title/description grouping; one card component for every viewport |
| Recognition / memory load | Long repeated instructions compete with tool names | Short familiar names; existing descriptions remain visible; categories retain text labels |
| Jakob / web conventions | Clicking some tool links opens a file picker instead of their destination | All tool cards navigate to existing canonical routes; modifier clicks retain browser behavior |
| Consistency / least surprise | Search ignores the selected category | Query and category filter together; result count and reset action explain empty results |
| User control and freedom | Returning to home loses search context | Filters are encoded in the home URL and restore on browser Back; change/remove document remain available |
| Visibility of status / feedback | Upload has weak local validation feedback | Busy state, file name, existing progress UI, ready document summary, announced errors |
| Error prevention and recovery | Shared drop events bubble to the global uploader | Stop local upload event propagation; prevent duplicate local loads; invalid replacements retain the active file |
| Accessibility / multiple input methods | Original static skip link targets replaced prerendered content | Visible-on-focus skip link targets the real main landmark; labeled search and clear controls; reduced motion |
| Trust / accurate language | Blanket local-only claims coexist with online AI and webpage tools | New home and footer distinguish local editing from online services |

## Interaction contract and capability inventory

| Entry | Owner / data | Outcome and recovery |
| --- | --- | --- |
| `/` → Open PDF or drop | HomeScreen delegates to App's existing document loader | Local PDF rendering; ready summary on success; error announcement on failure; existing file remains until a valid replacement loads |
| `/` → Try sample | Existing `createSamplePdf`, then the same App loader | Real three-page PDF, usable by existing tools |
| `/` → category + query | HomeScreen state; `searchTools(query, category)`; URL query parameters | Combined results; zero-result reset; no document bytes stored in URL |
| Tool card → canonical route | Existing tool/SEO registries and App navigation | All 25 registry tools remain reachable, including AI, security, scanning, extraction and comparison |
| Tool → browser Back | Existing history routing, filter values in previous URL | Restores home filters; active document remains owned by App |
| Ready document → Change file / remove | Existing App callbacks | Replacement picker or existing reset flow |
| Quick search / Ctrl+K / Cmd+K | Existing CommandPalette | Same destinations; Escape dismisses; `/` focuses home search without opening a second search surface |
| Privacy details / menu | Existing compliance, help, feedback, cache and appearance controls | Existing destinations and controls preserved |
| Shared tool upload | DocumentUploader | Click, Enter, Space, or drop; existing image/PDF/password workflows retained |

The sample graphic is decorative and hidden from assistive technology. It does not imply a user has uploaded a document. The sample button loads an actual PDF. No backend endpoints, PDF transforms, pricing, accounts, or deployment configuration are replaced.

## Validation

Run `npm run lint`, `npm run build`, then with the local server running:

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/check-workspace.mjs
```

The browser check covers all 25 home entries; combined filtering and empty-result reset; route navigation and Back restoration; real sample loading; invalid replacement recovery; document removal; skip-link focus; command palette open/Escape; widths 320, 390, and 768; desktop 1440; dark theme; reduced motion; and uncaught browser errors. Screenshots go to the system temporary directory unless `SCREENSHOT_DIR` is supplied. API calls are intercepted during the check to prevent telemetry or email side effects.

The production build also runs the repository's canonical, structured-data, sitemap and prerender checks for all 75 routes. Existing pdfjs eval and mixed static/dynamic import build warnings are unrelated to this redesign.

Dependency note: the supplied npm lockfile is missing optional dependency entries, so `npm ci` fails before compilation. Validation used `npm install --ignore-scripts --package-lock=false`; dependency manifests and lockfiles are unchanged.

Limitations: this pass does not certify every legacy tool's accessibility or legal/privacy copy. External AI, authentication, camera hardware and online rendering need configured services/devices and were not exercised. PDF transformation engines are unchanged. Further usability research should measure completion time and errors with real users.

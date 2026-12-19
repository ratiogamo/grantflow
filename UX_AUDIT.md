# GrantFlow UX audit and redesign

The prior responsive pass checked markup and HTTP availability, not browser layout. The problems below came from reviewing the actual routes and event handlers, not from treating a 200 response as a usability test.

| Area | Previous problem | Change |
|---|---|---|
| Navigation | Page transitions sometimes bypassed the URL; the mobile and desktop navigation were separate; unknown routes silently fell back. | One navigation, styled as a sidebar or bottom bar. Links support copying, reload, back/forward, and a recoverable not-found view. |
| Layout | Card metadata disappeared at mobile widths, columns were squeezed, and the pipeline required horizontal scrolling. | Reflowed cards and forms; stage columns wrap into rows; layout accounts for bottom navigation and phone safe-area insets. |
| Discovery | Search looked functional but did nothing. Hard-coded scores suggested more accuracy than the demo provided. | Real keyword and agency filters with shareable URLs and empty-state recovery. Editable focus topics drive ranking; no simulated eligibility verdict. |
| Submission prep | Compliance and draft controls returned demo toasts; pipeline and checklist edits disappeared on reload. | Working checklists, stage changes, target dates, draft editing, text download, and readiness tasks saved locally. |
| Trust | Seed entries mixed real programs and invented solicitations under official-looking labels. | Consistent fictional examples, native links to official program resources, and explicit boundaries on eligibility and submission. |
| Accessibility | Clickable wrappers skipped keyboard users, and navigation did not announce what changed. | Semantic links, labeled native inputs, visible focus, skip link, route-heading focus, status announcements, and reduced-motion support. |

## Regression coverage

`tests/workspace.spec.js` checks all core routes and the not-found view at widths from 320 to 1920 px. It exercises a mobile profile-to-draft workflow, local persistence, keyboard navigation, empty results, browser history, and an automated axe scan. Automated checks do not replace screen-reader testing, physical-device QA, or an accessibility conformance audit.

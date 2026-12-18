# Professional Agents for Federal Bank

Static prototype for supervising bank work, decisions, agent activity, access controls and usage. This local review is based on commit `0f7028f`. Changes to the prototype are saved in the current browser.

## Open the prototype

Open `index.html` directly, or run `python3 -m http.server 8080` in this directory and open `http://localhost:8080/`. There is no build step.

To create a single file for sharing, run `python3 export-standalone.py ../professional-agents-final-review.html`. It includes the scripts, styles, image assets and IBM Plex Sans.

## Review paths

| Workspace | What to review |
|---|---|
| Control Tower (`#overview`) | Approval queue, deadlines, function scorecard and the distinction between metered spend and case-linked run costs. |
| Cases & Approvals (`#cases`) | Presenter menu assignments, due dates, searchable filters and case evidence. Arjun Menon can review the ₹620 settlement decision at `#case/FBC-1042/approvals`. The exercise includes a reason, confirmation, Undo and a bank receipt such as `SETT-1042-01`. |
| Professional Agents (`#marketplace`) | All 49 agents by function. `#runs` shows technical attempts. The three worked examples open at `#run/RUN-5100/trace`, `#run/RUN-5106/trace` and `#run/RUN-7402/trace`. `#agent-builder` has four validation templates and approval requirements for write tools. |
| Bank Functions (`#functions`) | Ten function pages with performance, deployments, cases, systems and evidence. |
| Governance (`#governance`) | Trust Registry, policies, evaluations, reporting calendar, Bank Integrations & MCP and evidence exports. `#integrations/lab` exercises a bank-owned assistant and a personal assistant via Bank MCP. |
| Usage & Cost (`#operations`) | Metered usage, operating outcomes, workflow usage and model infrastructure. The budget compares the cap and forecast with the corresponding calendar month's spend. |

Assistant remains available in each workspace. The desktop sidebar and the More screen on phones expose the Presenter menu. **Reset demo data** clears the stored decisions, drafts, grants and presentation settings for this prototype in the current browser.

## Review data

| Item | Details |
|---|---|
| Presenter identities | Meera Nair (leadership), Arjun Menon (settlements), Divya Pillai (technology), Rahul Varghese (bank administration), Kavya Iyer (onboarding), Faisal Rahman (financial crime), Nisha Rao (regulatory change), Anjali Thomas (compliance assurance), Rohan Shah (card disputes), Vikram Bhat (financial control). |
| Merchant names | Sharma Book Depot, Kochi for the worked settlement. Nair Home Supplies in the other merchant example. |
| Model versions | Model registry samples use `fast-1.2`, `balanced-2.1` and `reasoning-1.0`. Worked run receipts show recorded example releases `fast-2.0` and `balanced-2.0`. |
| Reporting examples | Supervisory return evidence review, 18 Dec 2026 at 20:00 IST. KYC refresh circular response, 22 Dec at 17:00 IST. Cyber incident reporting window, 19 Dec at 18:00 IST. |
| Collections template | The validation record `COL-VAL-101` uses the catalogue example of payment received before scheduled outreach. |

## Source layout

- `index.html` defines the shell and asset order.
- `css/` contains the shared layout, workspace styles and design tokens.
- `js/assets.js` bundles the Federal Bank wordmark, workspace image and icons. `js/data.js` holds initial records.
- `js/app.js` handles rendering and persistence. `js/navigation.js` handles workspace grouping, headings and breadcrumbs.
- The other scripts cover approvals, cases, agent runs, the Assistant, governance and reporting.

Local storage keys are `federal-control-tower-v2-demo-r2`, `federal-control-tower-aml-v1` and `federal-control-tower-regulatory-v1`.

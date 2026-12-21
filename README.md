# Professional Agents for Federal Bank

Phase 7 local review of the bank supervision prototype, built on the Phase 6 review and based on `73f6568`. The application runs in the browser and stores review decisions, preferences and drafts on the current device.

## Open locally

Open `index.html` in a browser, or run `python3 -m http.server 8080` from this directory and open `http://localhost:8080/`. Generate a standalone review file with `python3 export-standalone.py ../professional-agents-phase-7-review.html`.

## Workspaces

| Group | Workspace | Main route | Review |
|---|---|---|---|
| Monitor | Control Tower | `#overview` | Business impact, decisions, both layers of bank work and the autonomy ladder. |
| Monitor | Bank Functions | `#functions` | All functions scorecard, desktop function pane, mobile picker and full function detail. |
| Operate | Cases & Approvals | `#cases` | Decision queue, bank evidence, and reviewer Insights. |
| Operate | Agent Runs | `#runs` | Attempts needing attention, all runs and performance. |
| Operate | Usage & Cost | `#operations` | Value, spending, function and agent caps, exception alerts and monthly chargeback. |
| Operate | Create Your Own Agents | `#agent-builder` | Design an agent, verify its output and request bank approval. |
| Operate | Professional Agents | `#marketplace` | Browse 49 catalogue agents and bank-built agents by deployment and autonomy level. |
| Control | Bank Integrations & MCP | `#integrations` | Systems and health, delivery failures, scoped tools, providers and both customer journeys. |
| Control | Governance | `#governance` | Agent Trust Registry, policies, evaluations, reporting, customer consent, Fraud & risk and Audit. |
| Control | Model Infrastructure | `#infra` | Model operations, registry, routing and limits, and guardrails. |

The Assistant starts closed on page load and on navigation. It is available across workspaces. On phones, More opens the remaining six workspaces and Settings. The Presenter menu switches roles and resets local review data.

## Value and review evidence

- `#operations/value` shows estimated hours saved, cost avoided, total cost, return and turnaround by workflow. It uses metered outcomes and editable assumptions. **Sample** marks derived figures. Rahul Varghese, the Bank admin presenter, can edit assumptions and each save appears in Audit.
- Platform and support costs are prorated on a 30-day basis. Narrower views allocate the fixed cost using the selected share of priced metering. The monthly Budget view remains based on the organisation-wide metering ledger.
- The starting sample uses 3,86,142 requests, 3,75,903 completions and 3,06,782 metered outcomes. These produce 29,571 hours saved, ₹1,33,07,031 cost avoided and a 5.01x gross return.
- The bank case register has 560 cases and 591 attempts in the default period. Representative case links in each scorecard open cases associated with disagreement reasons. The scorecard and promotion rules use a separate sample review ledger.
- `#cases/insights` uses bank case rows for approval timing, reviewer workload and open-case ageing. Its disagreement ranking uses the labelled sample review ledger. Counts link to the corresponding filtered queues.

## Agent deployment and autonomy

The deployment statuses are **Draft**, **Approval**, **Shadow**, **Live** and **Paused**. Catalogue entries awaiting deployment display **Not deployed**. A paused agent shows the actor and the reason when a record is available.

A Live or Shadow agent’s **Performance** tab shows reviewer agreement, overrides, straight-through handling where applicable, escalations, handling time and cost per case. The **About** tab shows the levels **Assist**, **Recommend**, **Act with approval** and **Act within limits**. A Live agent’s catalogue card and Governance Trust Registry display its current level.

### Settlement step-up walkthrough

1. As Meera Nair, open **Review autonomy decisions** on Control Tower. Open **Payment reconciliation and merchant settlement**.
2. Switch to **Arjun Menon** and use **Request step up**. Keep or edit the proposed limit up to ₹50,000 and record the reason.
3. Open the new **Autonomy change** case in Cases & Approvals and approve it as Arjun. Switch to **Anjali Thomas** for the independent Compliance Assurance approval.
4. Verify **Act within limits**, the limit, and both approvers on the agent page. The Trust Registry shares the level, Audit shows the decisions, and Evaluations lists the scheduled weekly sample check.

The autonomy actions change the local demonstration record. The sample review history does not change the bank case totals.

## Builder walkthrough

1. Open Create Your Own Agents. Select **Dispute review**, then **Create draft**.
2. Open **Limits & approvals**. Set the amount for human review to ₹25,000.
3. Open **Test** and choose **Run all tests**. Review the failed clearing evidence test. Add the suggested clearing check in **Job**, then rerun the suite.
4. Choose **Send for approval** after the eight tests pass. Switch to **Rohan Shah** in the Presenter menu, open the new case in Cases & Approvals and record the decision.
5. Find the new entry in Professional Agents with **Built by your bank** and **Shadow**. Use the draft lifecycle view to record the Shadow comparison and inspect the promotion conditions.

The approval checks require at least four of five regular tests and all three risk tests. The prototype's Shadow gate requires 50 recorded comparisons and a match rate of at least 95 percent. Test, Shadow and Live use browser-local sample runs. The builder does not connect to a bank backend.

## Customer journeys and review records

- `#integrations/lab` exercises the bank assistant and a personal assistant via Bank MCP, including grant and revoke.
- `#case/FBC-1042/approvals` opens the settlement decision. Arjun Menon can record the approval and bank receipt. Undo is available before the receipt is recorded.
- `#run/RUN-5100/trace`, `#run/RUN-5106/trace` and `#run/RUN-7402/trace` open the worked settlement, onboarding and AML traces.
- `#governance/incidents` lists fraud alerts, stopped policy breaches, agent risk and incidents. Agent risk scores are shared with the Trust Registry.
- Case and run record links open a drawer on the relevant list, for example `#cases/all?open=case:FBC-1042`. Reload preserves the record. Escape and browser Back close the drawer or return to the prior record. **Expand** opens the full-width route. Professional Agents open directly on their own page.
- Case and usage totals start at the 19 November to 18 December 2026 bank snapshot. New local decisions and cases join the current queues. Versions, seeded incidents and notice history use separate records.

## Case-linked agent executions

In **Cases & Approvals**, choose **Cases with runnable agents**. Open a case and use its workflow action. Professional Agents also links to those cases. The case keeps its original reference, shows the animated trace in **What the agents did**, and keeps reviewer actions under **Approvals**. **Agent Runs** shows each attempt and links back to the case.

- **Merchant settlement `FBC-1042`.** Run the settlement check. As Arjun Menon, approve the ₹620 adjustment with a reason. The posting run confirms the receipt and closes the case.
- **AML investigation `FBC-1066`.** Run the investigation. As Faisal Rahman, return the review for clearing evidence. Attach the clearing confirmation, run the evidence check again, and record the final disposition. The case retains both attempts.
- **Staff training `FBC-2490`.** Verify certification. The agent checks the course requirement and its authority, records the learning-system confirmation, and closes the case.

Reloading retains progress and decisions. Case-linked attempts appear in the operating queues and stay outside the reporting snapshot. Reset demo data from the Presenter menu to repeat the walkthrough.

## AML investigation workspace

Open `#case/FBC-1066/analysis` to review Nair Home Supplies. The investigation shows the selected attempt, its coverage, source-linked findings and the reviewer’s next action. Click a source to inspect that attempt’s masked record. Use Ask AI to ask about the findings, data covered or refund evidence. Its responses use the selected attempt’s local case records.

Run the investigation, then return the case for the clearing confirmation as Faisal Rahman in Approvals. Attach the record and re-run. Open Investigation to see the new evidence and compare it with the earlier attempt. The approval and disposition stay in the existing case workflow.

## Phase 7 review guide

| Area | Where to review | What to exercise |
|---|---|---|
| Record drawers | Cases, Runs, catalogue, Systems, Fraud & risk and Audit | Follow a linked case or attempt inside the drawer, use Back, reload the URL, and expand to the full-width record. Desktop drawers leave the queue usable. Phone drawers fill the screen. |
| Catalogue | `#marketplace` | Use Banking functions, search, deployment status and autonomy filters together. View agent opens a full page with About, Performance and Versions. Return to the catalogue to pick up the same filters. |
| Integrations | `#integrations/systems`, `#integrations/deliveries`, `#integrations/mcp`, `#integrations/channels` | Filter the health board, inspect a system’s dependencies and calls, progress a delivery recovery, and test MCP grants. Customer Journey Lab is available on both channels. |
| Version control | `#agent/a05/versions` | Compare two releases. Request rollback for Complaints and grievances. Assign the decision to Kavya Iyer, the sample function manager for this workflow. The live version changes on approval. Existing open cases retain their assigned version. |
| Emergency controls | `#overview` and `#governance/incidents` | As Divya Pillai, pause agents using Core banking and deposit servicing. Inspect the banner, cases marked Manual while paused and linked incident. Release after recording the recovery checklist. Anjali Thomas reviews the control independently in Cases & Approvals. |
| Notifications | Bell in the top bar and `#notifications/daily` | Open an item as Meera Nair and preview the daily summary. Switch presenters to see a different inbox. Email and Bank chat are local previews. |
| Governance | Trust Registry, Evaluations, Regulatory reporting and Customer consent | Review the model risk inventory, defensive evaluation results, sample FREE-AI mapping and processing register. Sample classifications and mappings are for review. |
| Infrastructure | `#infra`, `#infra/models`, `#infra/routing`, `#infra/guardrails` | Inspect per-model trends, routes and limits, then run the failover drill and find the result in Audit. Inspect masking counts and the evaluation evidence. |
| Cost controls | `#operations/budget` and `#operations/spend` | As Rahul Varghese, lower a function cap below its current spend. Inspect the alert and notification. To test enforcement, select the hold policy and approve the new case as the named manager. Review the settlement retry spike and export the chargeback CSV. |

Emergency pauses, autonomy caps, the customer MCP switch and budget holds are evaluated independently. Releasing one leaves other controls in effect. Case decision options follow the workflow: specialist approval flows retain their own reviewer actions.

The chargeback statement covers the 30-day bank snapshot. It allocates shared metering and platform and support costs by metered outcome share. The December budget uses calendar-month spend and a month-end forecast. The settlement retry charge trace reallocates existing tools and compute costs within the same month while preserving model, workflow and bank totals.

## Source

`index.html` defines the page shell. `css/` contains shared and workspace styles. `js/` contains the data, routes, views, approvals, builder lifecycle and previews. The standalone exporter includes bundled fonts and artwork.

Local storage keys are `federal-control-tower-v2-demo-r2`, `federal-control-tower-aml-v1` and `federal-control-tower-regulatory-v1`.

# Professional Agents for Federal Bank

Phase 5 local review of the bank supervision prototype, based on `cc19bf7`. The application runs in the browser and stores review decisions, preferences and drafts on the current device.

## Open locally

Open `index.html` in a browser, or run `python3 -m http.server 8080` from this directory and open `http://localhost:8080/`. Generate a standalone review file with `python3 export-standalone.py ../professional-agents-phase-5-review.html`.

## Workspaces

| Group | Workspace | Main route | Review |
|---|---|---|---|
| Monitor | Control Tower | `#overview` | Decisions, key metrics and five queues with a named owner. |
| Monitor | Bank Functions | `#functions` | Ten function pages with open cases, top agents, system health and spend. |
| Operate | Cases & Approvals | `#cases` | The approval queue, the bank decision and its evidence. |
| Operate | Agent Runs | `#runs` | Attempts needing attention, all runs and performance. |
| Operate | Usage & Cost | `#operations` | Spend by function, agent and model. The same ledger supports the monthly budget. |
| Operate | Create Your Own Agents | `#agent-builder` | Design an agent, verify its output and request bank approval. |
| Operate | Professional Agents | `#marketplace` | Browse 49 catalogue agents, bank-built agents and distribution options. |
| Control | Bank Integrations & MCP | `#integrations` | Systems and health, delivery failures, scoped tools, providers and both customer journeys. |
| Control | Governance | `#governance` | Agent Trust Registry, policies, evaluations, reporting, customer consent, Fraud & risk and Audit. |
| Control | Model Infrastructure | `#infra` | Model operations, route errors and timeouts, and the model registry. |

The Assistant is available across workspaces. On phones, More opens the remaining six workspaces and Settings. The Presenter menu switches roles and resets local review data.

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
- Table links open record previews. **Open full page** carries the origin through to the detail page. Earlier detail links scroll to the corresponding section.

## Source

`index.html` defines the page shell. `css/` contains shared and workspace styles. `js/` contains the data, routes, views, approvals, builder lifecycle and previews. The standalone exporter includes bundled fonts and artwork.

Local storage keys are `federal-control-tower-v2-demo-r2`, `federal-control-tower-aml-v1` and `federal-control-tower-regulatory-v1`.

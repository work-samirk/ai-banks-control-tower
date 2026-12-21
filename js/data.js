// Agent catalogue and connector requirements from the integration blueprint.
window.DB = {
  "agents": [
    {
      "id": "a01",
      "name": "Individual onboarding and KYC",
      "branch": "customer",
      "summary": "Checks an applicant’s identity and supporting documents.",
      "uses": [
        "Resumes stalled applications and sends unclear evidence for review."
      ],
      "example": "A savings applicant’s address differs across documents. The agent requests fresh proof and routes it to a bank reviewer.",
      "workflow": "Individual account opening and identity verification",
      "trigger": "New application, applicant return or expiring evidence",
      "systems": "Customer master and onboarding, core banking, identity verification and registries, document and signing tools, notifications",
      "sources": "Customer master supplies existing party records. The onboarding platform supplies application and consent versions. Identity verification returns document and session results.",
      "connection": "Read the onboarding record through a scoped application interface. Receive verification callbacks with applicant and session references. Obtain a separate bank permission for account creation.",
      "provider": "Setu DigiLocker and Setu Name Match for covered identity checks. Setu Aadhaar eSign for eligible signatures.",
      "output": "Onboarding records approved evidence. Core banking confirms any new account.",
      "approval": "Onboarding or KYC reviewer.",
      "exception": "Missing identity evidence, name mismatch or unavailable verification provider",
      "dependencies": [
        "c01",
        "c02",
        "c03",
        "c05",
        "c07",
        "c09",
        "c10"
      ]
    },
    {
      "id": "a02",
      "name": "Business onboarding and ownership",
      "branch": "customer",
      "summary": "Builds a view of a company’s owners, directors and authorised signers.",
      "uses": [
        "Checks business applications and changes to signing mandates."
      ],
      "example": "A company adds a signer. The agent flags that the board resolution allows joint signatures only.",
      "workflow": "Business account opening and mandate verification",
      "trigger": "New company or change in ownership or mandate",
      "systems": "Business onboarding, customer master, core banking, corporate registry, documents and screening",
      "sources": "The corporate registry supplies company directors and authorised signatories. The document store supplies declarations and signing resolutions. The bank customer master supplies related parties.",
      "connection": "Look up registry records under a permitted bank account. Read source documents by application and entity. Route approved changes through the bank mandate service.",
      "provider": "Setu business verification and Setu Switchboard for eligible registry checks. Setu Aadhaar eSign where eligible.",
      "output": "Business onboarding stores the evidence. Core banking records any approved mandate.",
      "approval": "Corporate KYC, legal or mandate checker.",
      "exception": "Unclear ownership, conflicting signing powers or expired resolution",
      "dependencies": [
        "c01",
        "c02",
        "c03",
        "c07",
        "c09",
        "c22"
      ]
    },
    {
      "id": "a03",
      "name": "Customer due diligence and KYC refresh",
      "branch": "customer",
      "summary": "Finds customers due for review and assembles their existing evidence.",
      "uses": [
        "Requests refreshed documents and routes higher-risk cases for deeper review."
      ],
      "example": "A business changes owners. The agent opens a review and lists which ownership documents need updating.",
      "workflow": "Periodic KYC review",
      "trigger": "Periodic review, change in risk or document expiry",
      "systems": "Customer master, KYC case system, registries, documents, screening and notifications",
      "sources": "The bank customer master and due diligence system supply customer risk, review dates and prior evidence. The screening system supplies linked alerts.",
      "connection": "Use scheduled due-date extracts and risk-change events. Grant read access to approved screening results and send reminders through the bank’s permitted contact channel.",
      "provider": "Setu DigiLocker, Setu Name Match and Setu’s Aadhaar verification for permitted refresh evidence.",
      "output": "KYC case system records the reviewed risk level and next review date.",
      "approval": "KYC owner. A separate bank action applies any restriction.",
      "exception": "Stale risk record, failed contact or unavailable verification route",
      "dependencies": [
        "c01",
        "c02",
        "c07",
        "c09",
        "c10",
        "c22"
      ]
    },
    {
      "id": "a04",
      "name": "Customer service and staff assist",
      "branch": "customer",
      "summary": "Answers routine banking questions using bank records and approved guidance.",
      "uses": [
        "Helps service staff pick up requests that need human judgement."
      ],
      "example": "A customer asks why a transfer is pending. The agent checks its status and passes the history to a representative.",
      "workflow": "Customer enquiry and staff handoff",
      "trigger": "Customer chat or call, or staff service request",
      "systems": "Customer service and contact centre, customer master, core banking, card processor, service policies",
      "sources": "The contact centre supplies the conversation and verified caller reference. Core banking and card servicing supply account or card status. The policy library supplies approved answers.",
      "connection": "Pass the verified customer and case to restricted service interfaces. Allow staff-only fields by role. Limit external assistants to approved customer reads and drafts.",
      "provider": "Setu Agentic Bill Payments for eligible bill queries. Bank MCP tools for approved customer enquiries.",
      "output": "Service desk logs the answer, draft request or handoff. Relevant system confirms approved actions.",
      "approval": "Service owner or domain approver.",
      "exception": "Unverified identity, sensitive request or unresolved intent",
      "dependencies": [
        "c01",
        "c02",
        "c03",
        "c04",
        "c10",
        "c24"
      ]
    },
    {
      "id": "a05",
      "name": "Complaints and grievances",
      "branch": "customer",
      "summary": "Builds a complaint timeline from customer contact and bank records.",
      "uses": [
        "Routes complaints, tracks response deadlines and drafts replies for review."
      ],
      "example": "A customer disputes an overdraft fee. The agent gathers the fee posting and earlier correspondence for the grievance desk executive.",
      "workflow": "Complaint triage, redress and closure",
      "trigger": "Complaint from branch, contact centre or assistant",
      "systems": "Case management, core banking, contact centre, payment switch and dispute platform",
      "sources": "The case system supplies the original complaint and receipt time. The bank ledger supplies postings. The dispute platform supplies scheme status.",
      "connection": "Subscribe to complaint events or import case files. Read linked postings and dispute references. Write the response and closure via the grievance case interface.",
      "provider": "Pine Labs Online payment or refund evidence and Setu refund status where the complaint concerns their transactions.",
      "output": "Bank case system records the reply, resolution and closure. The customer can see a limited status.",
      "approval": "Grievance owner.",
      "exception": "Disputed facts, multiple issues or missing payment evidence",
      "dependencies": [
        "c02",
        "c03",
        "c10",
        "c12",
        "c14"
      ]
    },
    {
      "id": "a06",
      "name": "Relationship growth and retention",
      "branch": "customer",
      "summary": "Identifies eligible offers and useful follow-ups for relationship managers.",
      "uses": [
        "Supports lead qualification, renewal outreach and appointment booking."
      ],
      "example": "A fixed deposit nears maturity. The agent checks contact preferences and prepares renewal options for the relationship manager.",
      "workflow": "Lead qualification, outreach and renewal",
      "trigger": "New lead, upcoming renewal or relationship review",
      "systems": "Customer relationship system, product and eligibility rules, notifications and marketing consent",
      "sources": "The customer relationship system supplies lead and contact history. Product decisioning supplies eligible offers. Marketing consent supplies contact permission.",
      "connection": "Use limited customer and offer lookups. Verify contact permission before dispatch. Send through the bank channel and record the delivery result against the lead.",
      "provider": "GrowthHub for eligible merchant loyalty or campaign signals. Setu GrowthX is a candidate subject to data-purpose and contract review.",
      "output": "Customer relationship system records next step, campaign outcome or appointment.",
      "approval": "Sales or product owner.",
      "exception": "Withdrawn contact permission or uncertain product eligibility",
      "dependencies": [
        "c02",
        "c05",
        "c10",
        "c28"
      ]
    },
    {
      "id": "a07",
      "name": "Account and card servicing",
      "branch": "accounts",
      "summary": "Handles routine account requests and prepares approved card or profile changes.",
      "uses": [
        "Supports statements, address updates, and card activation, freeze or replacement."
      ],
      "example": "A customer reports a lost card. The agent verifies the card and routes a freeze request through bank confirmation.",
      "workflow": "Account statement, profile update and card controls",
      "trigger": "Customer asks for a statement, address change or card action",
      "systems": "Customer master, core banking, card processor, documents and service channels",
      "sources": "Core banking supplies holder relationships and statements. The card processor supplies masked card and control state. The customer master supplies mandate and contact records.",
      "connection": "Use authenticated statement and card reads. Prepare address and card changes through bank-approved service interfaces with customer confirmation and a status lookup.",
      "provider": "Credit+ where the bank uses it as card processor. Setu Penny Drop may supply account verification evidence.",
      "output": "Core banking or the card processor records the approved change. Service case captures confirmation.",
      "approval": "Bank servicing or card operations approver.",
      "exception": "Unclear joint-account mandate, expired verification or unknown processor status",
      "dependencies": [
        "c01",
        "c02",
        "c03",
        "c04",
        "c07",
        "c09",
        "c10"
      ]
    },
    {
      "id": "a08",
      "name": "Branch cash and ATM operations",
      "branch": "accounts",
      "summary": "Compares branch and cash machine balances with recorded cash movements.",
      "uses": [
        "Flags cash shortages and prepares replenishment or technician requests."
      ],
      "example": "A cash machine shows fewer notes than expected. The agent opens a reconciliation task with the machine and ledger records.",
      "workflow": "Branch cash reconciliation and machine servicing",
      "trigger": "Daily cash close, cash threshold or ATM alert",
      "systems": "Core banking, general ledger, payment switch, branch cash and ATM systems, service desk",
      "sources": "Teller and vault systems supply counted cash. ATM journals supply device totals. Core banking and the general ledger supply postings.",
      "connection": "Read cash and machine journals through branch extracts and approved telemetry. Send dispatch to service management. Use the cash management approval channel for movements.",
      "provider": "Bank-owned cash and device interfaces. No Pine Labs or Setu dependency assumed for cash machine journals.",
      "output": "Cash and ledger systems record approved movements. The service desk records ATM work orders.",
      "approval": "Cash or branch controller. ATM operations own dispatch.",
      "exception": "Missing cash count, lost telemetry or unmatched replenishment",
      "dependencies": [
        "c03",
        "c11",
        "c12",
        "c16",
        "c27"
      ]
    },
    {
      "id": "a09",
      "name": "Loan origination and readiness",
      "branch": "lending",
      "summary": "Checks whether a loan application has the documents and approvals it needs.",
      "uses": [
        "Tracks disclosures, signatures and repayment mandates before release."
      ],
      "example": "A home loan file has a signed offer and an incomplete repayment mandate. The agent flags the missing requirement.",
      "workflow": "Loan application readiness and repayment mandate setup",
      "trigger": "New loan application, milestone or missing document",
      "systems": "Loan origination, core and loan servicing, identity and bureau providers, financial data and document signing",
      "sources": "Loan origination supplies the application, price, conditions and disclosures. Verification, bureau and financial data services supply evidence. The mandate service supplies readiness.",
      "connection": "Read versioned application and evidence interfaces. Receive signature and mandate status. Pin the approved document version and route release through separate bank controls.",
      "provider": "Setu DigiLocker, Account Aggregator Gateway, Aadhaar eSign and Setu AutoPay for eligible Indian workflows.",
      "output": "Loan origination records readiness. Loan servicing tracks acceptance, mandate and release separately.",
      "approval": "Origination checker. Lending owns disbursement.",
      "exception": "Conflicting application records, changed fees or unverified mandate",
      "dependencies": [
        "c03",
        "c05",
        "c06",
        "c07",
        "c08",
        "c09",
        "c12"
      ]
    },
    {
      "id": "a10",
      "name": "Credit appraisal and underwriting",
      "branch": "lending",
      "summary": "Assembles financial evidence and drafts a credit recommendation for review.",
      "uses": [
        "Compares borrower affordability, exposure and evidence against lending policy."
      ],
      "example": "A small business seeks a loan. The agent reconciles declared sales with bank deposits and flags a mismatch.",
      "workflow": "Credit appraisal and underwriting decision",
      "trigger": "Loan file ready for appraisal or scheduled reappraisal",
      "systems": "Loan origination and servicing, credit bureau and consented financial data, documents, credit policy and model registry",
      "sources": "Credit bureaus and permitted financial data providers supply borrower records. Origination supplies application and exposure. The model registry supplies score and rule versions.",
      "connection": "Use purpose-scoped bureau and financial data access. Attach evidence to the bank credit workspace. Send approved decisions through the origination decision service.",
      "provider": "Setu Account Aggregator Gateway, Setu Insights or SignalIQ for eligible financial evidence. Bank approval stays in loan origination.",
      "output": "Credit memo and reviewed decision go to origination with reasons and overrides.",
      "approval": "Credit authority.",
      "exception": "Stale financials, missing bureau result or uncertain borrower-group links",
      "dependencies": [
        "c05",
        "c06",
        "c08",
        "c09",
        "c24",
        "c26"
      ]
    },
    {
      "id": "a11",
      "name": "Invoice finance verification",
      "branch": "lending",
      "summary": "Matches invoices to purchase orders, delivery records and previous funding.",
      "uses": [
        "Flags duplicate invoices, changed amounts and unverified delivery."
      ],
      "example": "A supplier submits an invoice already financed at the bank. The agent links the earlier draw for review.",
      "workflow": "Invoice matching and duplicate financing review",
      "trigger": "Invoice financing request or new receivables file",
      "systems": "Factoring or loan systems, company and tax registries, invoice repository, procurement records and governed data feeds",
      "sources": "The seller and buyer supply invoices and delivery receipts. Procurement supplies purchase orders. The factoring system supplies previous financing and assignments.",
      "connection": "Import approved invoice files or use partner interfaces. Share only permitted supplier and buyer references. Check bank exposure before returning an eligibility pack.",
      "provider": "Setu Bharat Connect Business-to-Business Payments for eligible invoice and payment evidence, subject to access confirmation.",
      "output": "Factoring or lending system records verified eligibility or approved draw.",
      "approval": "Factoring or credit reviewer.",
      "exception": "Missing buyer confirmation, near-duplicate invoice or disputed credit note",
      "dependencies": [
        "c05",
        "c06",
        "c07",
        "c09",
        "c30",
        "c33"
      ]
    },
    {
      "id": "a12",
      "name": "Syndicated lending administration",
      "branch": "lending",
      "summary": "Calculates each participating lender’s share of a draw or repayment.",
      "uses": [
        "Prepares notices and follows up on lender funding or receipt differences."
      ],
      "example": "A borrower requests a draw. The agent allocates lender shares and flags a short payment from one participant.",
      "workflow": "Syndicated loan draw, allocation and servicing",
      "trigger": "Facility amendment, draw, repayment or reporting close",
      "systems": "Syndicated loan servicing, document repository, general ledger, cash management and trade messaging",
      "sources": "The facility system supplies tranche terms and lender shares. The contract archive supplies amendments. Cash management and the ledger supply settlement evidence.",
      "connection": "Read facility and participant records. Exchange bank-approved notices or files with participating lenders. Route cash instructions through a separate authorised channel.",
      "provider": "Setu Aadhaar eSign could support eligible local documents. Facility agency and settlement interfaces are bank-specific.",
      "output": "Facility system records lender allocations, notices and confirmed servicing status.",
      "approval": "Facility agent and authorised payment checker.",
      "exception": "Lender position discrepancy, expired instruction or conflicting receipt",
      "dependencies": [
        "c06",
        "c09",
        "c11",
        "c15",
        "c17"
      ]
    },
    {
      "id": "a13",
      "name": "Stressed loan monitoring and resolution",
      "branch": "lending",
      "summary": "Tracks overdue loans, risk classifications awaiting review and recovery milestones.",
      "uses": [
        "Surfaces provision changes and prepares cases for workout review."
      ],
      "example": "A backdated repayment changes a loan’s arrears. The agent prompts the credit team to reassess its classification.",
      "workflow": "Delinquency classification, provisioning and loan recovery",
      "trigger": "Arrears update, provision run or recovery milestone",
      "systems": "Loan origination and servicing, general ledger, credit policy, risk and legal case records",
      "sources": "Loan servicing supplies instalments and postings. The provision system supplies prior classifications. Legal and recovery cases supply authorised milestones.",
      "connection": "Take dated servicing and ledger extracts and matched evidence. Route classification, provision and recovery to separate bank approval queues.",
      "provider": "Setu Account Aggregator Gateway or SignalIQ is optional for approved borrower monitoring. Bank servicing remains the source of balances.",
      "output": "Credit and finance systems record approved classification or provision. Recovery case records resolution.",
      "approval": "Credit risk or finance. Resolution committee decides workout.",
      "exception": "Backdated payment, conflicting restructure terms or contested legal stage",
      "dependencies": [
        "c05",
        "c06",
        "c08",
        "c11",
        "c24",
        "c25"
      ]
    },
    {
      "id": "a14",
      "name": "Collections outreach and commitments",
      "branch": "lending",
      "summary": "Identifies overdue accounts and records customer promises to pay.",
      "uses": [
        "Prepares permitted reminders and sends hardship or disputed cases to staff."
      ],
      "example": "A borrower paid overnight. The agent checks the updated loan ledger and suppresses the morning reminder.",
      "workflow": "Overdue outreach and payment commitment tracking",
      "trigger": "Instalment due, confirmed delinquency or missed payment commitment",
      "systems": "Collections and loan servicing, customer case management, payment status, notifications and consent",
      "sources": "Loan servicing supplies current dues and allocated payments. The case system supplies disputes and promises. Contact records supply permission and delivery.",
      "connection": "Read dues just before contact. Use approved messaging. Reconcile provider payment or mandate callbacks with the loan ledger before progressing the case.",
      "provider": "Setu AutoPay or Setu Bharat Connect BillCollect for eligible collections. Pine Labs Online Payment Links where contracted.",
      "output": "Collections system logs the contact or commitment. Loan ledger confirms payment.",
      "approval": "Collections supervisor for escalations, hardship or settlement.",
      "exception": "Stale balance, disputed debt, hardship flag or withdrawn contact permission",
      "dependencies": [
        "c02",
        "c06",
        "c10",
        "c12",
        "c28"
      ]
    },
    {
      "id": "a15",
      "name": "Trade finance and FX checks",
      "branch": "markets",
      "summary": "Checks trade documents and remittance details against approved bank rules.",
      "uses": [
        "Flags shipment, amount or purpose discrepancies for a trade operations executive."
      ],
      "example": "An export shipment date falls outside the letter of credit terms. The agent cites both records for review.",
      "workflow": "Trade document and FX review",
      "trigger": "Trade document presentation, guarantee expiry or remittance request",
      "systems": "Trade finance and FX, registry and document checks, market rates and sanctions screening",
      "sources": "Trade systems supply letters of credit and amendments. The customer supplies invoices and shipping records. Treasury and screening supply rates and outcomes.",
      "connection": "Import signed and versioned trade documents. Read approved market and screening sources. Release actions through the bank trade or FX interface.",
      "provider": "Bank trade platform, correspondent feeds and approved external registries.",
      "output": "Trade or FX system records discrepancy, reviewed instruction and settlement receipt.",
      "approval": "Trade checker or authorised FX approver.",
      "exception": "Conflicting documents, missing shipping evidence or unclear payment purpose",
      "dependencies": [
        "c07",
        "c09",
        "c17",
        "c18",
        "c22"
      ]
    },
    {
      "id": "a16",
      "name": "Custody and trade settlement reconciliation",
      "branch": "markets",
      "summary": "Matches securities trades against custody holdings and cash settlement.",
      "uses": [
        "Flags missing cash, quantity differences and partial settlements."
      ],
      "example": "A client’s bond trade settles only in part. The agent identifies the outstanding quantity and cash difference.",
      "workflow": "Custody and trade settlement reconciliation",
      "trigger": "Trade match, settlement event, custody statement or close",
      "systems": "Custody and clearing, trade and FX records, settlement rail and general ledger",
      "sources": "Custodian and clearing statements supply positions and trade acknowledgements. Bank settlement records and the general ledger supply cash and collateral.",
      "connection": "Ingest custodian, clearing and bank statement files by account and date. Reconcile quantity and cash. Submit corrections through the authorised settlement channel.",
      "provider": "Bank custody platform and approved settlement or depository feeds.",
      "output": "Custody system records break or approved correction. Cash and holdings confirm closure.",
      "approval": "Custody or securities settlement checker.",
      "exception": "Partial settlement, mismatched holdings or unresolved cash break",
      "dependencies": [
        "c11",
        "c12",
        "c17",
        "c19"
      ]
    },
    {
      "id": "a17",
      "name": "Wealth portfolio review",
      "branch": "markets",
      "summary": "Compares holdings with the customer’s objectives and risk profile.",
      "uses": [
        "Prepares review summaries and flags holdings that need adviser attention."
      ],
      "example": "A portfolio’s equity share exceeds the agreed range. The agent quantifies the difference for the adviser.",
      "workflow": "Portfolio valuation and suitability review",
      "trigger": "Portfolio review date, customer request or allocation deviation",
      "systems": "Customer relationship system, wealth and custody platform, consented financial data, market prices and suitability policy",
      "sources": "Wealth and custody systems supply holdings and transactions. Market feeds supply prices. The adviser record supplies consent and suitability.",
      "connection": "Use authorised portfolio and licensed pricing reads. Check ownership, dates and purpose. Send the review to the adviser workspace before publication.",
      "provider": "Setu Account Aggregator Gateway and Setu Insights may supply eligible held-away financial information.",
      "output": "Wealth platform retains the approved review or advice. Any order uses its own approval path.",
      "approval": "Authorised adviser.",
      "exception": "Stale price, incomplete holdings or outdated suitability assessment",
      "dependencies": [
        "c02",
        "c08",
        "c18",
        "c19",
        "c24"
      ]
    },
    {
      "id": "a18",
      "name": "Insurance distribution and servicing",
      "branch": "markets",
      "summary": "Helps the bank send referrals and servicing requests to insurers.",
      "uses": [
        "Tracks renewals, policy updates and claims through insurer acknowledgement."
      ],
      "example": "A customer asks to change a nominee. The agent forwards the approved request and checks the insurer’s response.",
      "workflow": "Insurance referral, policy servicing and claim handoff",
      "trigger": "Referral, policy change, renewal or claim",
      "systems": "Customer relationship system, insurer partner interface, identity, documents and notifications",
      "sources": "The bank records consent and referrals. The insurer supplies policies, acknowledgements and claim decisions. Document storage supplies submitted evidence.",
      "connection": "Use insurer-approved referral and status interfaces. Limit bank access to the relevant customer and policy. Attach signed records via the approved channel.",
      "provider": "Insurer partner interface. Setu Aadhaar eSign is an option where the document and signing process qualify.",
      "output": "Bank records the referral and status. Insurer confirms the policy change or claim outcome.",
      "approval": "Bank distribution owner or insurer adjudicator.",
      "exception": "Unverified claimant, expired policy or missing insurer acknowledgement",
      "dependencies": [
        "c02",
        "c07",
        "c09",
        "c10",
        "c20"
      ]
    },
    {
      "id": "a19",
      "name": "Capital markets compliance workspace",
      "branch": "markets",
      "summary": "Maps securities obligations to the entities and activities they cover.",
      "uses": [
        "Checks supporting disclosures and drafts filings or remediation tasks."
      ],
      "example": "A bank’s brokerage subsidiary faces a revised return. The agent flags the affected fields for its compliance signatory.",
      "workflow": "Capital markets obligation review and filing",
      "trigger": "New activity, regulatory publication, exception or reporting deadline",
      "systems": "Securities operations, regulatory sources and filing, documents, governance and control systems",
      "sources": "Regulator publications supply rule versions. Securities platforms supply positions and transactions. The bank governance register supplies the entity’s licence and obligations.",
      "connection": "Ingest official rule sources and approved securities records per legal entity. Connect the authorised filing channel separately and track its acknowledgement.",
      "provider": "Bank and subsidiary securities platforms and the applicable regulator’s filing channel.",
      "output": "Compliance register stores findings. Approved filing and acknowledgement stay with the applicable entity.",
      "approval": "Entity compliance signatory.",
      "exception": "Unclear jurisdiction, entity licence or reporting obligation",
      "dependencies": [
        "c09",
        "c19",
        "c23",
        "c24",
        "c25"
      ]
    },
    {
      "id": "a20",
      "name": "Payment reconciliation and merchant settlement",
      "branch": "partners",
      "summary": "Matches payment activity, fees, refunds and merchant settlements to bank postings.",
      "uses": [
        "Finds missing or duplicate entries and prepares settlement exceptions."
      ],
      "example": "A merchant payout differs from the settlement file. The agent traces an unmatched partial refund and routes the break.",
      "workflow": "Payment-to-ledger and merchant settlement reconciliation",
      "trigger": "Bank statement, settlement file or unmatched payment",
      "systems": "Payment switch and clearing, acquiring processor, merchant settlement, core banking, general ledger and governed payment feeds",
      "sources": "The payment switch and processors supply captures, refunds, fees and settlements. Core banking and the general ledger supply final postings and bank cash records.",
      "connection": "Ingest merchant payment events and settlement files. Match provider references to the ledger by merchant, batch, amount and date. Stage any adjustment for bank approval.",
      "provider": "Pine Labs Online (Plural), Pine Labs In-store with Plutus Smart, Credit+, or Setu payment records where contracted.",
      "output": "Reconciliation system records breaks. Bank ledger confirms any approved adjustments.",
      "approval": "Settlement operations checker.",
      "exception": "Unmatched references, unexplained totals or late adjustments",
      "dependencies": [
        "c03",
        "c11",
        "c12",
        "c13",
        "c33"
      ]
    },
    {
      "id": "a21",
      "name": "Payment disputes and chargebacks",
      "branch": "partners",
      "summary": "Builds evidence for disputed payments and tracks scheme deadlines.",
      "uses": [
        "Supports duplicate debits, disputed card purchases and refunds customers have not received."
      ],
      "example": "A cardholder reports a duplicate debit. The agent compares both postings and prepares the dispute for review.",
      "workflow": "Dispute investigation, evidence submission and resolution",
      "trigger": "Customer or merchant complaint, or dispute notification",
      "systems": "Bank complaint system, core banking, card processor, payment switch, merchant gateway and scheme dispute portal",
      "sources": "The complaint system supplies initial facts. The issuer, acquiring gateway and ledger supply the original debit, refunds and settlement. The scheme supplies case rules and deadlines.",
      "connection": "Read the original transaction and scheme case under the bank’s role. Assemble the evidence. Use the bank’s entitled submission interface or a reviewer’s manual handoff.",
      "provider": "Pine Labs Online (Plural) and Plutus Smart for merchant evidence. Credit+ where contracted. Setu dispute evidence for covered merchant or aggregator transactions.",
      "output": "Dispute system stores the evidence, submission receipt and outcome. Bank ledger confirms any adjustment.",
      "approval": "Disputes executive and authorised posting approver where required.",
      "exception": "Missing evidence, duplicate refund, expired deadline or missing scheme access",
      "dependencies": [
        "c02",
        "c03",
        "c04",
        "c12",
        "c13",
        "c14"
      ]
    },
    {
      "id": "a22",
      "name": "Bulk payouts",
      "branch": "partners",
      "summary": "Checks payout files for valid beneficiaries, funding and duplicates.",
      "uses": [
        "Tracks each payment through approval, release and final bank posting."
      ],
      "example": "A payroll batch returns some payments. The agent identifies the rejected lines and prevents confirmed payments from being resent.",
      "workflow": "Batch payout approval, submission and reconciliation",
      "trigger": "Approved payout request or scheduled beneficiary file",
      "systems": "Cash management, beneficiary and payout system, core banking, payment rails, general ledger and screening",
      "sources": "The client payout file supplies intended payments. The beneficiary system supplies verified recipients. Screening, funding and bank posting records confirm eligibility and final state.",
      "connection": "Validate each line under an approved bank role. Release through the entitled payout interface with a stable instruction reference. Look up uncertain status before retry.",
      "provider": "Pine Labs Online Payouts for entitled programmes. Setu Penny Drop for eligible beneficiary checks.",
      "output": "Payout system logs release and per-item status. Bank ledger confirms posting or return.",
      "approval": "Separate payment preparer and release approver.",
      "exception": "Funding shortfall, partial acceptance or unconfirmed submission",
      "dependencies": [
        "c01",
        "c03",
        "c07",
        "c11",
        "c12",
        "c15",
        "c22"
      ]
    },
    {
      "id": "a23",
      "name": "Fintech and partner channel oversight",
      "branch": "partners",
      "summary": "Checks partner activity against bank-approved contracts and data permissions.",
      "uses": [
        "Tracks fund flows, service issues and corrective actions."
      ],
      "example": "A lending partner sends funds to an unexpected account. The agent compares the flow with the agreed routing and raises an exception.",
      "workflow": "Fintech partner obligation and fund-flow review",
      "trigger": "Partner onboarding, contract change, periodic review or incident",
      "systems": "Partner oversight portal, contracts, payment records, consented data, privacy and procurement tools",
      "sources": "Contracts supply authorised operating terms. Partner systems supply service and incident reports. Payments and consent systems supply evidence of permitted flows.",
      "connection": "Onboard each partner feed with approved entity and field scope. Import signed evidence and contractual targets. Write issues to the bank oversight system.",
      "provider": "Setu Account Aggregator Gateway and Pine Labs partner feeds where the bank has the contracted role and data rights.",
      "output": "Partner register records remediation or accepted restrictions and evidence.",
      "approval": "Bank partnership or compliance owner.",
      "exception": "Missing partner evidence, unapproved data use or unsigned changes",
      "dependencies": [
        "c08",
        "c12",
        "c21",
        "c24",
        "c28",
        "c30"
      ]
    },
    {
      "id": "a24",
      "name": "Liquidity and balance sheet risk",
      "branch": "treasury",
      "summary": "Forecasts cash needs and checks liquidity limits across currencies.",
      "uses": [
        "Surfaces funding gaps and explains changes in interest-rate exposure."
      ],
      "example": "Large withdrawals and upcoming maturities create a projected cash shortfall. The agent alerts treasury with the timing and amount.",
      "workflow": "Liquidity position, gap forecast and limits review",
      "trigger": "Reporting cut-off, intraday cash update or major market move",
      "systems": "Treasury and market data, asset-liability risk system, core banking, loan servicing, payment switch and general ledger",
      "sources": "Treasury supplies positions, maturities and scenario inputs. Market providers supply dated rates. The ledger, deposits and payment switch supply cash and postings.",
      "connection": "Use timed positions and ledger extracts by legal entity and currency. Read licensed curves. Publish reviewed alerts or forecasts to treasury.",
      "provider": "Bank treasury and market data interfaces.",
      "output": "Treasury platform records forecast, limit alert or signed scenario.",
      "approval": "Treasury or asset-liability management owner.",
      "exception": "Stale market data, backdated cash or unexplained ledger differences",
      "dependencies": [
        "c03",
        "c06",
        "c11",
        "c12",
        "c18",
        "c33"
      ]
    },
    {
      "id": "a25",
      "name": "Capital, concentration and stress planning",
      "branch": "treasury",
      "summary": "Estimates how scenarios and concentrated exposures affect capital.",
      "uses": [
        "Prepares capital review and stress-test evidence for risk and finance."
      ],
      "example": "Several borrowers belong to one group. The agent combines their exposures and flags a potential concentration limit breach.",
      "workflow": "Capital, concentration and stress scenario review",
      "trigger": "Capital reporting cycle, exposure limit trigger or stress scenario request",
      "systems": "Capital and risk systems, loan and origination records, general ledger, treasury, model and regulatory reporting tools",
      "sources": "The general ledger supplies capital balances. Lending and treasury supply exposures. Risk and model systems supply group links, risk weights and scenarios.",
      "connection": "Connect dated inputs through governed data views. Attach calculation evidence to the risk platform. Use a separate channel for accepted returns.",
      "provider": "Bank capital and risk engines, model registry and authorised regulatory channel.",
      "output": "Risk system retains approved stress results and planning pack. Supervisory filing has its own workflow.",
      "approval": "Capital and risk reviewers. Finance or committee signs off.",
      "exception": "Uncertain group exposure, stale parameters or unreconciled positions",
      "dependencies": [
        "c05",
        "c06",
        "c11",
        "c18",
        "c23",
        "c25",
        "c26"
      ]
    },
    {
      "id": "a26",
      "name": "Treasury markets research",
      "branch": "treasury",
      "summary": "Summarises licensed market data and research for the treasury desk.",
      "uses": [
        "Flags changes in prices, rates and currencies that warrant a review."
      ],
      "example": "A surprise rate announcement moves short-term yields. The agent prepares a briefing with source timestamps for treasury.",
      "workflow": "Market monitoring and treasury briefing",
      "trigger": "Scheduled market briefing, analyst question or permitted alert",
      "systems": "Licensed market and economic feeds, treasury and investment platforms, research archive and publication policy",
      "sources": "Licensed market feeds supply quotes and economic releases. The research archive supplies approved commentary. Treasury supplies permitted positions.",
      "connection": "Read market data within its redistribution rights. Limit position access by desk and legal entity. Send cited briefs to the bank research workspace.",
      "provider": "Licensed data vendors selected by the bank.",
      "output": "Research workspace saves a sourced brief or desk alert. Any order goes through dealing controls.",
      "approval": "Treasury desk or research owner.",
      "exception": "Stale quotes, mismatched instruments or data licence restrictions",
      "dependencies": [
        "c09",
        "c18",
        "c19",
        "c24"
      ]
    },
    {
      "id": "a27",
      "name": "Financial close, reporting and tax controls",
      "branch": "treasury",
      "summary": "Reconciles bank ledgers and ties reported balances to their source entries.",
      "uses": [
        "Flags missing postings, drafts journal corrections and prepares tax reconciliation workpapers."
      ],
      "example": "At month-end, it flags merchant refunds recorded in payments but missing from the general ledger.",
      "workflow": "Financial close and tax reconciliation",
      "trigger": "Scheduled close, trial-balance revision, tax filing cut-off or material reconciliation break",
      "systems": "General ledger, subledgers, finance close, tax and reporting systems, document store and data warehouse",
      "sources": "The general ledger and subledgers supply postings and control totals. Procurement supplies invoice support. Tax and reporting systems supply rules and filings.",
      "connection": "Use dated ledger and tax extracts. Write workpapers to financial close. Stage corrections for an authorised journal workflow and reconcile postings.",
      "provider": "Pine Labs Online settlement exports as supporting evidence for covered merchant processing.",
      "output": "Finance close records reviewed workpapers. The ledger confirms approved journals.",
      "approval": "Financial controller or tax signatory.",
      "exception": "Stop on missing segments, late or duplicated postings, stale reserves or an unbalanced trial balance",
      "dependencies": [
        "c09",
        "c11",
        "c13",
        "c23",
        "c30",
        "c33"
      ]
    },
    {
      "id": "a28",
      "name": "Fraud detection and investigation",
      "branch": "governance",
      "summary": "Builds a case timeline by linking fraud alerts to accounts, payments and device activity.",
      "uses": [
        "Prioritises alerts and prepares evidence for investigators to decide whether to intervene."
      ],
      "example": "It sends a new-device transfer and related disputed payments to a fraud investigator for review.",
      "workflow": "Fraud alert investigation and intervention review",
      "trigger": "Fraud-engine alert or referral for an anomalous payment, cheque, mule account or credit fraud",
      "systems": "Fraud engine and case system, customer master, core banking, card and loan systems, payment switch",
      "sources": "Fraud monitoring supplies alerts. The payment switch, card processor and lending system supply events. Customer and case records supply identity and history.",
      "connection": "Consume restricted alert events and read relevant transaction or facility history. Send interventions to the bank’s separate approved control interface.",
      "provider": "Credit+ and Pine Labs acquiring records can supply covered transaction evidence. Bank fraud controls decide action.",
      "output": "Fraud case system stores disposition. Bank control system executes any approval and returns a receipt.",
      "approval": "Fraud investigator and authorised intervention owner.",
      "exception": "Escalate missing evidence, stale alert status or disputed identity. Reconcile pending actions before retrying",
      "dependencies": [
        "c02",
        "c03",
        "c04",
        "c06",
        "c12",
        "c22"
      ]
    },
    {
      "id": "a29",
      "name": "Merchant risk and monitoring",
      "branch": "governance",
      "summary": "Checks who owns a merchant and monitors payment patterns across its outlets.",
      "uses": [
        "Reviews changes in settlement details, refunds or disputes and prepares a risk reassessment."
      ],
      "example": "Refunds rise sharply across a merchant’s outlets. The agent gathers the payment history for the acquiring bank’s risk team.",
      "workflow": "Merchant verification and acquiring risk review",
      "trigger": "Merchant application, periodic review, changes in business or bank details, or material acquiring-performance change",
      "systems": "Merchant onboarding, business verification, acquiring gateway, payment switch and fraud tools",
      "sources": "Merchant onboarding supplies identity and outlet links. The processor supplies activity, chargebacks and refunds. Approved public sources supply business evidence.",
      "connection": "Access only contracted merchants and approved verification sources. Send findings to acquiring risk. Route any restriction through its approved action interface.",
      "provider": "Pine Labs Online (Plural), Credit+ acquiring, Plutus Smart, and Setu business identity verification where in scope.",
      "output": "Merchant risk system records exceptions, remediation or an approved restriction.",
      "approval": "Acquiring risk manager.",
      "exception": "Refer unresolved merchant-to-entity links, incomplete partner feeds or ambiguous website identity",
      "dependencies": [
        "c02",
        "c07",
        "c12",
        "c13",
        "c22"
      ]
    },
    {
      "id": "a30",
      "name": "AML monitoring and casework",
      "branch": "governance",
      "summary": "Combines related alerts and traces account activity to supporting evidence.",
      "uses": [
        "Drafts investigation notes and suspicious activity reports for designated financial crime reviewers to review."
      ],
      "example": "It links repeated cash deposits to subsequent outbound transfers and prepares a case for review.",
      "workflow": "AML investigation and report preparation",
      "trigger": "Anti-money-laundering alert, trade or employee referral, customer risk change or authorised retrospective review",
      "systems": "Financial crime case platform, customer master, core banking, payments, trade and filing channel",
      "sources": "The monitoring system supplies alerts. Customer, payment and trade platforms supply evidence. The reporting channel supplies approved templates and receipts.",
      "connection": "Use restricted case interfaces and purpose-limited transaction reads. File through the authorised institution channel after approval from the designated financial crime reviewer.",
      "provider": "Bank monitoring and local financial-crime reporting interfaces.",
      "output": "Financial crime system records disposition. Authorised reporting channel records any filing receipt.",
      "approval": "Designated financial-crime investigator and designated reporting lead.",
      "exception": "Escalate incomplete transaction coverage, late reversals, unexplained currency conversions or ambiguous entity matches",
      "dependencies": [
        "c02",
        "c03",
        "c12",
        "c17",
        "c22",
        "c23"
      ]
    },
    {
      "id": "a31",
      "name": "Sanctions and name screening",
      "branch": "governance",
      "summary": "Checks customers and payment parties against current sanctions lists and verifies possible matches.",
      "uses": [
        "Routes ambiguous names and incomplete payment details to screening analysts for a decision."
      ],
      "example": "A cross-border payment triggers a similar-name match, and a screening analyst reviews the date of birth.",
      "workflow": "Sanctions and party screening",
      "trigger": "New or changed party, payment awaiting review or approved sanctions-list update",
      "systems": "Watchlists and screening, customer master, bank payment and trade systems, official list feeds",
      "sources": "Official lists and the bank screening service supply list versions and matches. Payment and customer systems supply party and transaction references.",
      "connection": "Read approved lists and send allowed subject fields to screening. Link the result to the payment or case. Hold or release only through the bank authority.",
      "provider": "Bank-contracted screening and official list providers.",
      "output": "Screening system records the determination. Authorised bank system handles any hold or release.",
      "approval": "Sanctions reviewer or authorised hold and release approver.",
      "exception": "Escalate ambiguous names, incomplete payment parties or stale lists. Follow bank policy during screening outages",
      "dependencies": [
        "c02",
        "c03",
        "c12",
        "c17",
        "c22",
        "c23"
      ]
    },
    {
      "id": "a32",
      "name": "Regulatory change and policy management",
      "branch": "governance",
      "summary": "Compares regulatory updates against current bank policies and identifies affected products and controls.",
      "uses": [
        "Recommends obligation owners, deadlines and policy revisions with links to source clauses."
      ],
      "example": "After a new complaint-handling rule is published, the agent flags the response policy and recommends an owner for the revision.",
      "workflow": "Regulatory change and policy implementation",
      "trigger": "Regulator publication or correction, consultation scan, new licence, policy review or staff question",
      "systems": "Official publications, policy and governance registers, document repository and controls system",
      "sources": "Regulator publications supply original rules and corrections. The policy register supplies versioned policies. The control system supplies owners and evidence.",
      "connection": "Ingest traceable regulator publications. Use read access to the policy archive. Write draft obligations and tasks to the bank register for review.",
      "provider": "Official publication feeds and the bank’s policy repository.",
      "output": "Policy register records the approved interpretation, tasks and evidence of completion.",
      "approval": "Compliance reviewer and policy owner.",
      "exception": "Escalate conflicting sources, unsettled effective dates, unidentified products or broken citations",
      "dependencies": [
        "c09",
        "c23",
        "c24",
        "c25"
      ]
    },
    {
      "id": "a33",
      "name": "Operational risk and control assurance",
      "branch": "governance",
      "summary": "Tests whether bank controls operated as required using samples, logs and incident records.",
      "uses": [
        "Links control failures to owners and tracks remediation, retesting and exception expiry."
      ],
      "example": "A review of access changes reveals missing approvals, which the control owner investigates.",
      "workflow": "Operational control testing and incident follow-up",
      "trigger": "Scheduled control test, process or access change, incident, near miss or exception approaching expiry",
      "systems": "Risk and control platform, partner and incident records, policies, technology logs and governed data",
      "sources": "Risk systems supply controls, exceptions and events. Partner records and service logs supply evidence. The policy register supplies expected behaviour.",
      "connection": "Read approved samples and incident records. Use written control criteria and record test results in the control platform for owner approval.",
      "provider": "Bank risk and evidence systems and contracted partner service reports.",
      "output": "Control register records approved findings, remediation and retest evidence.",
      "approval": "Operational risk or control owner.",
      "exception": "Flag missing evidence, inadequate samples, duplicate events, incomplete loss records or expired exceptions",
      "dependencies": [
        "c09",
        "c21",
        "c24",
        "c25",
        "c27"
      ]
    },
    {
      "id": "a34",
      "name": "Supervisory returns",
      "branch": "governance",
      "summary": "Assembles required regulatory figures and links each reported value to underlying bank records.",
      "uses": [
        "Checks filing templates and cross-report totals, then prepares a draft for authorised submission."
      ],
      "example": "Before submitting a quarterly return, reporting staff investigate a mismatch in outstanding loan balances.",
      "workflow": "Supervisory return preparation, validation and filing",
      "trigger": "Reporting milestone, period close, regulator notice or approved restatement",
      "systems": "Reporting platform, general ledger, treasury, regulatory schemas, policy rules and data warehouse",
      "sources": "Approved financial, treasury and risk views supply source measures. The regulator supplies filing schema and receipt.",
      "connection": "Use period-specific bank reporting extracts. Validate against the approved schema. Give submission credentials only to the authorised reporting path.",
      "provider": "The applicable regulator’s filing channel and the bank’s reporting platform.",
      "output": "Reporting system retains validation and approved return. Filing channel records acknowledgement.",
      "approval": "Authorised reporting signatory.",
      "exception": "Stop on schema changes, failed reconciliations or missing entities. Await regulator acceptance before marking filed",
      "dependencies": [
        "c11",
        "c18",
        "c23",
        "c24",
        "c33"
      ]
    },
    {
      "id": "a35",
      "name": "Product conduct and disclosure review",
      "branch": "governance",
      "summary": "Checks product claims, prices and disclosures across advertisements, apps and customer documents.",
      "uses": [
        "Flags omissions or inconsistent terms for legal or compliance review before release."
      ],
      "example": "The bank catches a savings advertisement that omits the minimum balance needed for its advertised rate.",
      "workflow": "Product and disclosure compliance review",
      "trigger": "Marketing release, new-market launch, product or pricing change, or complaint about a published claim",
      "systems": "Product catalogue, marketing and content systems, regulatory sources, policy and document stores",
      "sources": "Marketing supplies versioned copy. Product catalogue supplies prices and fees. Official publications and policies supply applicable rules.",
      "connection": "Read draft assets and dated product terms. Route findings through the bank marketing or product approval system before release.",
      "provider": "Bank-owned product and marketing tools, with official rule sources.",
      "output": "Product approval system records approved or blocked content and required changes.",
      "approval": "Product compliance or legal reviewer.",
      "exception": "Escalate ambiguous rules, inconsistent translations, different channel rendering or high-risk audiences",
      "dependencies": [
        "c05",
        "c09",
        "c23",
        "c24",
        "c32"
      ]
    },
    {
      "id": "a36",
      "name": "Communications and market conduct surveillance",
      "branch": "governance",
      "summary": "Links permitted dealer communications with orders and trades to surface conduct concerns.",
      "uses": [
        "Queues relevant evidence for authorised review and separately flags material public posts."
      ],
      "example": "A dealing-desk alert links an unusual order cancellation pattern to relevant archived dealer messages.",
      "workflow": "Dealer communications and market conduct investigation",
      "trigger": "Dealer trade, surveillance alert, approved communications review or priority public post",
      "systems": "Approved communications archive, public sources, trading and securities records, conduct case platform",
      "sources": "Approved recording archives supply communications. Trade and securities systems supply order and deal records. Public sources supply relevant events.",
      "connection": "Grant narrowly scoped read access by monitored channel and entity. Match timestamps within policy. Write referred cases to restricted conduct queues.",
      "provider": "Approved communications archive, market data vendor and bank conduct platform.",
      "output": "Conduct case system records evidence and reviewed disposition. Access follows the type of surveillance.",
      "approval": "Authorised conduct reviewer.",
      "exception": "Flag timestamp discrepancies, permitted-channel capture gaps, ambiguous speakers, quotations or unrelated names",
      "dependencies": [
        "c09",
        "c10",
        "c18",
        "c19",
        "c22",
        "c25"
      ]
    },
    {
      "id": "a37",
      "name": "Board and listed entity governance",
      "branch": "governance",
      "summary": "Assembles board papers and links decisions awaiting approval to declared interests and disclosure obligations.",
      "uses": [
        "Flags potential conflicts, missing approvals and upcoming exchange filings for the company secretary."
      ],
      "example": "A supplier contract awaiting approval is flagged after it matches a director’s declared business interest.",
      "workflow": "Board governance and listed-entity disclosure",
      "trigger": "Board or committee cycle, director or interest-register change, listing deadline or related-party transaction awaiting review",
      "systems": "Board portal, company secretariat, governance and risk registers, finance and filing systems",
      "sources": "The board portal supplies meeting and decision records. Company secretariat supplies director interests. Finance and regulator feeds supply figures and obligations.",
      "connection": "Read restricted committee materials, counterparty records and approved drafts. Route disclosures through the signatory and record the filing receipt.",
      "provider": "Bank board portal and applicable exchange or regulator channel.",
      "output": "Board or governance portal records authorised resolutions, disclosures and acknowledgements.",
      "approval": "Company secretary or designated committee.",
      "exception": "Escalate stale declarations, incomplete ownership links, uncertain identities, recusals or transactions near thresholds",
      "dependencies": [
        "c09",
        "c11",
        "c23",
        "c24",
        "c25"
      ]
    },
    {
      "id": "a38",
      "name": "Model, rule and AI oversight",
      "branch": "governance",
      "summary": "Tracks model, decision rule and agent versions against approved tests and controls.",
      "uses": [
        "Flags performance deterioration, unexplained overrides or expanded permissions for independent review."
      ],
      "example": "A lending model’s accuracy drops for self-employed applicants, prompting a validation review before expansion.",
      "workflow": "Model, rule and agent review before release",
      "trigger": "Model or agent registration, rule change, scheduled review, drift, incident or expanded usage or tool permissions",
      "systems": "Model and agent registry, policy catalogue, evaluation datasets, audit and deployment systems",
      "sources": "Model and agent registries supply version and ownership. Evaluation and deployment systems supply test results and traces. The policy register supplies release criteria.",
      "connection": "Read version-bound test and approval artifacts. Use segregated validation and deployment privileges. Record violations and release outcomes in governance.",
      "provider": "AgenticOrg is a platform candidate where deployed. Confirm bank-grade evaluation and release controls.",
      "output": "Registry records validation and approved change. Deployment system records release or rollback.",
      "approval": "Independent validator and release owner.",
      "exception": "Flag missing outcome labels, coverage gaps or mismatched policy versions. Block writes on stale or revoked grants",
      "dependencies": [
        "c09",
        "c24",
        "c25",
        "c26",
        "c27",
        "c33"
      ]
    },
    {
      "id": "a39",
      "name": "Legal contract review",
      "branch": "governance",
      "summary": "Compares draft or renewed contracts with approved wording and prior signed versions.",
      "uses": [
        "Highlights deviations, extracts important obligations and routes draft edits to bank counsel."
      ],
      "example": "A payment processor renewal shortens its incident notice period, so legal reviews the change.",
      "workflow": "Contract review, deviation routing and approval",
      "trigger": "New draft or redline, renewal, amendment or obligation-verification request",
      "systems": "Contract lifecycle and document systems, legal playbooks, vendor and procurement records",
      "sources": "The contract platform supplies draft and signed versions. Procurement and partner registers supply vendor and service records. Legal supplies fallback positions.",
      "connection": "Read by contract and access group. Save draft redlines in the contract platform. Send only approved versions to signature.",
      "provider": "Setu Aadhaar eSign for eligible contracts. The bank’s legal and document systems govern the record.",
      "output": "Contract system retains reviewed deviations, approved redlines and the executed version.",
      "approval": "Bank legal owner or delegated signatory.",
      "exception": "Escalate poor extraction, superseded or unsigned drafts, missing exhibits, conflicting definitions or translation differences",
      "dependencies": [
        "c09",
        "c21",
        "c24",
        "c30"
      ]
    },
    {
      "id": "a40",
      "name": "Sustainability reporting and climate risk",
      "branch": "governance",
      "summary": "Combines emissions and lending exposure data with sources and calculation assumptions.",
      "uses": [
        "Prepares disclosure workpapers and identifies portfolios exposed to climate scenarios."
      ],
      "example": "Risk reviews flood exposure in a mortgage portfolio using property locations and flood maps.",
      "workflow": "Sustainability evidence and climate exposure assessment",
      "trigger": "Disclosure close, data collection, supervisory request or request for a new climate scenario",
      "systems": "Sustainability data, general ledger, loan exposures, climate data and model registry, reporting tools",
      "sources": "Operating and supplier data supply emissions inputs. Loan records supply exposure and collateral location. Finance and model systems supply factors and scenarios.",
      "connection": "Ingest governed files with entity, period, unit and lineage. Store calculation evidence. Send approved reports through their separate filing channel.",
      "provider": "Bank finance and sustainability platforms and approved external climate data providers.",
      "output": "Reporting workpapers retain the signed figures. Risk system records climate assessment.",
      "approval": "Sustainability reporting owner and risk reviewer.",
      "exception": "Flag missing data, double counts, inconsistent boundaries, uncertain collateral locations or outdated emissions factors",
      "dependencies": [
        "c06",
        "c11",
        "c23",
        "c26",
        "c31",
        "c33"
      ]
    },
    {
      "id": "a41",
      "name": "Cloud and security control assurance",
      "branch": "technology",
      "summary": "Compares bank cloud configurations and access records with approved security requirements.",
      "uses": [
        "Logs evidence-backed gaps and tracks remediation and retesting with the system owner."
      ],
      "example": "An access review flags an expired cloud exception for the security owner to resolve.",
      "workflow": "Cloud and security control evidence review",
      "trigger": "Scheduled control check, approved cloud configuration change, deployment or defensive test result",
      "systems": "Cloud and asset inventory, identity and access logs, security posture, policy and controls systems",
      "sources": "Cloud and asset inventories supply configuration. Access records supply entitlements. The approved control system supplies expected settings and test evidence.",
      "connection": "Use read-only configuration exports or monitoring interfaces. Open a remediation ticket for confirmed gaps. Changes remain with authorised system operators.",
      "provider": "Bank-approved cloud posture and service management providers.",
      "output": "Security or service desk records a reviewed finding, owner and remediation evidence.",
      "approval": "Security or technology compliance owner.",
      "exception": "Flag stale or inaccessible evidence, unclear asset ownership or observations that lack support",
      "dependencies": [
        "c01",
        "c24",
        "c25",
        "c27"
      ]
    },
    {
      "id": "a42",
      "name": "Cyber incident and service resilience",
      "branch": "technology",
      "summary": "Builds an incident timeline and identifies affected services and dependencies.",
      "uses": [
        "Drafts notification materials and tests recovery evidence against bank continuity targets."
      ],
      "example": "After a mobile banking outage, the incident team checks whether restoration met the agreed target.",
      "workflow": "Cyber incident handling and recovery validation",
      "trigger": "Security incident, major outage, declared disruption, recovery drill or overdue resilience action",
      "systems": "Security event and incident systems, service desk, continuity plans, regulator contact and filing tools",
      "sources": "Security monitoring and service management supply the timeline. Continuity plans define recovery steps. Drill records and reporting channels supply outcomes.",
      "connection": "Consume approved incident events and availability records. Update the bank incident case. Give external reporting access to the authorised notifier only.",
      "provider": "Bank security monitoring, resilience and approved regulator notification channels.",
      "output": "Incident platform records decisions and recovery evidence. Approved reporter submits any notification.",
      "approval": "Incident commander and authorised notifier.",
      "exception": "Escalate unconfirmed impacts, timeline conflicts, missing recovery evidence or delayed reporting acknowledgement",
      "dependencies": [
        "c23",
        "c25",
        "c27"
      ]
    },
    {
      "id": "a43",
      "name": "Privacy and consent operations",
      "branch": "technology",
      "summary": "Checks whether data use matches a customer’s consent, purpose and permitted recipients.",
      "uses": [
        "Coordinates verified withdrawals or privacy requests and tracks acknowledgements from connected processors."
      ],
      "example": "A customer withdraws account-sharing consent, and the bank checks that each relevant processor acknowledges it.",
      "workflow": "Consent and privacy rights fulfilment",
      "trigger": "Consent grant, expiry or withdrawal, privacy request, changed data purpose or processor, or usage-review discrepancy",
      "systems": "Consent and privacy system, identity and customer records, account-data providers, data catalogue and archive",
      "sources": "The consent register supplies grants and withdrawals. Customer records verify the party. The data catalogue and processors supply requested records and acknowledgements.",
      "connection": "Use verified requests and scope checks. Send withdrawals through approved processor interfaces, capture acknowledgement and escalate unsynchronised status.",
      "provider": "Setu Account Aggregator Gateway for eligible consent events. Grantex is a candidate for delegated tool grants, subject to owner and deployment confirmation.",
      "output": "Privacy system records verified outcome. Downstream systems acknowledge applicable revocations.",
      "approval": "Privacy office or delegated data owner.",
      "exception": "Escalate uncertain identity or ownership, conflicting authority, unacknowledged instructions or legal holds",
      "dependencies": [
        "c01",
        "c02",
        "c08",
        "c09",
        "c28",
        "c33"
      ]
    },
    {
      "id": "a44",
      "name": "Digital accessibility review",
      "branch": "technology",
      "summary": "Checks whether customers can complete key tasks using assistive technology across digital channels.",
      "uses": [
        "Logs accessibility barriers and sends issues for specialist review and retesting."
      ],
      "example": "Testing finds that a screen reader cannot identify the confirmation button on a transfer page.",
      "workflow": "Digital accessibility review and remediation",
      "trigger": "Customer journey change, app or document release, accessibility complaint or scheduled review",
      "systems": "Bank websites, apps and document systems, approved accessibility checks, service desk and release records",
      "sources": "The release catalogue supplies approved sites, app builds and documents. Accessibility test results supply evidence. The issue tracker supplies fixes.",
      "connection": "Use an approved test environment and read access to current assets. Create tickets in the bank issue tracker. Validate fixes against the original versioned findings.",
      "provider": "Bank-approved accessibility testing and work tracking tools.",
      "output": "Issue tracker records remediation. Verified retest establishes closure.",
      "approval": "Accessibility owner or digital product approver.",
      "exception": "Route gaps in automated coverage for manual testing. Flag missing alternatives, locale gaps or stale findings",
      "dependencies": [
        "c09",
        "c24",
        "c27",
        "c32"
      ]
    },
    {
      "id": "a45",
      "name": "Vendor, procurement and outsourcing review",
      "branch": "corporate",
      "summary": "Collects supplier evidence and compares services with contracts and bank outsourcing controls.",
      "uses": [
        "Flags assurance gaps, tracks review deadlines and prepares vendor assessments for approval."
      ],
      "example": "Before renewing a critical processor, procurement finds that the supplier’s recovery test evidence has expired.",
      "workflow": "Vendor diligence, outsourcing controls and remediation",
      "trigger": "New vendor, procurement or diligence request, contract renewal, critical-service change or breached service threshold",
      "systems": "Procurement and vendor risk, contract and document repositories, partner and control registers",
      "sources": "Procurement supplies supplier records and agreements. Vendor and service systems supply performance and assurance evidence. Policy supplies control obligations.",
      "connection": "Read contract versions and approved partner exports per supplier. Record findings and action owners in the third-party risk system.",
      "provider": "Bank procurement and vendor-risk platforms, with provider feeds where contractually permitted.",
      "output": "Vendor register records approved diligence, oversight status and remediation.",
      "approval": "Procurement or third-party risk owner.",
      "exception": "Escalate expired evidence, unclear subcontractors, missing exit plans, identity conflicts or concentration",
      "dependencies": [
        "c09",
        "c21",
        "c24",
        "c25",
        "c30"
      ]
    },
    {
      "id": "a46",
      "name": "Records retention and disposal",
      "branch": "corporate",
      "summary": "Identifies records eligible for disposal under bank retention rules and legal holds.",
      "uses": [
        "Prepares approval batches and reconciles disposal receipts from the designated archive."
      ],
      "example": "A scheduled archive clean-up excludes customer files that remain under a litigation hold.",
      "workflow": "Retention review, legal holds and approved disposal",
      "trigger": "Scheduled retention review, legal hold or release, archive migration or contract end",
      "systems": "Records archive, legal holds, privacy system, policy register and data catalogue",
      "sources": "The archive supplies classified records and dates. Legal supplies holds. Policy and the data catalogue supply retention schedules and system ownership.",
      "connection": "Read inventories through approved exports. Verify holds at decision and execution. Submit disposal through the native archive workflow and track evidence.",
      "provider": "Bank archives and approved records management tools.",
      "output": "Records system stores approval, disposal evidence or retained exception.",
      "approval": "Records owner and legal approver as applicable.",
      "exception": "Skip disposal where holds changed, the inventory is unreadable, systems are unsupported or obligations are unclear",
      "dependencies": [
        "c09",
        "c24",
        "c28",
        "c33"
      ]
    },
    {
      "id": "a47",
      "name": "Expense classification",
      "branch": "corporate",
      "summary": "Matches expense items to receipts, vendors and bank accounting codes.",
      "uses": [
        "Recommends expense coding and flags duplicate receipts or missing support for review."
      ],
      "example": "Accounts payable reviews a travel claim after the agent finds the same hotel receipt already submitted.",
      "workflow": "Expense coding, exception review and ledger posting",
      "trigger": "New invoice, uploaded receipt, travel claim, corporate card charge or expense correction",
      "systems": "Invoice capture, procurement and accounts payable, general ledger and governed finance data",
      "sources": "Invoice and receipt capture supplies charges. Procurement supplies order and delivery evidence. Finance systems supply accounts and cost centres.",
      "connection": "Read invoice and order interfaces. Stage draft coding or a duplicate review in accounts payable. Reconcile the journal after approved posting.",
      "provider": "Pine Labs Prepaid programme data can support eligible expense matching where contracted.",
      "output": "Accounts payable stores reviewed coding. Finance ledger confirms any posting.",
      "approval": "Accounts payable or finance approver.",
      "exception": "Refer unclear extraction, receipt mismatches, duplicates, split charges, stale cost codes or unsupported tax treatment",
      "dependencies": [
        "c09",
        "c11",
        "c30",
        "c33"
      ]
    },
    {
      "id": "a48",
      "name": "Staff training and certification",
      "branch": "corporate",
      "summary": "Maps staff roles to required courses and checks completion and expiry evidence.",
      "uses": [
        "Creates training assignments, sends reminders and refers exceptions to compliance or managers."
      ],
      "example": "A staff member moving into mortgage sales is assigned the required conduct training.",
      "workflow": "Staff certification assignment and verification",
      "trigger": "Staff or contractor onboarding, transfer, role change, new requirement, certification expiry or scheduled review",
      "systems": "Human resources, learning platform, policy register, evidence store and notifications",
      "sources": "Human resources supplies role and tenure. The learning platform supplies completions and dates. Policy supplies the required qualifications.",
      "connection": "Use role-scoped personnel feeds. Create due tasks in learning and use approved notification. Require evidence or an authorised exception before completion.",
      "provider": "Bank human resources and learning tools.",
      "output": "Learning platform records verified completion or exception and follow-up task.",
      "approval": "Learning, compliance or role owner.",
      "exception": "Clarify role timing, cross-entity employment, duplicates, leave or unverified external credentials",
      "dependencies": [
        "c09",
        "c10",
        "c24",
        "c29"
      ]
    },
    {
      "id": "a49",
      "name": "Internal audit and evidence",
      "branch": "governance",
      "summary": "Collects read-only evidence and traces sampled bank actions to approvals and final records.",
      "uses": [
        "Drafts evidence-linked findings and tracks remediation and independent retests."
      ],
      "example": "Internal audit traces sampled manual payments to approvals and flags a missing approval record.",
      "workflow": "Independent audit evidence, testing and findings",
      "trigger": "Approved audit engagement, ongoing assurance test, evidence request, follow-up date or audit-trail concern",
      "systems": "Independent audit platform, evidence store, finance and operational controls, approved data views",
      "sources": "The audit platform supplies scope, records selected for review and period. Bank systems supply frozen evidence. Access and control logs supply audit trail records.",
      "connection": "Use independently scoped read-only data views and verified snapshots. Write working papers and findings only in the audit system.",
      "provider": "Bank audit and control repositories, under independent audit access.",
      "output": "Audit platform keeps signed workpapers, findings and agreed management actions.",
      "approval": "Independent audit reviewer.",
      "exception": "Flag log gaps, integrity mismatches, privileged records, missing evidence or conflicts of interest",
      "dependencies": [
        "c09",
        "c11",
        "c25",
        "c33"
      ]
    }
  ],
  "connectors": [
    {
      "id": "c01",
      "name": "Bank identity and entitlements",
      "summary": "Bank identity provider, bank relationship service and consent store. Require revocation and negative entitlement tests.",
      "read": "Staff or service identity, delegated party relationship, resource scope, role, legal entity and grant state",
      "write": "Grant and revocation requests routed to bank authority, with effective status verified",
      "owner": "Identity & Access",
      "provider": "Bank-controlled identity provider and consent store",
      "health": "Healthy",
      "ago": "2 min ago",
      "latency": 78
    },
    {
      "id": "c02",
      "name": "Customer master, customer relationship management system and case management",
      "summary": "customer relationship management system or case application programming interface, event or controlled import. Accept signed evidence links and return canonical case identifiers.",
      "read": "Party, profile, contact preferences, application or interaction reference, case and queue history",
      "write": "Create/append case, assign work, update reviewed resolution",
      "owner": "Customer Operations",
      "provider": "Bank customer master and case management",
      "health": "Healthy",
      "ago": "1 min ago",
      "latency": 115
    },
    {
      "id": "c03",
      "name": "Core banking and deposit servicing",
      "summary": "Per-core adapters and dated statement feeds. Record transaction date, value date and version.",
      "read": "Authoritative account lifecycle, holder relationship, transactions, balances, restrictions and statements",
      "write": "Bank-approved account or profile action with posting or state confirmation",
      "owner": "Core Banking Operations",
      "provider": "Bank-owned core banking interface",
      "health": "Degraded",
      "ago": "2 min ago",
      "latency": 840
    },
    {
      "id": "c04",
      "name": "Card management and issuer processing",
      "summary": "Processor or bank service. Scope issuer, programme and institution. Keep card secret data outside the agent.",
      "read": "Masked card token, product and permissions, authorisation/clearing events and posted controls",
      "write": "Authorised freeze, activate, replace or card dispute action and receipt",
      "owner": "Card Operations",
      "provider": "Credit+ where contracted or bank issuer processor",
      "health": "Healthy",
      "ago": "5 min ago",
      "latency": 182
    },
    {
      "id": "c05",
      "name": "Loan origination and product decisioning",
      "summary": "Origination application programming interface, approved rules engine and credit work queue. Credit authority has a separate accept path.",
      "read": "Application, product policy, pricing/disclosures, collateral evidence, conditions and decision versions",
      "write": "Save draft memo, route decision for approval, attach verified acceptance or update workflow",
      "owner": "Lending Operations",
      "provider": "Bank loan origination platform",
      "health": "Healthy",
      "ago": "3 min ago",
      "latency": 222
    },
    {
      "id": "c06",
      "name": "Loan servicing and collections",
      "summary": "Loan system, mandate service and collection partner interface. Recheck payments and holds before contact.",
      "read": "Loan schedule, balances, status, cash application, commitments, restrictions and restructure",
      "write": "Update case and commitment, authorised mandate or servicing request and receipt",
      "owner": "Loan Servicing",
      "provider": "Bank servicing and collections platform",
      "health": "Healthy",
      "ago": "7 min ago",
      "latency": 206
    },
    {
      "id": "c07",
      "name": "Identity checks and official registries",
      "summary": "Approved provider or registry. Country profiles, confidence, authority, receipt and replay fixture.",
      "read": "Verified attributes, document check, liveness, company record, beneficial owner or tax registration references",
      "write": "Receive evidence or verification decision, submit registry packets only where eligible",
      "owner": "Onboarding Operations",
      "provider": "Setu DigiLocker and Name Match where authorised",
      "health": "Healthy",
      "ago": "2 min ago",
      "latency": 302
    },
    {
      "id": "c08",
      "name": "Consent-based financial data and credit bureaus",
      "summary": "Distinct providers for Account Aggregator/open banking and credit bureaus. A consented account-data feed gives no bureau access by itself.",
      "read": "Permission, statement or tradeline versions, source timestamps, data flags and external query receipt",
      "write": "Obtain/revoke purpose-specific consent and receive data or bureau correction acknowledgement",
      "owner": "Credit Data Services",
      "provider": "Setu Account Aggregator Gateway and bank-approved bureaus",
      "health": "Pending",
      "ago": "Awaiting access approval",
      "latency": 0
    },
    {
      "id": "c09",
      "name": "Document, signature and records infrastructure",
      "summary": "Enterprise content store, extract/redact and electronic signature interfaces. Authoritative archive and retention policies remain applicable.",
      "read": "Document version, provenance, signature, account scope, validation and hold status",
      "write": "Create a dated packet, request review/signature or archive an accepted version",
      "owner": "Records & Evidence",
      "provider": "Bank document platform and approved electronic signature service",
      "health": "Healthy",
      "ago": "8 min ago",
      "latency": 162
    },
    {
      "id": "c10",
      "name": "Contact centre and notifications",
      "summary": "Contact-centre application programming interfaces, text messaging, email, chat/voice and portal. Keep service and campaign policy distinct.",
      "read": "Channel receipt, callable identity signal, allowed media and language, delivery and contact history",
      "write": "Deliver approved messaging, create assisted handoff, record opt-out and delivery",
      "owner": "Customer Service",
      "provider": "Bank contact centre and messaging services",
      "health": "Healthy",
      "ago": "2 min ago",
      "latency": 96
    },
    {
      "id": "c11",
      "name": "Finance ledger, planning and tax",
      "summary": "General ledger and finance close. Snapshot, entity/account, period and sign convention are mandatory.",
      "read": "Control totals, subledger and general ledger, effective chart of accounts, fiscal data, signed budget or tax record",
      "write": "Append workpaper, draft journal entry, execute through approved posting flow and match receipt",
      "owner": "Financial Control",
      "provider": "Bank general ledger and finance close",
      "health": "Healthy",
      "ago": "4 min ago",
      "latency": 164
    },
    {
      "id": "c12",
      "name": "Payment switch and clearing rails",
      "summary": "application programming interfaces, message queues, host files or bank portal. Bank-specific scheme pack translates identifiers, status and finality.",
      "read": "Payment instruction, lifecycle, rail reference, status, rejection, acknowledgement, settlement day and message",
      "write": "Bank-authorised rail action through supported role with distinct submission/settlement receipts",
      "owner": "Payments Operations",
      "provider": "Bank payment switch and clearing interfaces",
      "health": "Healthy",
      "ago": "1 min ago",
      "latency": 137
    },
    {
      "id": "c13",
      "name": "Processor, acquiring and merchant commerce",
      "summary": "Gateway/acquirer/point of sale or order platform. No assumption of issuer or network authority.",
      "read": "Merchant and terminal token, order, capture, refund, payout, fees and settlement details",
      "write": "Approved request scoped to contracted merchant, with processor and bank receipts where applicable",
      "owner": "Merchant Acquiring",
      "provider": "Pine Labs Online and Plutus Smart where contracted",
      "health": "Healthy",
      "ago": "5 min ago",
      "latency": 96
    },
    {
      "id": "c14",
      "name": "Payment dispute systems",
      "summary": "Bank dispute platform and entitled network/processor interface or controlled manual process.",
      "read": "Original payment, scheme case, evidence requests, reason code, deadline, issuer/acquirer roles and decisions",
      "write": "Draft, stage and submit evidence or disposition and record acknowledgement",
      "owner": "Dispute Operations",
      "provider": "Bank scheme entitlement and dispute portal",
      "health": "Pending",
      "ago": "Access check scheduled",
      "latency": 0
    },
    {
      "id": "c15",
      "name": "Payouts, beneficiaries and cash management",
      "summary": "Batch/application programming interface, receipt store, agreed cut-off and no duplicate financial effects after retry.",
      "read": "Verified beneficiary, available funding, limit, file control totals, batch/line status and rail acknowledgement",
      "write": "Send independently approved batch or line, check status by original instruction and reconcile",
      "owner": "Cash Management",
      "provider": "Bank payout service or Pine Labs Online Payouts where entitled",
      "health": "Healthy",
      "ago": "6 min ago",
      "latency": 190
    },
    {
      "id": "c16",
      "name": "Branch cash and ATM service",
      "summary": "Bank cash, ATM network, managed provider and service management. Offline reconciliation can be essential.",
      "read": "Till/vault or ATM totals, cassette counters, transfers, telemetry, physical confirmation and work queue",
      "write": "Raise cash or technician work order, confirm cash movement under authorised workflow",
      "owner": "Branch Operations",
      "provider": "Bank cash and machine journals",
      "health": "Pending",
      "ago": "Awaiting a journal record",
      "latency": 0
    },
    {
      "id": "c17",
      "name": "Trade finance and FX operations",
      "summary": "Documentary platform, correspondent messages, verified rule sources and local licensing arrangements.",
      "read": "Trade instrument, presentation, trade and shipping records, FX deal/remittance, market and compliance references",
      "write": "Produce review or discrepancy notice and submit an authorised instruction through bank trade service",
      "owner": "Trade Operations",
      "provider": "Bank trade platform and correspondent interfaces",
      "health": "Pending",
      "ago": "Awaiting access approval",
      "latency": 0
    },
    {
      "id": "c18",
      "name": "Treasury, market data and balance sheet risk",
      "summary": "Bank treasury system, licensed feeds and risk engine. Separate publication, risk and dealing rights.",
      "read": "Positions, maturities, curves/quotes, scenario assumptions, cash and effective market-data timestamp",
      "write": "Create approved analysis or alerts and write back signed scenarios or packs",
      "owner": "Treasury Operations",
      "provider": "Bank treasury and licensed market feeds",
      "health": "Healthy",
      "ago": "8 min ago",
      "latency": 223
    },
    {
      "id": "c19",
      "name": "Investments, clearing, custody and securities compliance",
      "summary": "Capital-market data/clearing, fund, depository and custody interfaces. Market permissions and licences vary.",
      "read": "Holdings, portfolio risk/tax basis, trade/settlement records, securities identifiers and eligible entity obligations",
      "write": "Draft instructions or reports and track authorised adviser, custodian or compliance decision",
      "owner": "Investment Operations",
      "provider": "Bank custody and approved clearing feeds",
      "health": "Pending",
      "ago": "Awaiting bank approval",
      "latency": 0
    },
    {
      "id": "c20",
      "name": "Insurance partner",
      "summary": "Distinguish bank distribution access and insurer adjudication.",
      "read": "Product, policy, servicing request, acknowledgment and claim status with customer/partner scope",
      "write": "Approved referral, request, servicing or claim handoff. Insurer returns authoritative disposition",
      "owner": "Insurance Distribution",
      "provider": "Approved insurer partner interface",
      "health": "Pending",
      "ago": "Awaiting policy mapping",
      "latency": 0
    },
    {
      "id": "c21",
      "name": "Partner oversight",
      "summary": "Bank vendor or partner portal plus contract-specific data feeds.",
      "read": "Partner roster, service and consent/contract metadata, incident logs, evidence of fund flows and service level agreement",
      "write": "Managed remediation, versioned access or relationship review and attestation",
      "owner": "Partner Risk",
      "provider": "Bank oversight platform and approved partner evidence",
      "health": "Pending",
      "ago": "Awaiting ownership confirmation",
      "latency": 0
    },
    {
      "id": "c22",
      "name": "Fraud, AML and sanctions",
      "summary": "Separate queue and disclosure policies by programme. Retain interventions, reports and cases as distinct objects.",
      "read": "Authorised alert, source records, party links, typed watchlist version, signals and rule output",
      "write": "Attach evidence, route decision for approval, submit only through authorised investigation/workflow interface",
      "owner": "Financial Crime Operations",
      "provider": "Bank-contracted screening and monitoring providers",
      "health": "Healthy",
      "ago": "4 min ago",
      "latency": 191
    },
    {
      "id": "c23",
      "name": "Regulatory rules and submissions",
      "summary": "Public feeds or controlled document sources for discovery. Credentialed filing and act of submission are separate.",
      "read": "Official publication, obligations and versions, approved schema, filed returns and acknowledgements",
      "write": "Prepare draft or submit signed approved filing through institution’s authorised channel",
      "owner": "Regulatory Reporting",
      "provider": "Official publication feed and bank reporting channel",
      "health": "Healthy",
      "ago": "6 min ago",
      "latency": 245
    },
    {
      "id": "c24",
      "name": "Policy, governance and legal",
      "summary": "Legal, committee and governance, risk and compliance tools. Track restricted document access and distinct roles.",
      "read": "Versioned policy, contracts, authority matrices, product approval, minutes and obligations",
      "write": "Create redline, queue approval or attest effective document through the owner’s system",
      "owner": "Governance & Legal",
      "provider": "Bank policies, contracts and governance registers",
      "health": "Healthy",
      "ago": "13 min ago",
      "latency": 149
    },
    {
      "id": "c25",
      "name": "Risk, controls, incidents and audit",
      "summary": "Preserve independent audit workpapers and access. Integrate the verified outcome and owner, not a shared decision right.",
      "read": "Control libraries, testing, issues, operational incidents, evidence and remediation",
      "write": "Record draft findings, review status and actions in the authoritative control or audit register",
      "owner": "Risk & Assurance",
      "provider": "Bank control platform and independent audit repository",
      "health": "Healthy",
      "ago": "9 min ago",
      "latency": 178
    },
    {
      "id": "c26",
      "name": "Model and AI governance",
      "summary": "Reuse evaluation and observability interfaces. Promotion and rollback use separate approvals.",
      "read": "Model and agent inventories, versions, rules, drift, evaluation and incidents",
      "write": "Draft approval or change request and store reviewed result",
      "owner": "Model Risk",
      "provider": "Bank model and agent registry",
      "health": "Healthy",
      "ago": "4 min ago",
      "latency": 103
    },
    {
      "id": "c27",
      "name": "Technology, security and resilience",
      "summary": "technology service management, security event monitoring, cloud posture and approved test findings. Incident actions stay in the authorised operator platform.",
      "read": "Asset catalogue, entitlements/configuration snapshots, telemetry, incidents, continuity drills and service tickets",
      "write": "Create defensive control and response work items or approved incident record",
      "owner": "Information Security",
      "provider": "Bank security monitoring and service management",
      "health": "Degraded",
      "ago": "9 min ago",
      "latency": 1060
    },
    {
      "id": "c28",
      "name": "Privacy and consent operations",
      "summary": "Separate statutory basis from delegated consent. Link retention, legal hold and rights requests across systems.",
      "read": "Purpose catalogue, active consents, withdrawals, residency, access history and data discovery evidence",
      "write": "Record verified request, revoke applicable grants and collect service acknowledgements",
      "owner": "Privacy Office",
      "provider": "Bank consent register and approved processor callbacks",
      "health": "Healthy",
      "ago": "3 min ago",
      "latency": 142
    },
    {
      "id": "c29",
      "name": "Human resources and learning",
      "summary": "human resources and learning platforms. Minimize access to unrelated employment records.",
      "read": "Workforce/role assignment, course or qualification requirements and evidence history",
      "write": "Send permitted reminders, raise exception and record accepted completion",
      "owner": "Learning & Compliance",
      "provider": "Bank personnel and learning platforms",
      "health": "Pending",
      "ago": "Awaiting role mapping",
      "latency": 0
    },
    {
      "id": "c30",
      "name": "Procurement, vendor and accounts payable",
      "summary": "Track independent verifier, duplicate invoice checks and payout/ledger reconciliation.",
      "read": "Vendor, contract, purchase order, receipt, invoice, cost centre and due diligence",
      "write": "Draft evidence, approval task or invoice coding, route to controlled payable system",
      "owner": "Procurement",
      "provider": "Bank source-to-pay and vendor risk platforms",
      "health": "Pending",
      "ago": "Awaiting evidence",
      "latency": 0
    },
    {
      "id": "c31",
      "name": "Sustainability and climate",
      "summary": "Document source coverage, units, calculation lineage, allowances for estimate and attestation.",
      "read": "Metering, finance and emissions data, counterparty disclosures, location and exposure estimates and methodology",
      "write": "Draft disclosure or climate review and retain verified dataset version",
      "owner": "Sustainability Office",
      "provider": "Bank finance feeds and licensed climate data",
      "health": "Pending",
      "ago": "Awaiting data agreement",
      "latency": 0
    },
    {
      "id": "c32",
      "name": "Digital content and accessibility",
      "summary": "Owned or expressly authorised surfaces. Mix automated accessibility reports with specialist verification.",
      "read": "Approved app/web/document inventory, baseline accessibility reports and release metadata",
      "write": "Create remediation ticket and record verified fix",
      "owner": "Digital Accessibility",
      "provider": "Bank accessibility testing and issue tracking",
      "health": "Pending",
      "ago": "Awaiting release inventory",
      "latency": 0
    },
    {
      "id": "c33",
      "name": "Data exchange and governed analytics",
      "summary": "Warehouse, transfer service or change feed. Bounded views and allowlisted queries instead of general model access.",
      "read": "Bank-approved datasets, file decomposition, schema, keys, audit lineage and quality metrics",
      "write": "Publish a derived evidence view or record quality issue, with owner and version",
      "owner": "Data Platform",
      "provider": "Bank governed data views and secure file exchange",
      "health": "Healthy",
      "ago": "3 min ago",
      "latency": 154
    }
  ],
  "branches": [
    {
      "id": "customer",
      "name": "Customer access, identity and support",
      "short": "Customer access",
      "description": "Customer onboarding, identity verification and support",
      "outcome": "Accounts activated",
      "measure": "applicants",
      "metricA": "Verification completion",
      "metricB": "Median review time",
      "chartTitle": "Application verification funnel",
      "chartLabels": [
        "Applications received",
        "Identity verified",
        "Reviews complete",
        "Accounts activated"
      ],
      "categories": [
        "Identity evidence",
        "Onboarding",
        "Service routing",
        "Customer enquiries"
      ],
      "trend": [
        25,
        37,
        32,
        46,
        39,
        54,
        49,
        55
      ]
    },
    {
      "id": "accounts",
      "name": "Accounts, deposits, cash and safekeeping",
      "short": "Accounts & deposits",
      "description": "Account changes, deposit servicing and branch cash controls",
      "outcome": "Requests fulfilled",
      "measure": "requests",
      "metricA": "Servicing turnaround",
      "metricB": "Cash exceptions",
      "chartTitle": "Servicing workload by request",
      "chartLabels": [
        "Card controls",
        "Profile updates",
        "Statements",
        "Cash review"
      ],
      "categories": [
        "Card actions",
        "Statement requests",
        "Cash discrepancies",
        "Machine replenishment"
      ],
      "trend": [
        12,
        16,
        15,
        19,
        15,
        23,
        21,
        24
      ]
    },
    {
      "id": "lending",
      "name": "Lending, servicing and recovery",
      "short": "Lending & recovery",
      "description": "Loan readiness, underwriting support and recovery reviews",
      "outcome": "Files verified",
      "measure": "applications",
      "metricA": "Evidence complete",
      "metricB": "Cases in arrears",
      "chartTitle": "Loan readiness funnel",
      "chartLabels": [
        "Intake received",
        "Evidence complete",
        "Reviewer approved",
        "Ready for disbursement"
      ],
      "categories": [
        "Identity evidence",
        "Income verification",
        "Credit review",
        "Collections"
      ],
      "trend": [
        17,
        20,
        16,
        31,
        26,
        37,
        34,
        41
      ]
    },
    {
      "id": "development",
      "name": "Development finance, cooperative services and public programmes",
      "short": "Development finance",
      "description": "Research coverage and opportunities for future agent design",
      "outcome": "Research opportunities",
      "measure": "work functions",
      "metricA": "Opportunities identified",
      "metricB": "Agents mapped",
      "chartTitle": "Opportunity review",
      "chartLabels": [
        "Explore eligibility",
        "Identify records",
        "Assign owners"
      ],
      "categories": [
        "Public programme eligibility",
        "Cooperative servicing",
        "Programme reporting"
      ],
      "trend": []
    },
    {
      "id": "markets",
      "name": "Trade, wealth and capital-market services",
      "short": "Trade & wealth",
      "description": "Trade approvals, custody, portfolio reviews and insurance servicing",
      "outcome": "Reviews closed",
      "measure": "reviews",
      "metricA": "Trade exceptions",
      "metricB": "Pending suitability reviews",
      "chartTitle": "Trade discrepancies by age",
      "chartLabels": [
        "Same day",
        "One business day",
        "Two business days",
        "Three or more days"
      ],
      "categories": [
        "Trade evidence",
        "Custody settlement",
        "Portfolio suitability",
        "Insurance referrals"
      ],
      "trend": [
        15,
        18,
        16,
        21,
        20,
        27,
        25,
        29
      ]
    },
    {
      "id": "partners",
      "name": "Partner channels and shared financial infrastructure",
      "short": "Payments & partners",
      "description": "Reconciliation, disputes, merchant settlement and partner operations",
      "outcome": "Settlements matched",
      "measure": "transactions",
      "metricA": "Matched settlements",
      "metricB": "Open payment discrepancies",
      "chartTitle": "Settlement reconciliation by payment network",
      "chartLabels": [
        "UPI",
        "Card network",
        "Bank transfers",
        "Merchant gateway"
      ],
      "categories": [
        "Reference mismatch",
        "Unconfirmed posting",
        "Late settlement",
        "Partial refund"
      ],
      "trend": [
        39,
        54,
        46,
        66,
        57,
        76,
        69,
        84
      ]
    },
    {
      "id": "treasury",
      "name": "Treasury, capital and finance",
      "short": "Treasury & finance",
      "description": "Liquidity monitoring, capital planning and financial close",
      "outcome": "Controls verified",
      "measure": "controls",
      "metricA": "Close milestones met",
      "metricB": "Unresolved ledger differences",
      "chartTitle": "Forecast liquidity and confirmed position",
      "chartLabels": [
        "Opening",
        "Midday",
        "Afternoon",
        "Close"
      ],
      "categories": [
        "Liquidity coverage",
        "Close differences",
        "Concentration review",
        "Market monitoring"
      ],
      "trend": [
        21,
        22,
        27,
        24,
        35,
        32,
        39,
        44
      ]
    },
    {
      "id": "governance",
      "name": "Strategy, governance, risk and oversight",
      "short": "Risk & governance",
      "description": "Risk investigations, regulatory obligations, controls and assurance",
      "outcome": "Reviews cleared",
      "measure": "reviews",
      "metricA": "Control findings closed",
      "metricB": "Obligations due",
      "chartTitle": "Risk review pipeline",
      "chartLabels": [
        "Alert received",
        "Triage complete",
        "Reviewer decision",
        "Action verified"
      ],
      "categories": [
        "Financial crime",
        "Policy and controls",
        "Regulatory filings",
        "Independent audit"
      ],
      "trend": [
        31,
        42,
        36,
        51,
        49,
        63,
        58,
        70
      ]
    },
    {
      "id": "technology",
      "name": "Technology, data and security",
      "short": "Technology & data",
      "description": "Technology resilience, security evidence, consent and accessibility",
      "outcome": "Issues remediated",
      "measure": "issues",
      "metricA": "Recovery vs target",
      "metricB": "Open remediation",
      "chartTitle": "Open remediation by severity",
      "chartLabels": [
        "Critical",
        "High",
        "Moderate",
        "Low"
      ],
      "categories": [
        "Infrastructure",
        "Information security",
        "Privacy and consent",
        "Accessibility"
      ],
      "trend": [
        10,
        14,
        12,
        19,
        17,
        23,
        21,
        28
      ]
    },
    {
      "id": "corporate",
      "name": "People, premises and corporate services",
      "short": "Corporate services",
      "description": "Vendor assurance, records, expenses and staff certification",
      "outcome": "Checks completed",
      "measure": "checks",
      "metricA": "Certifications current",
      "metricB": "Vendor evidence gaps",
      "chartTitle": "Corporate assurance workload",
      "chartLabels": [
        "Supplier reviews",
        "Certification checks",
        "Expense exceptions",
        "Records review"
      ],
      "categories": [
        "Supplier due diligence",
        "Records disposal",
        "Expense coding",
        "Staff certification"
      ],
      "trend": [
        10,
        13,
        15,
        13,
        21,
        18,
        26,
        30
      ]
    }
  ]
};

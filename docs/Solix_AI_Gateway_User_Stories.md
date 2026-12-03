# Solix AI Gateway: User Stories

Five stories cover phase 1 of the Agent Gateway strategy (30 Nov 2026): identifying and discovering agents. The Solix AI Gateway is the only source: every agent, call, tool and candidate EDG knows about comes from traffic through it, or from an owner registering an agent in EDG. Each story has three parts: User story, Problem/Context, and Acceptance criteria written as Given/When/Then. Values in quotes are exact UI labels; example names come from the prototype's sample data.

## Read me first

**Who the stories are for**
- **AI platform admin**: sets up and runs the gateway, watches agents, reviews unknown callers, and checks coverage and traffic.
- **Agent owner**: registers an agent, binds its identity, and points it at the gateway.
- **Platform operator**: runs the gateway service and its connection to EDG.

**Scope**
- **Phase 1 is identification and discovery.** The gateway identifies who is calling, records each call, and finds agents EDG doesn't know about. It doesn't block, mask, quarantine, rate-limit or check prompts, and nothing from the Policies section runs at the gateway. Deeper observability and policies come in a later phase (see "Not in these stories").
- **Agent status**: every agent, whether detected by the gateway or registered by an owner, starts as Draft. It changes status the way any catalog asset does: a steward or admin sets it, and anyone else sends a request to the steward's Inbox.
- **Gateway**: the Solix AI Gateway only, always Solix-managed. Where it runs is fixed by how EDG is deployed, not chosen by the admin:
  - **EDG on-prem**: "With EDG". The gateway ships inside the EDG deployment as its own pods. Nothing to install, enroll or upgrade separately.
  - **EDG MTC (SaaS)**: "Your network · Solix-managed", installed in the customer's network and managed by Solix.
  - "Another network" and "Solix-hosted" are not offered for now (see "Not in these stories").
- **Not EDG's API gateway**: the Solix AI Gateway carries agent traffic to LLMs, MCP servers and other agents. It is a separate component from the API gateway or ingress that carries user and API traffic to EDG itself. The two may share a load balancer, never a process or a configuration.
- **Agent platforms**: Custom (for example LangGraph), Amazon Bedrock Agents, Snowflake Cortex Agents, Databricks Mosaic AI, Google Vertex AI Agent Builder.
- **LLM providers**: OpenAI, Anthropic, Gemini, Vertex AI, Amazon Bedrock.
- **Protocols**: OpenAI Chat Completions and Anthropic Messages (LLM), MCP over Streamable HTTP or SSE, and A2A.
- **Secret stores**: AWS Secrets Manager, HashiCorp Vault, Kubernetes secrets.
- **Agent sources**: traffic through the gateway, and owners registering agents in EDG.

**Words used in these stories**

| Word | Meaning |
|---|---|
| Agent | A governed AI application, such as "Claims Review Agent". It has an owner, steward, domain, purpose and status. Every new agent starts as Draft. |
| Deployment | One agent running in one environment, such as `claims-prod`. One agent can have many deployments. |
| Workload identity | The software's own login in the company identity provider, such as `wl-claims-prod`. It arrives in a token (JWT) on every call. |
| Binding | The link between a workload identity and a deployment. States: Pending, Verified, Conflict, Revoked. Only a Verified binding counts a call for an agent. |
| Identified by | Which token claim names the agent. **Subject (sub)** when the agent calls as itself. **Client ID (azp)** when the agent acts for a signed-in user, in which case the subject is the user. |
| Candidate | A workload calling through the gateway that declares an agent name but isn't bound to a registered deployment. Never counted as an agent. |
| Unattributed | A call from a valid identity with no agent mapping. Reported, but never turned into an agent. |
| Gateway connection | One Solix AI Gateway set up in Settings › Connections. It runs with EDG (EDG on-prem), in another customer network (Solix-managed), or in Solix's cloud (Solix-hosted, EDG SaaS only). |
| Placement | Where a gateway connection runs: "With EDG", "Another network · Solix-managed", "Your network · Solix-managed" or "Solix-hosted". |
| Replica | One running copy of the gateway. A connection should have at least two. With EDG, each replica is a gateway pod in the EDG deployment. |
| Revision | An immutable, numbered version of a connection's configuration (r1, r2, …). Saving publishes a new revision, and the replicas apply it. |
| Destination | What agents reach through the gateway: an LLM model, an MCP server, or another agent over A2A. |
| Traffic type | LLM, MCP or A2A. Decided by the endpoint that answers the call, never by the caller. |

**Build order**
1. S5, the gateway runtime (runtime and platform teams).
2. S4, gateway setup and management (needs the S5 contracts).
3. S1, then S2 and S3 (S2's traffic views need the S5 records).

---

## S1. Agents section: inventory, discovery and coverage
*Surface: sidebar › Agents (tabs Agents, Discovery, Coverage, MCP Servers, MCP Tools, Gateways) · Catalog*

**User story**

As an AI platform admin, I want one Agents section that lists every agent, MCP server, MCP tool and the gateway, shows the callers the gateway sees that no agent claims, and shows how much of the inventory the gateway actually sees, so that no agent runs ungoverned without us noticing.

**Problem/Context**

Agents, MCP servers, MCP tools and the gateway used to be catalog assets mixed in with tables and dashboards, so there was no single agent inventory and data users saw agent objects in their data results. Agents now have their own section and the catalog lists data assets only.

The list shows one row per logical agent, never one per deployment. The gateway is the only discovery source: a call from a workload identity that isn't bound to a registered deployment is either a **candidate** (the caller declares an agent name) or **unattributed** (it doesn't). Admins review candidates in Discovery and see in Coverage how many registered deployments the gateway actually saw. Candidates and unattributed callers are never counted as agents.

**Acceptance criteria**
1. **Given** I open the sidebar, **then** I see "Agents" under Catalog, after "Data Quality". **Given** I open Catalog, **then** no AI Agent, MCP Server, MCP Tool or AI Gateway appears, and the Connector Type and Asset Type filters don't offer them.
2. **Given** I open an agent, MCP server, MCP tool or the gateway from anywhere (search, lineage, the knowledge graph, or a link on another profile), **then** the sidebar highlights Agents, the breadcrumb reads "Agents / <name>", and clicking "Agents" in it returns to the list.
3. **Given** I open Agents, **then** I see four tiles:
   - "Agents", with the number Approved;
   - "Deployments", with the number of verified bindings;
   - "Candidates to review", with "Not counted as agents";
   - "Unattributed calls · 7 days", with the number of workloads.
4. **Given** I open Agents, **then** I see the tabs "Agents", "Discovery", "Coverage", "MCP Servers", "MCP Tools" and "Gateways", with counts where they apply. The Discovery count includes only candidates in New or Conflict.
5. **Given** the Agents tab, **then** each row shows:
   - **Agent**: name and description.
   - **Owner**: "Unowned" in amber when there is none.
   - **Domain**.
   - **Platform**: with the model, and "Visibility · Full / Tools only / Not seen at the gateway" (defined in S2).
   - **Status**: Approved, In Review, Draft, Rejected or Deprecated.
   - **Environments**: from the agent's deployments.
   - **Gateway**: with a "Native" label.
   - **Calls · 7 days**.
   - **Last observed**: "No gateway activity observed" when an agent has deployments but no traffic.
6. **Given** the Agents tab:
   - **when** I type in "Search agents", **then** rows match on name, description, domain, platform, model or owner;
   - **when** I also pick Owner (including "Unowned"), Domain, Status or Environment, **then** all filters apply together;
   - **when** nothing matches, **then** I see "No agents match";
   - **when** I click a row, **then** the agent's profile opens (S2), and "Register agent" opens S3.
7. **Given** the other inventory tabs, **then**:
   - **MCP Servers** shows MCP server (link), Connection, Transport, Gateway, Tools count and Owner;
   - **MCP Tools** shows Tool (link), MCP server (link), Kind, Scope and the agents that call it (links);
   - **Gateways** shows the Solix AI Gateway with a "Native" label, Vendor, Runs in ("Your network" or "Solix-hosted"), Environment, Endpoint, Replicas ("x / y healthy", amber when not all are healthy), Agents count and Synced.
8. **Given** the Discovery tab, **then** a "Candidates" table (sub-title "Workloads seen at the Solix AI Gateway that declare an agent identity and are not registered in EDG") shows Declared identity, Workload identity, Environment, Gateway, First · last seen, Calls, Reason, Status and actions.
9. **Given** a candidate, **then** Reason is "Unbound workload declares an agent identifier", or "Shared identity declares two different agent names" (Status "Conflict"), and "Proposed match · <agent>" shows when EDG can suggest one.
10. **Given** a New or Conflict candidate:
    - **when** I pick an agent in "Link to agent…" (the proposed match is pre-selected) and click "Link", **then** Status becomes "Linked" and the row shows "Linked by <me> · <date> · <agent>";
    - **when** I click "Create agent", **then** Status becomes "Created", a new agent is created as **Draft** with no owner or steward, its deployment's binding is Pending, its registration source is "Created from a gateway candidate", and a toast says "<name> created as Draft · assign an owner and steward";
    - **when** I click "Dismiss", **then** Status becomes "Dismissed", with who and when.

    **When** I click "Reopen" on a Linked, Created or Dismissed candidate, **then** it returns to "New". Each action shows a toast.
11. **Given** the Discovery tab, **then** an "Unattributed activity" table shows Workload identity, Route, Protocol, Calls · 7 days and Last seen for authenticated callers with no agent mapping. Candidates in any status and unattributed callers are never counted in agent totals.
12. **Given** the Coverage tab, **then** I see four tiles:
    - **"Deployments observed · 7 days"**: a percentage and "x of y registered deployments". Revoked deployments are excluded; observed means at least one verified call through the gateway in 7 days.
    - **"Identities without an agent"**: a count, with "Seen calling through the gateway", amber when above 0.
    - **"Candidates to review"**: with "Review in Discovery".
    - **"Unattributed calls · 7 days"**: with "Never counted as agents".
13. **Given** the Coverage tab, **then** it lists:
    - **"Identities without an agent"**: Workload identity, Seen as ("Candidate · <declared name>" or "Unattributed · <route>"), Calls · 7 days, Last seen, and a "Register agent" button (S3). With none, it says "Every identity seen at the gateway belongs to an agent".
    - **"Deployments"**: Deployment, Agent, Environment, Binding, and Observed ("Yes · <last seen>" or "No gateway activity observed").
    - **"What the gateway sees by platform"**: each platform from S2 with its agent count, its LLM, MCP and A2A visibility, and "Workload token from".
14. **Given** an agent is registered (S3), or a candidate is linked or turned into an agent, **then** the Agents list, tiles and Coverage update without a page reload.

---

## S2. Agent, MCP and gateway profiles: ownership, identity, declared and observed behaviour
*Surface: Agents › agent, MCP server, MCP tool and solix-ai-gateway profiles*

**User story**

As an AI platform admin, I want each agent, MCP server, MCP tool and the gateway to show who owns it, how it's identified, what it declares, and every call it made, so that I can explain any agent's behaviour with evidence, and move it from Draft to Approved through its steward.

**Problem/Context**

The strategy's goal is that an admin can open a production agent, name its owner, and explain which model and tools it used, when, and on what evidence. Two kinds of facts stay separate: **declared** facts (what an A2A Agent Card or an MCP server's `tools/list` says, both fetched by the gateway) and **observed** facts (what the gateway saw).

The gateway can't see everything on every platform; for example, Amazon Bedrock Agents' own model calls stay inside AWS. So the profile says what is and isn't visible. Every call is classified twice, never mixed: **traffic type** (LLM, MCP or A2A, each counted in its own unit) and **caller** (Agent, Candidate, Unattributed or Denied). Plain LLM traffic is never counted as an agent, and events missing because a replica disconnected must be visible. Glossary terms use the standard "Glossary Term(s)" field every asset already has.

An agent's status works like any other catalog asset's. It starts as Draft. Its steward (or an admin) can change it directly; anyone else's change becomes a request in the steward's Inbox and applies only when approved. In phase 1, status is a governance record only: the gateway routes and records calls whatever the status.

**Acceptance criteria**
1. **Given** I open an agent, **then** I see the tabs "Overview", "Deployments", "Tools", "Data Used", "Lineage", "Knowledge Graph", "Custom Properties", "Activity" and "Audit Logs".
2. **Given** Overview, **when** the agent has no owner and reads a PII asset, **then** an amber banner reads "Unowned · reads PII · <assets>", and an Inbox task "Assign an owner" goes to its steward.
3. **Given** Overview, **then** I see:
   - an **"Agent"** card: Platform, Model, Identity, Gateway ("Native"), Purpose, First seen, Last active, Calls · 7 days and Tools count;
   - **"Data used"**: Assets, With PII, "Observed, not configured" and "Configured, never called";
   - **"Registration"**: Source ("Registered in EDG" or "Created from a gateway candidate"), Registered by, Registered and Last changed.
4. **Given** Overview, **then** "Gateway visibility" shows, for LLM calls, MCP tool calls and A2A calls, one of "Through the gateway" (green), "Only when routed to the gateway" (amber), "Inside the platform · not seen" (grey) or "Not used", plus "Workload token from" and "Agent identified by". The values per platform are:
   - **Custom · LangGraph**: LLM, MCP and A2A through the gateway. Token from a Kubernetes service account or cloud workload identity, exchanged for a token from your identity provider.
   - **Amazon Bedrock Agents**: LLM not seen; MCP only when routed; A2A not used. Token from an IAM role federated to your identity provider.
   - **Snowflake Cortex Agents**: LLM not seen; MCP through the gateway; A2A not used. Token from a Snowflake service user or OAuth client.
   - **Databricks Mosaic AI**: LLM not seen; MCP only when routed; A2A not used. Token from a Databricks service principal.
   - **Google Vertex AI Agent Builder**: LLM not seen; MCP and A2A through the gateway. Token from a Google Cloud service account.

   The Agents list's "Visibility" is **Full** when LLM calls go through the gateway, **Tools only** when only MCP calls do, and **Not seen at the gateway** otherwise.
5. **Given** an approved A2A destination serves an Agent Card for this agent, **then** an "Agent Card" card shows the card URL (`/.well-known/agent-card.json`), Version, Provider, Protocol, Authentication, each Skill (name and description) and "Retrieved <time>". With no card, it's hidden.
6. **Given** the right-hand panel, **when** I edit "Glossary Term(s)", **then** terms link to the agent as they do for any asset.
7. **Given** the Deployments tab, **then** each row shows:
   - Deployment, with any note (for example "Identity rotated 2026-11-03. Later traffic is not attributed.");
   - Environment, Region, Version and Workload identity;
   - Identified by: "Subject (sub)", or "Client ID (azp)" with "Acts for signed-in users";
   - Binding: Verified, Pending, Conflict or Revoked, with its reference (such as `bind-19-v3`);
   - Bound since, and Last observed ("No gateway activity observed" when empty).
8. **Given** the Tools tab, **then** each row shows Tool, MCP server, Kind, Scope and Calls · 7 days.
9. **Given** the Data Used tab, **then** each row shows Asset, Type, Connection, Source ("Configured", "Observed" or "Configured · Observed"), Via tool, Calls · 7 days, Last used ("Never" when not observed) and a PII chip. "Configured" comes from the tool's declared scope; "Observed" comes from gateway calls, with SQL parsed to table names only, so a generic SQL tool (such as `snowflake.run_sql`) shows its tables only as Observed.
10. **Given** Lineage and Knowledge Graph, **then** the agent has "reads" edges to the assets it uses and "calls" edges to its tools; agent use never creates a data "feeds" edge; and an agent reading a PII asset is marked derived PII.
11. **Given** an MCP tool, **then**:
    - the "MCP tool" card shows MCP server, Gateway, Kind, Scope, Status, Agents calling, Assets touched and Calls · 7 days;
    - "Declared by the server" shows "tools/list · MCP <protocol version> · listed <time>", the inputs (Input, Type, Required) and the output fields;
    - when the latest `tools/list` differs from the previous one, the new field shows in red with "+" and "Schema changed since the previous listing · new output field <field>". Nothing is blocked; the change is recorded only.
12. **Given** an MCP server, **then** its card shows Gateway, Transport, Endpoint, Authentication, Connection, Tools and "Tools discovered · tools/list · <protocol> · listed <time>", and a Tools tab lists its tools.
13. **Given** I open the Solix AI Gateway, **then** I see the tabs "Overview", "Traffic", "Knowledge Graph", "Custom Properties", "Activity" and "Audit Logs". Its configuration lives in Settings › Connections (S4), not here.
14. **Given** Traffic, **then**:
    - a red banner per replica with a gap reads "Events missing · <replica> · <time range> · <count> events buffered. Counts below exclude this window until the replica reconnects.";
    - tiles show "LLM · requests", "MCP · tool calls" (only `tools/call` counts) and "A2A · interactions", and caller tiles "Agent", "Candidate", "Unattributed" and "Denied" (red when above 0), all excluding synthetic records;
    - a line reads "Tokens · <total> across <x> of <y> LLM requests that reported usage".
15. **Given** Traffic, **then** two cards explain the classification:
    - **"Traffic type"**: LLM from `llm.models` (chat.completions, messages; requests and tokens); MCP from an `mcp` backend (initialize, tools/list, tools/call; only tools/call counts); A2A from the `a2a` route policy (agent card, message/send, tasks; caller → destination agent).
    - **"Caller"**: the four caller results, and that Unattributed and Denied never become agents.
16. **Given** the filters "All traffic types", "All callers" and "Show synthetic tests" (off by default), **when** I change them, **then** the table updates; with no match it says "No traffic".
17. **Given** the traffic table, **then** each row shows:
    - **Time**, with "Synthetic" for a test;
    - **Endpoint** and **Type**;
    - **Operation**, with notes such as "Listing · 0 tool calls", "isError=true" or "Client canceled before final chunk";
    - **Caller**: a result pill; for an Agent, a link with "<deployment> · <binding>", plus "· for <user>" when it acts for a user; otherwise the identity and reason;
    - **Destination**: an agent link for A2A, "Not contacted" when denied;
    - **Outcome**: Success, Protocol error, Upstream error, Timeout, Canceled or Denied, with the HTTP status;
    - **Duration**, and **Tokens** ("in / out", or "—" when unknown).

    With no filters on and a replica gap, the table ends with a dashed red row "Gap · <time range> · <replica> · <count> · not yet received".

**Acceptance criteria: agent status**

18. **Given** a new agent, from "Register agent" (S3) or "Create agent" in Discovery (S1), **then** its Status is "Draft".
19. **Given** I'm the agent's steward or an admin, **when** I click "Set status" and pick a status (or "Certify" for Approved), **then** the status changes at once, a toast says "Status set to <status>", and the Agents list shows the new status.
20. **Given** I'm neither the steward nor an admin, **when** I pick a status, **then** the status doesn't change; a request goes to the steward's Inbox (to an admin when there is no steward) labelled "Status · Agents", the steward is notified, a toast says "Requested <status> · sent to <steward> for approval", and the profile shows "<status> requested by <me> · awaiting <steward>" under Status.
21. **Given** a pending request in the steward's Inbox ("Review status change · <agent>"), **when** the steward clicks "Approve", **then** the agent's status becomes the requested one everywhere without a page reload; **when** they reject it, **then** the status stays as it was. Either way the requester is notified and the request moves to Done.
22. **Given** any status change or request, **then** it's written to the agent's Activity and Audit Logs with who, when, old and new status.
23. **Given** phase 1, **then** status doesn't change how the gateway treats the agent's calls: a Draft agent's calls are routed and recorded like an Approved agent's.

---

## S3. Register an agent and bind its workload identity
*Surface: Agents › "Register agent" drawer*

**User story**

As an agent owner, I want to register my agent, describe it, and bind each deployment to the identity it uses, so that its gateway calls are counted for it and I get the endpoints to point it at.

**Problem/Context**

An agent is attributed only through a verified token mapped to a registered deployment; names, IP addresses, model names and self-set headers are never trusted. Many agents act for a signed-in user, where the token's subject is the user and the client ID names the agent, so the binding must say which claim identifies the agent. Owners can register an agent that has never sent traffic; it shows "No gateway activity observed" until it does.

**Acceptance criteria**
1. **Given** the Agents tab, or a row in Coverage › "Identities without an agent", **when** I click "Register agent", **then** a drawer opens with the steps "Agent", "Deployment", "Workload binding" and "Review", Back, Next and Cancel, and "Register" on the last step.
2. **Given** Agent, **then** I fill in Name, Description, Platform (Custom · LangGraph, Amazon Bedrock Agents, Snowflake Cortex Agents, Databricks Mosaic AI, Google Vertex AI Agent Builder), Model, Owner, Steward (defaults to the owner), Domain and Purpose. **When** the name already exists, **then** I see "<name> is already registered · open it to add a deployment" and can't register.
3. **Given** Deployment, **then** I fill in Deployment ID, Environment (Production, Staging, UAT, Development), Region, Version and Gateway (the Solix AI Gateway).
4. **Given** Workload binding, **then** I fill in:
   - Issuer and Audience, pre-filled from the identity provider settings;
   - "Agent identified by": "Subject (sub) · its own identity" or "Client ID (azp) · acts for signed-in users";
   - the identity value, labelled "Subject" or "Client ID" to match;
   - "Valid until", and Approval ("Steward approves").

   Read-only rows show "Workload token from" (the platform's text from S2) and "User on each call" ("Read from the token subject and recorded separately" for Client ID, "None · the agent calls as itself" for Subject).
5. **Given** the same identity is already bound (Verified or Pending) in the same environment, **then** I see "Conflict · <identity> is bound to <agent> in <environment> (<binding ref>)" and can't register.
6. **Given** Review, **then** I see Agent, Owner, Domain, Platform, Deployment, Workload identity, Identified by, Binding ("<ref> · pending approval") and Status "Draft". **When** a required field (name, owner, domain, deployment ID or identity) is missing, **then** the reason shows and "Register" is disabled.
7. **Given** I click "Register", **then** the agent is created as Draft (moving it to Approved follows S2's agent status criteria), the deployment with binding Pending and a new reference (`bind-<n>-v1`), the registration is saved as "Registered in EDG" by me, the agent appears in the list, and a toast says "<name> registered · binding <ref> pending approval".
8. **Given** the drawer after registering, **then**:
   - "Workload binding" shows state, issuer, audience, identity and environment, with "Approve binding"; **when** I approve, **then** the binding becomes Verified;
   - "Endpoints" lists "Model base URL" (`<gateway URL>/v1`), "LLM API formats" ("OpenAI Chat Completions · Anthropic Messages"), one "Route · <name>" per MCP server (`/mcp/<name>`) and A2A agent (`/a2a/<name>`), and "Authorization" ("Bearer <JWT · iss … · aud … · sub …>");
   - "Open agent" opens the agent's Overview.
9. **Given** I click "Send test request", **then** the result shows Endpoint, Traffic type, Caller and "Recorded as · Synthetic · excluded from usage and agent counts". Caller is "Agent · <agent> · <deployment>" when Verified, and "Unattributed · Binding Pending · <agent>" before approval.
10. **Given** a binding is Pending, Revoked or past "Valid until", **when** calls arrive, **then** they're Unattributed with that reason and never silently counted for the agent.

---

## S4. Set up and manage a Solix AI Gateway connection
*Surface: Settings › Connections › Add Connection › AI › Solix AI Gateway, and the connection's "Manage" drawer*

**User story**

As an AI platform admin, I want to set up the Solix AI Gateway in five clear steps and then run it from EDG (change it, add or revoke replicas, upgrade it and roll back), so that agents reach LLMs, MCP servers and other agents through a gateway that tells EDG who is calling, without anyone touching the servers.

**Problem/Context**

The gateway is a program in the request path. Its placement depends on how EDG is deployed:
- **EDG on-prem · "With EDG"** (default): the gateway is part of the EDG deployment, as its own gateway pods next to the EDG pods. There's no install command, no enrollment token and no separate upgrade. It reaches EDG over the cluster network, and traffic and secrets stay inside. It runs in separate pods so agents keep routing when EDG restarts or upgrades, and so it scales on its own.
- **EDG on-prem · "Another network · Solix-managed"**: for agents in a network zone EDG's cluster can't serve. Installed there and enrolled against EDG's internal endpoint, otherwise like "Your network".
- **EDG SaaS · "Your network · Solix-managed"**: required for internal systems. One install, outbound connection to EDG only, traffic and secrets stay inside, EDG manages configuration and upgrades.
- **EDG SaaS · "Solix-hosted"**: public LLM providers and public MCP servers, nothing to install. Not offered with on-prem EDG: it would send agent traffic out of the customer's network and need an inward connection to EDG.

This connector doesn't use the generic connector steps: after it's picked, the flow switches to Deploy, Endpoint, Destinations, Controls and Review. The admin answers plain questions; routes and listeners are generated in agentgateway's format. The flow never leaves the admin stuck without saying why. After setup, changes are published as numbered, immutable revisions that replicas pick up on their next check; a disconnected replica keeps the old revision until it reconnects; rollback publishes the old configuration as a new revision. Editing reuses the setup screens.

**Acceptance criteria: setup flow**
1. **Given** Settings › Add Connection › AI, **then** "Solix AI Gateway" is the only connector, and the category reads "The Solix AI Gateway. Agents send their LLM, MCP and A2A calls through it; EDG catalogs every agent, MCP server and tool from that traffic and identifies the agent behind every call." **When** I pick it and click "Configure Connection", **then** the title becomes "Add Connection · Solix AI Gateway" and the step list shows Source and Connector done, then Deploy, Endpoint, Destinations, Controls, Review.
2. **Given** any step, **then** Next ("Endpoint →", "Destinations →", "Controls →", "Review →", "Create connection") is always clickable; **when** something is missing, **then** a red "To continue" box lists every missing item in plain words, and the footer shows the first in amber with "+N more". "Back" and earlier steps in the list keep my answers; I can jump forward only when earlier steps are complete; "Back" on Deploy returns to Connector.

**Acceptance criteria: Deploy**

3. **Given** Deploy, **then** "Connection" has Name (empty, placeholder "e.g. solix_ai_gateway_prod"; required and unique, otherwise "Choose another name · this one is already used"), Environment (Production, Staging, Development) and Region (us-east-1, us-west-2, eu-west-1). "Where it runs" is read-only, with no choice: "Placement · With EDG" when EDG is on-prem, "Placement · Your network" when EDG is MTC, and "Managed by · Solix".
4. **Given** With EDG, **then** I see:
   - **Replicas**: the gateway pods already running in the EDG deployment, with Replica, Version, Identity ("Cluster service identity"), State and Heartbeat; no token, no install and no "Check for replicas";
   - **"Replica count · <n> · `gateway.replicas`"**, read-only (default 2); with one I see "Single replica · no failover";
   - **Network requirements**: "To EDG · Cluster network", "Inbound from Solix · None", "Load balancer and DNS · Customer-managed".

   **When** the EDG deployment has gateway pods turned off, **then** the "To continue" item reads "Turn on the gateway in the EDG deployment (`gateway.enabled: true`)".
5. **Given** Your network or Another network, **then** I see:
   - **Enrollment**: a token masked as `egt_••••`, "Expires <date time>" (24 hours after issue), "Show"/"Hide", "Copy" and "Regenerate" (which makes the old token unusable and clears replicas found in this flow);
   - **Network requirements**: "Outbound from gateway · edg-<region>.solix.com:443 (HTTPS)", "Inbound from Solix · None", "Load balancer and DNS · Yours, in front of the replicas";
   - **Install**: tabs "Kubernetes" (Helm, 2 replicas) and "VM or container" (Docker), filled with the EDG URL and the token, or `<enrollment-token>` while hidden.
6. **Given** Your network or Another network, **when** I click "Check for replicas" (disabled without a token), **then** enrolled replicas appear with Replica, Region, Version, Identity ("mTLS certificate"), State and Heartbeat. With one I see "One replica · no failover. Run at least two."; with none the "To continue" item reads "Install the gateway with the command below, then click Check for replicas".
7. **Given** Solix-hosted, **then** I see Gateway URL `https://jnj.<region>.gw.solixcloud.com`, "Replicas · 2 · <region> · managed by Solix" and "Upgrades · Managed by Solix", with no token or install.

**Acceptance criteria: Endpoint**

8. **Given** With EDG, Your network or Another network, **then**:
   - **"Where agents connect"** has Hostname (required), Port (digits, default 443), TLS ("Certificate on the gateway", which needs a certificate secret found in the store; "Ends at your load balancer"; "None (HTTP)") and a Gateway URL preview (https unless None; port hidden when 443 or 80);
   - **"Secret store"** has Store (AWS Secrets Manager, HashiCorp Vault, Kubernetes secrets), Path prefix (required, default `solix/ai-gateway/`), an "Example reference" such as `aws:solix/ai-gateway/llm/openai-key`, and "Secret values · Customer store only · not sent to Solix".
9. **Given** Solix-hosted, **then** Endpoint shows the Gateway URL, "TLS · Managed by Solix", store "Solix vault" and "Secret values · Encrypted in the Solix vault".
10. **Given** any secret field, **then** I type a secret name (with suggestions) and see "Found in <store>" in green or "Not found in <store>" in red; values are never displayed.
11. **Given** "Agent identity", **then** "Require a workload token on every call" is on by default with Issuer, Audience and JWKS URL (https) required; **when** I turn it off, **then** I see "All calls unattributed".

**Acceptance criteria: Destinations**

12. **Given** Destinations, **then** "Check from the gateway" shows "Runs from" (the replicas, `solix-<region>` when hosted, or "No connected replica"), runs by itself on entering the step and after every change, and "Check again" re-runs it. **When** it finishes, **then** "Result" reads "All N destinations reachable · secrets found" in green or "N failed · <reasons>" in red, and each row shows "Reachable"/"Unreachable" and, with a secret, "Secret found"/"Secret missing". Reasons: "No connected replica to check from", "Connection refused", "Private address · not reachable from Solix-hosted", "<secret> not found in <store>".
13. **Given** "Add model", **then** I pick Provider (OpenAI, Anthropic and Gemini need an API key secret; Vertex AI and Amazon Bedrock need a region) and a unique Model. Rows show model, provider, credential reference, check result and remove, with "OpenAI format · `<URL>/v1/chat/completions`" and "Anthropic format · `<URL>/v1/messages`" below.
14. **Given** "Add server", **then** I enter Name (lowercase letters, numbers, dashes; unique), Server URL (http or https), Transport ("Streamable HTTP" default or "SSE") and Credentials ("Caller's token", or "Service secret" with a required secret name). Rows show name, "Internal" or "Public", upstream URL, credential, the URL agents call (`<URL>/mcp/<name>`), check result and remove.
15. **Given** "Add agent" (A2A), **then** I enter Name and Agent URL; the row shows `<URL>/a2a/<name>` and, after a passing check, "Agent Card v<version> · <n> skills".
16. **Given** a destination URL, **then** it's "Internal" when its host ends in .local, .internal, .corp, .lan or .intranet, is a private IP (10.x, 192.168.x, 172.16–31.x), or has no dot; otherwise "Public". **When** I switch to Solix-hosted, **then** internal MCP servers and agents are set aside with the amber note "Not available on Solix-hosted · <names> use private addresses. They come back if you choose Your network.", switching back restores them, and adding an internal URL is refused with "Private address · use Your network to reach it".
17. **Given** Destinations, **then** Next needs at least one destination and a finished check with no failures.

**Acceptance criteria: Controls**

18. **Given** Controls, **then** there are no gateway rules and no cards from the Policies section (phase 1), and I set:
    - **If EDG is unreachable**: "Last-known configuration (hours)" (default 24), "After that" ("Block calls" or "Allow and log"), "Event buffer (hours)" (default 1), "Buffer full" ("Keep routing · record the gap" or "Block calls"); hour fields must be numbers;
    - **Configuration updates**: "Poll interval" (5, 15, 30 or 60 seconds; default 15) with "Revocation latency · ≤ N s", and for Your network and Another network "Gateway upgrades" ("Automatic · rolling" or "Approve each version") and "Maintenance window" ("Any time", "Sundays 02:00–04:00 UTC", "Daily 01:00–03:00 UTC"). With EDG shows "Gateway upgrades · With each EDG release" read-only, with no maintenance window.

**Acceptance criteria: Review and create**

19. **Given** Review, **then** "Readiness" lists "Replicas enrolled" (warning with one; "Gateway pods running" with EDG), "Outbound connection to EDG" ("Connected to EDG · cluster network" with EDG), "Gateway URL responds" (`<URL>/healthz`), "TLS certificate" (warning when None), "Identity provider keys" (warning when not required), "Secrets found" and "Destinations reachable", each with a detail. All must pass (warnings allowed) before "Create connection" works.
20. **Given** Review, **then** "Summary" shows Connection, Runs in, Gateway URL, Secrets, Agent identity and "If EDG is unreachable", and "Endpoints" lists every LLM model (both formats), MCP server and A2A agent with the URL agents call.
21. **Given** "Test request", **when** I pick an Endpoint and a Workload token (a registered identity or "Expired token") and click "Send", **then** I see the traffic type, the caller result (S5), "sent from <replica>", and "200 · success" or "401 · rejected before upstream".
22. **Given** "View generated config.yaml", **then** I see agentgateway format: `gateways` (one gateway, a hostname listener, TLS, `jwtAuth`), `llm` (models and secret references), and `routes` (`mcp-<name>` on `/mcp/<name>` with one upstream attempt and backend auth; `a2a-<name>` on `/a2a/<name>` with the `a2a` policy).
23. **Given** I click "Create connection", **then** the connection is saved as r1, its replicas go "Applying" then "Healthy" one by one, and a success screen shows "<name> connected", the revision, where it runs, environment, region, replicas and endpoints, with "Register an agent" (opens Agents), "Manage in Connections" and "Done". Closing the drawer earlier saves nothing.

**Acceptance criteria: manage the connection**

24. **Given** Settings › Connections, **then** each gateway connection shows its name, "AI Gateway", status ("Connected"; "Warning" when a replica is disconnected; "Disconnected" when none is live), "Last run: Live", where it runs, and "Manage" instead of run and schedule; it counts in the Healthy and Attention tiles. **When** I click it, **then** a drawer opens with "Solix AI Gateway · <placement> · <environment> · <region> · r<revision>", a health badge, and tabs "Overview", "Configuration", "Enrollment" (not for Solix-hosted or With EDG), "Upgrades", "Revisions".
25. **Given** Overview, **then** tiles show Revision, "Replicas healthy x / y" (amber when degraded), Version(s) and Destinations; a red banner per disconnected replica reads "<replica> disconnected · last heartbeat … · <gap>. Other replicas keep routing."; and "Endpoints for agents" lists every endpoint.
26. **Given** any replicas table, **then** it shows Replica, Region, Version, Identity, Revision ("Behind r<n>" in amber when older, not for Revoked or Applying), State ("Healthy", "Applying", "Upgrading", "Disconnected", "Revoked"), Heartbeat, Buffer % and Gap.
27. **Given** Configuration, **then** sub-tabs Endpoint, Destinations and Controls use the setup screens and rules (the destination check runs by itself); edits are a draft and the tab shows "•". The footer shows the reason it can't save (for example "Run the destination check") or "Unpublished changes", with "Discard" and "Save and publish"; with no changes it reads "Revision r<n> is live".
28. **Given** I click "Save and publish", **then** r<n+1> is created with a summary such as "Changed MCP servers, offline settings", a toast says "Revision r<n+1> published", healthy replicas go "Applying" then "Healthy" one by one, and disconnected replicas stay on the old revision marked "Behind". Offline settings and endpoint update everywhere they're shown.
29. **Given** Enrollment, **then**:
    - the token shows "Generate token" when none, otherwise masked with Show, Copy, expiry and "Regenerate" (toast: the previous token no longer works), plus the network requirements and install commands;
    - **when** I click "Check for new replicas" (disabled without a token), **then** a new replica appears, applies the current revision, becomes Healthy, and a toast says "<replica> enrolled";
    - **when** I click "Revoke", **then** the replica's state and identity become "Revoked", its heartbeat shows "—", and it can no longer fetch configuration or send events.
30. **Given** Upgrades, **then**:
    - for Solix-hosted it reads "Managed by Solix · Version <v> · upgraded in place without downtime";
    - for With EDG it reads "Upgraded with EDG · Version <v> · gateway pods roll one at a time during each EDG upgrade", with no "Upgrade now";
    - for Your network and Another network it shows running version(s), the latest version with release notes, and "N replicas behind" or "All replicas on the latest version"; **when** I click "Upgrade now", **then** healthy replicas upgrade one at a time ("Upgrading" then "Healthy"), skipping revoked or disconnected ones;
    - changing "Gateway upgrades" or "Maintenance window" saves at once with a toast "Saved".
31. **Given** Revisions, **then** each row shows Revision ("Active" on the newest), Published, By, Change and, for the active one, "x of y applied"; **when** I click "Roll back" on an older one, **then** a new revision is published with that configuration and summary "Rolled back to r<n>".

---

## S5. Gateway runtime: handle every call and stay in sync with EDG
*Surface: Solix AI Gateway service and EDG control plane (runtime and platform teams)*

**User story**

As a platform operator, I want the gateway to pass every agent call through unchanged, identify the caller and record it locally, and stay in sync with EDG over an outbound connection only, so that agents keep working, every call is attributed, and the gateway runs safely in a locked-down network even when EDG is unreachable.

**Problem/Context**

The gateway sits in the request path and must be transparent: same responses, streaming and errors. It identifies callers locally from the last configuration snapshot, with no call to EDG per request. In phase 1 it applies no rules: an authenticated call is always forwarded, whatever the agent's status. Every call gets a **traffic type** (from the endpoint that answers) and a **caller** (from the verified token only), never mixed. It records metadata only, never prompts, responses, data rows, tool argument values, tokens or secrets.

EDG is the control plane and the gateway the data plane. Solix never connects inward: replicas enroll once, poll EDG for signed configuration and push records out through an encrypted local buffer, so a short outage loses nothing and a long one is shown as a gap. Secrets stay in the customer's store. Solix-hosted replicas follow the same contracts.

With on-prem EDG, the gateway ships inside the EDG deployment ("With EDG"). It still runs as its own pods, never inside the EDG application, because it's in the path of every agent call: an EDG restart, upgrade or heavy job must not stop or slow agents. Only enrollment, networking and upgrades differ. Configuration, records and offline behaviour use the same contracts as every other placement. The gateway is also separate from the API gateway or ingress in front of EDG.

**Acceptance criteria: routing and identity**
1. **Given** a call to `<URL>/v1/chat/completions` (OpenAI format) or `<URL>/v1/messages` (Anthropic format), **then** it's LLM traffic for the provider configured for the named model; `<URL>/mcp/<server>` is MCP traffic for that one server (one per route); `<URL>/a2a/<agent>` is A2A traffic for that agent.
2. **Given** "Require a workload token" is on, **then** the gateway checks the JWT's signature against the JWKS keys, algorithm, issuer, audience and expiry (RFC 8725). **When** the token is missing, invalid or expired, **then** it returns 401 before contacting the destination, writes a "Denied" record with a short reason, and never creates an agent. Identity headers set by the caller are stripped.
3. **Given** a valid token, **then** the caller is resolved from the snapshot's bindings by the token's subject, or its client ID (`azp`/`client_id`) when the deployment is "Identified by Client ID", with matching issuer, audience and environment. A Verified binding gives "Agent" (agent, deployment, binding reference); with Client ID, the subject is recorded as the user ("for <user>") and never identifies the agent.
4. **Given** a valid token without a Verified binding, **then** the caller is "Unattributed" with the reason (Pending, Revoked or expired binding), "Candidate" when an unbound identity declares an agent name ("Conflict" when one identity declares different names), or "Unattributed" with no mapping or no token required. The agent is never inferred from IP address, user agent, model, tool, display name, trace ID or an unverified header.

**Acceptance criteria: forwarding**

5. **Given** a call with a valid token (or any call when no token is required), **then** the gateway forwards it whatever the agent's status and applies no blocking, masking, quarantine, prompt checks or rate limits. Only an invalid or missing token, when one is required, stops a call (AC2).
6. **Given** a forwarded call, **then** the gateway adds the destination credential (the caller's token for "Caller's token", or the secret read by reference from the customer's store), uses TLS, forwards unknown fields unchanged, passes stream chunks in order, passes a client cancel to the destination, and makes one upstream attempt only, never re-running a tool call; an unconfirmed result is reported as uncertain.

**Acceptance criteria: what is recorded**

7. **Given** an LLM call, **then** one record is written per request however many chunks it streams, with requested and returned model kept separately and token counts when reported (missing stays empty, never 0); a cancel before the final chunk is "Canceled".
8. **Given** MCP over Streamable HTTP or SSE, **then**:
   - `initialize` records client and server names, versions and the negotiated protocol;
   - `tools/list` records each tool's name, description, input schema and output fields (S2) and counts zero tool calls; when a schema differs from the previous listing, the change is recorded (S2) and nothing is blocked;
   - `tools/call` counts one tool call; `isError=true` is "Protocol error" even with HTTP 200; a notification without a result isn't counted; each session stays on one replica per tenant, server and client;
   - SQL in tool arguments is parsed for table and view names only (feeding "Observed" data use); the SQL isn't stored.
9. **Given** an approved A2A destination, **then** the gateway fetches its Agent Card from `/.well-known/agent-card.json` (name, version, provider, skills, authentication) and records the card version; a refresh never changes the caller's identity. Each A2A call records "caller → destination"; an unknown caller to a known destination keeps the destination and marks the caller Unattributed.
10. **Given** any finished operation, **then** exactly one record is written with: schema version, event ID, tenant, replica, request ID, environment, route, configuration revision, time (UTC), protocol, operation, caller (identity reference, binding reference, deployment, result, user when delegated), destination (model; server and tool; or agent), outcome (Success, Protocol error, Upstream error, Timeout, Canceled, Denied, Unknown), HTTP status, duration (ms), token counts and a synthetic flag. Test requests from EDG are synthetic and excluded from counts.

**Acceptance criteria: enrollment and configuration**

11. **Given** EDG issues an enrollment token, **then** it's tied to tenant, region, environment and connection, expires after 24 hours, and stops working when regenerated. **When** a replica starts with it and calls EDG's regional endpoint, **then** it swaps the token for its own long-lived mTLS certificate and appears in EDG with ID, region and version. A revoked replica's identity is rejected for configuration and records.
12. **Given** With EDG, **then** there's no enrollment token: gateway pods are deployed by the EDG release (`gateway.enabled`, `gateway.replicas`), authenticate to EDG with the cluster's service identity, and appear in EDG with ID and version when they start. Removing a pod removes the replica.
13. **Given** the network, **then** replicas need only outbound HTTPS to EDG (`edg-<region>.solix.com:443` for EDG SaaS; EDG's internal service for on-prem) and to their destinations; nothing connects inward.
14. **Given** With EDG, **then** the gateway pods are a separate Kubernetes deployment from the EDG application, with their own replicas, resources and autoscaling. **When** EDG pods restart or upgrade, **then** gateway pods keep routing on the last valid revision and buffer records, and catch up when EDG is back. The gateway shares no process or configuration with EDG's API gateway or ingress.
15. **Given** an admin publishes (S4), **then** EDG builds an immutable, signed revision in agentgateway format. **When** a replica polls (every 5–60 s), **then** it checks signature, tenant and that the revision number went up, stages it, switches over in one step and reports back. A failed apply keeps the previous revision and reports the failure; rollback is a new revision; a revoked binding takes effect within one poll.
16. **Given** heartbeats, **when** a replica stops sending them, **then** EDG marks it "Disconnected" and the others keep routing. **Given** EDG is unreachable, **then** replicas keep the last valid revision for the configured hours, then block protected routes or allow and log, as set in Controls.
17. **Given** configuration holds credentials, **then** it contains only secret references (for example `aws:solix/ai-gateway/llm/openai-key`); replicas read values from the customer's store, values never reach EDG, and checks report only "found" or "not found". **When** EDG asks for a destination check, **then** each live replica tests every destination and secret and returns a result per destination per replica (for Solix-hosted, Solix's replicas run it and private addresses fail).

**Acceptance criteria: events and counting**

18. **Given** a finished call, **then** its record goes to an encrypted local buffer and is sent in batches; EDG confirms only after storing it; resends with the same tenant, replica and event ID are ignored; an invalid record is set aside without blocking the rest; failed sends retry with backoff.
19. **Given** the buffer fills (configured hours), **then** the replica keeps routing and records the dropped count and time range as a gap, or blocks calls, as set in Controls; after reconnecting, buffered records are sent once and the gap shows in EDG (S4 replicas table, S2 Traffic).
20. **Given** upgrades with EDG, **then** the gateway version ships with the EDG release and gateway pods roll one at a time, finishing in-flight calls first, independently of the EDG pods. **Given** upgrades elsewhere, **then** "Automatic · rolling" rolls new versions within the maintenance window one replica at a time, finishing in-flight calls first; "Approve each version" upgrades only from "Upgrade now"; disconnected and revoked replicas are skipped.
21. **Given** records in EDG, **then** the call's own time sets first and last seen; latency runs from gateway receipt to final outcome; LLM requests, MCP tool calls and A2A interactions are counted separately; failed calls apart from successful ones; and token totals state how many requests reported usage.

---

## Not in these stories
These are open decisions or known gaps. They should become discovery tasks or later stories, not be guessed above.

| Item | Why it's open |
|---|---|
| Other agent sources | Deliberately out of scope: third-party gateways and their OpenTelemetry traces, agent platform registries, Solix EAI import, and identity-provider sync. Agents come only from the Solix AI Gateway and from owners registering them in EDG. |
| Runtime stack and packaging | Strategy §12: the runtime lead and pilot owner choose the language, Helm/VM packaging and exact supported client, server and protocol versions in the foundation spike. The Helm and Docker commands in S4 are placeholders. |
| Identity provider and delegated calls | Strategy §12: IAM and security leads confirm issuer and audience claims, the client-ID rule for delegated calls, the revocation SLA and the maximum offline time. |
| A2A version | The A2A release to support must be pinned before the A2A parts of S5 are built. The strategy treats A2A as an extension. |
| Storage, region, retention | Strategy §12: retention, encryption, buffer durability and purge rules need customer platform, privacy and SRE sign-off. |
| Targets and sizing | Strategy §10 targets are pilot hypotheses for SRE and QA: at most 20 ms added latency at p95, 95% of events visible within 60 s, zero false agents, zero cross-tenant leaks. |
| Settings › AI › AI Gateway | Its admission and runtime-rule cards are hidden in phase 1. The fail mode there overlaps with S4 Controls; production should keep one place. |
| On-prem EDG packaging | Which EDG release first carries the gateway pods, the exact Helm values (`gateway.enabled`, `gateway.replicas`) and the cluster service identity (service account or internal mTLS) are for the runtime lead and the EDG platform team to confirm. |
| Other placements | "Another network · Solix-managed" (on-prem EDG, agents in a zone EDG's cluster can't serve) and "Solix-hosted" (MTC, public providers only) are built in the prototype's code but not offered. Only Solix-managed with EDG or in the customer's network for now. |
| Several gateways in the Agents section | Several connections can be created (S4), but the Agents section's gateway page and Traffic show only the first (production) one. |
| Gateway rules and policies (next phase) | Routing only Approved agents, quarantining tools whose schema changes, masking PII, blocking prompts with personal data, rate limits, per-tool authorization, quotas and cost policies, runtime rules from the Policies section, and a Decisions tab. Built in the prototype but switched off; they become stories once identification and discovery are live. |
| Deeper observability (next phase) | Dashboards, alerts and trends on top of the call records. Phase 1 keeps the Traffic tab, Coverage and the per-agent views above. |

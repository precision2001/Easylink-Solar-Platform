# Signal Master

Signal Master watches lead signals and drafts what to do next. It does not contact the customer.

## What wakes it

Quote viewed, lead updated, lead lost, lead converted (won), `signal.raised` (household review, a quote opened in a new suburb, a suburb cluster, a commercial prospect, intent crossing 70), and a daily quiet sweep. The backend sends `timer.fired` with `job: signal_master` for up to 25 open leads that have had no plan for 14 days. That sweep reaches the agent only when `AI_PLATFORM_URL` and `AI_EVENT_INGEST_KEY` are set. Won and lost leads are left out of the sweep; those outcomes are recorded when the lead is won or lost.

It plans again only when that signal is materially different from the last plan for the lead. That is how the model bill stays small.

## Memory

Three scopes, each compacted to the newest 2,000 characters plus a one-line summary:

- the lead: the close plan and what has been tried
- the suburb: cluster and campaign notes, with no customer names
- learning: one line per won or lost outcome

The rows live in the backend tables `signal_master_memory` and `signal_master_plans`. Plans stay `draft`. The running agent reads and writes them through `BACKEND_API_BASE_URL` with `AI_SERVICE_TOKEN` (an admin service user). Without those two, it keeps the notes in the process only, so a new process starts blank.

## Live and shadow

Production is live. The shared Lambda environment sets `SIGNAL_MASTER_LIVE` from CDK context `signalMasterLive`, which defaults to `1`. That map is on ApiFn, AiConsumerFn, ContactEventsFn, DeliveryReceiptsFn and RoofFacesFn (RoofWatchFn uses the same map). The Deploy workflow passes the `SIGNAL_MASTER_LIVE` repository or production environment variable, and uses `1` when the variable is unset, so a push to `release/aws` does not turn the agent back to shadow.

`1` is live. The agent has no send and no dial tool. It may create a staff task from a task draft, through the existing task action, and tells Ops and the assigned installer. Installers who only cover the suburb get a line with the suburb and no name. It still never calls send or dial: a person sends the email, the text or the call, and those paths keep the approval level, policy, Spam Act consent and the Do Not Call gate.

Any value other than `1` is shadow: drafts wait on the lead card, and it does not create tasks. To switch production back to shadow without a code change, set `SIGNAL_MASTER_LIVE` to `0` and run Deploy, or deploy with `-c signalMasterLive=0`.

`SIGNAL_MASTER_DAILY_CAP_AUD` defaults to 5 and is not set by CDK. Past that, it does not call the model until the next Sydney day.

## Cost

A plan is one fast-tier call. The meter defaults are A$0.0015 per 1,000 input tokens and A$0.0075 per 1,000 output tokens (`COST_FAST_IN`, `COST_FAST_OUT`). About 2,000 tokens in and 400 out is about A$0.006. The call is capped at 600 output tokens. An active lead might change materially a few times a month, so expect roughly A$0.02 to A$0.04 per lead per month. A quiet lead is one sweep, about A$0.006. The daily cap of A$5 stops a runaway.

## Portal

Operations reads the plan, the reasoning and the memory on the lead, and a list of suburb campaign titles. An installer sees that plan only for a lead assigned to them.

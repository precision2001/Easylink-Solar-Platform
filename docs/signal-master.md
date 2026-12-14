# Signal Master

Signal Master watches lead signals and drafts what to do next. It does not contact the customer.

## What wakes it

Quote viewed, lead updated, lead lost, lead converted (won), `signal.raised` (household review, a quote opened in a new suburb, a suburb cluster, a commercial prospect, intent crossing 70), and a daily `timer.fired` with `job: signal_master` for leads that have been quiet for 14 days.

It plans again only when that signal is materially different from the last plan for the lead. That is how the model bill stays small.

## Memory

Three scopes, each compacted to the newest 2,000 characters plus a one-line summary:

- the lead: the close plan and what has been tried
- the suburb: cluster and campaign notes, with no customer names
- learning: one line per won or lost outcome

The rows live in the backend tables `signal_master_memory` and `signal_master_plans`. Plans stay `draft`. The running agent reads and writes them through `BACKEND_API_BASE_URL` with `AI_SERVICE_TOKEN` (an admin service user). Without those two, it keeps the notes in the process only, so a new process starts blank.

## Shadow mode

`SIGNAL_MASTER_LIVE` is unset by default. The agent has no send and no dial tool, and it does not create tasks. Draft emails, texts and call scripts wait on the lead card for a person. Turning live mode on (`SIGNAL_MASTER_LIVE=1`) lets it create a staff task from a task draft, through the existing task action, and tells Ops and the assigned installer. Installers who only cover the suburb get a line with the suburb and no name. It still never calls send or dial: a person sends the email, the text or the call, and those paths keep the approval level, policy, Spam Act consent and the Do Not Call gate.

`SIGNAL_MASTER_DAILY_CAP_AUD` defaults to 5. Past that, it does not call the model until the next Sydney day.

## Cost

A plan is one fast-tier call, about 2,000 tokens in and 400 out. At the meter's rates that is about A$0.024. An active lead might change materially a few times a month, so expect roughly A$0.10 to A$0.20 per lead per month. A quiet lead is one sweep, about A$0.03. The daily cap stops a runaway.

## Portal

Operations reads the plan, the reasoning and the memory on the lead, and a list of suburb campaign titles. An installer sees that plan only for a lead assigned to them.

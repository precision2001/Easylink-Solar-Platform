/** How to use every page in the installer menu. Keyed by the menu item's key (InstNav). Keep in step with the pages. */
export type Feature = { key: string; group: string; name: string; plan: "" | "pro" | "elite"; what: string; steps: string[]; tip: string };

export const FEATURES: Feature[] = [
 {
  "key": "today",
  "group": "Every day",
  "name": "Today",
  "plan": "",
  "what": "Start here each morning: bookings, who to call and which sites need something.",
  "steps": [
   "Open the first work list with a number on it",
   "Call or open each customer",
   "Tick off follow-ups that are due",
   "Check installs in progress"
  ],
  "tip": "New leads show newest first. The other lists show the ones left longest first."
 },
 {
  "key": "leads",
  "group": "Every day",
  "name": "Leads",
  "plan": "pro",
  "what": "Every lead your business holds.",
  "steps": [
   "Search or filter by status",
   "Click a lead to call it, change its status or add a note",
   "Press Add lead for your own enquiries, with a name and a phone or email"
  ],
  "tip": "It warns you when the phone number is already in your leads. Looked after by only lists your own team. To give a customer up, use Hand to EasyLink Operations."
 },
 {
  "key": "customers",
  "group": "Every day",
  "name": "Customers & sites",
  "plan": "pro",
  "what": "Each customer’s full record.",
  "steps": [
   "Find the customer",
   "Use the five tabs: Activity and notes, Details, Documents, Design and quote, Install",
   "Follow the Next step line at the top"
  ],
  "tip": "Anyone in the team can add or remove files. The Document trail shows who did what, and can put a removed file back. Call, Text and Email disappear if the customer has opted out."
 },
 {
  "key": "quotes",
  "group": "Every day",
  "name": "Quotes",
  "plan": "pro",
  "what": "Every quote version on your jobs.",
  "steps": [
   "Open a quote to revise, resend or remind",
   "Check the expiry date"
  ],
  "tip": "Discounts: up to 5% anyone, up to 10% the owner, more needs EasyLink. The owner and sales staff see every quote; others see quotes on jobs assigned to them."
 },
 {
  "key": "schedule",
  "group": "Every day",
  "name": "Schedule",
  "plan": "",
  "what": "Your calendar of site visits, installs and call backs.",
  "steps": [
   "Press New appointment",
   "Link the lead or customer",
   "Set the status as it changes"
  ],
  "tip": "Bookings held by EasyLink move here when a lead is nominated to you."
 },
 {
  "key": "onsite",
  "group": "Every day",
  "name": "On site",
  "plan": "",
  "what": "Install-day page set out for a phone.",
  "steps": [
   "Tap the job",
   "Sign the SWMS and risk assessment",
   "Take the photos",
   "Scan serial numbers",
   "Record commissioning"
  ],
  "tip": "The whole team sees the business’s installs here, once equipment is ordered."
 },
 {
  "key": "crew",
  "group": "Every day",
  "name": "Crew",
  "plan": "",
  "what": "Your team and their licences.",
  "steps": [
   "The owner adds a person with name, email and job",
   "They get an email and join by signing up with that address, or by choosing Accept in Crew if they already have a login",
   "Add licences with expiry dates"
  ],
  "tip": "Everyone in the team can open every job and its paperwork. Removing someone moves their jobs and coming bookings to the owner, so check the times still work."
 },
 {
  "key": "messages",
  "group": "Every day",
  "name": "Messages",
  "plan": "",
  "what": "Portal messages with your customers.",
  "steps": [
   "Pick the customer",
   "Write your message"
  ],
  "tip": "They reply from their customer portal."
 },
 {
  "key": "bookinglink",
  "group": "Every day",
  "name": "Booking link",
  "plan": "pro",
  "what": "Your own page where customers book a visit or call back.",
  "steps": [
   "Copy the link or download the QR code",
   "Send it, or use Copy booking link on a customer’s record"
  ],
  "tip": "A customer’s own link files the booking on their record."
 },
 {
  "key": "aiAssist",
  "group": "Every day",
  "name": "AI assistant",
  "plan": "",
  "what": "What the AI found in documents or wants to change.",
  "steps": [
   "Read each item under Waiting for you",
   "Approve, edit or reject",
   "For a document problem, replace it or accept it with a reason"
  ],
  "tip": "The AI prepares. A person decides and signs."
 },
 {
  "key": "overview",
  "group": "Sales & customers",
  "name": "Home dashboard",
  "plan": "",
  "what": "One customer’s design, equipment, tasks and messages on a page.",
  "steps": [
   "Pick a customer",
   "Follow the links to the part you need"
  ],
  "tip": "Use Today for daily work and this for one customer at a glance."
 },
 {
  "key": "sales",
  "group": "Sales & customers",
  "name": "Sales dashboard",
  "plan": "",
  "what": "Win rate, value and quoting speed from your leads and quotes.",
  "steps": [
   "Choose the month",
   "Click a figure to see the records behind it"
  ],
  "tip": "A strange figure usually means a lead with an old status."
 },
 {
  "key": "pipeline",
  "group": "Sales & customers",
  "name": "Pipeline",
  "plan": "pro",
  "what": "Your leads by stage, from new to installed.",
  "steps": [
   "Open a stage",
   "Click a card to open the record",
   "Move leads on as they progress"
  ],
  "tip": "Card values use the selected quote, or the estimate when there is none."
 },
 {
  "key": "workflow",
  "group": "Sales & customers",
  "name": "Project workflow",
  "plan": "",
  "what": "One project step by step.",
  "steps": [
   "Pick a customer",
   "Pick the step the project has reached"
  ],
  "tip": "Picking a step also marks every earlier step as done."
 },
 {
  "key": "equipment",
  "group": "Sales & customers",
  "name": "Equipment",
  "plan": "pro",
  "what": "Panels, inverters and batteries you can sell.",
  "steps": [
   "Search or filter by type",
   "Open an item for its specifications and documents",
   "Add items to your cart to order"
  ],
  "tip": "Checkout places a real order."
 },
 {
  "key": "validity",
  "group": "Sales & customers",
  "name": "Equipment validity",
  "plan": "",
  "what": "Whether a product is on the Clean Energy Council list.",
  "steps": [
   "Search the battery",
   "Read its status and the date its listing ends"
  ],
  "tip": "Unlisted products can’t claim STCs."
 },
 {
  "key": "compatibility",
  "group": "Sales & customers",
  "name": "Battery ↔ inverter",
  "plan": "",
  "what": "Which batteries work with which inverters.",
  "steps": [
   "Filter by brand",
   "Check the pair before you quote"
  ],
  "tip": "“Inverter built in” means no separate one is needed."
 },
 {
  "key": "reports",
  "group": "Sales & customers",
  "name": "Reports",
  "plan": "",
  "what": "Customers by stage and payments.",
  "steps": [
   "Open the report you need"
  ],
  "tip": "Use Transactions for your accountant’s CSV."
 },
 {
  "key": "analytics",
  "group": "Sales & customers",
  "name": "Analytics",
  "plan": "",
  "what": "Trends in leads and conversions.",
  "steps": [
   "Choose the period",
   "Compare months"
  ],
  "tip": "Monthly profit here uses an assumed 22% margin, not your real costs."
 },
 {
  "key": "ready",
  "group": "EasyLink Marketplace",
  "name": "Ready Sites",
  "plan": "",
  "what": "Customers ready to install, sold at a fixed fee.",
  "steps": [
   "Look under In your area",
   "Press View and buy",
   "Enter your own costs to check the margin",
   "Buy, or use Pass on a customer"
  ],
  "tip": "The first installer to buy gets the customer, deposit and documents."
 },
 {
  "key": "deals",
  "group": "EasyLink Marketplace",
  "name": "Ready Deals",
  "plan": "",
  "what": "Your fixed-price deals on the EasyLink website.",
  "steps": [
   "Press Create a deal",
   "Send it for approval",
   "Watch for orders in Jobs"
  ],
  "tip": "EasyLink checks each deal before it goes live."
 },
 {
  "key": "offers",
  "group": "EasyLink Jobs",
  "name": "Job offers",
  "plan": "",
  "what": "Jobs EasyLink has offered you.",
  "steps": [
   "Read the area, system, payout and deadline",
   "Accept, or decline with a reason"
  ],
  "tip": "You need approval and three current documents to be offered work."
 },
 {
  "key": "jobs",
  "group": "EasyLink Jobs",
  "name": "My jobs",
  "plan": "",
  "what": "Jobs you have accepted.",
  "steps": [
   "Open a job to see what it is waiting on"
  ],
  "tip": "A nominated lead that isn’t sold yet is in Leads, not here."
 },
 {
  "key": "handover",
  "group": "EasyLink Jobs",
  "name": "Handover packs",
  "plan": "",
  "what": "What’s in each pack and what needs fixing.",
  "steps": [
   "Open a job",
   "Fix anything missing",
   "Share the pack from the customer’s Install tab"
  ],
  "tip": "The certificate must be signed by a licensed electrician."
 },
 {
  "key": "payouts",
  "group": "EasyLink Jobs",
  "name": "Payouts & RCTIs",
  "plan": "",
  "what": "What EasyLink has paid you and what is waiting.",
  "steps": [
   "Owner: add the ABN, answer the GST question and accept the agreement",
   "View or print each RCTI"
  ],
  "tip": "You don’t send EasyLink an invoice."
 },
 {
  "key": "transactions",
  "group": "EasyLink Jobs",
  "name": "Transactions & audit",
  "plan": "",
  "what": "Every payment, refund and payout on your jobs.",
  "steps": [
   "Filter the list",
   "Export CSV for your accountant"
  ],
  "tip": "Entries can’t be edited."
 },
 {
  "key": "areas",
  "group": "Installer Account",
  "name": "Service areas",
  "plan": "",
  "what": "Where you work, how far you travel and how much you can take.",
  "steps": [
   "Add suburbs and postcodes",
   "Set base, job types, weekly capacity and time off"
  ],
  "tip": "Battery jobs need a battery endorsement saved in Crew."
 },
 {
  "key": "activity",
  "group": "Installer Account",
  "name": "Activity log",
  "plan": "",
  "what": "Who did what on your jobs.",
  "steps": [
   "Scan for the customer or document"
  ],
  "tip": "Shows your team, the AI and the system."
 },
 {
  "key": "docs",
  "group": "Installer Account",
  "name": "Documents & profile",
  "plan": "",
  "what": "Business details, insurance and agreements.",
  "steps": [
   "Upload each document with its expiry date",
   "Replace it before it expires"
  ],
  "tip": "Needed for offers: public liability, workers compensation and contractor licence. A glowing Needs attention notice stays on Today until they are current. Anyone in the team can upload them."
 },
 {
  "key": "reviews",
  "group": "Installer Account",
  "name": "Reviews",
  "plan": "",
  "what": "Customer reviews of your work.",
  "steps": [
   "Read new reviews and follow up problems"
  ],
  "tip": "EasyLink asks each customer 7 days after their system goes live."
 },
 {
  "key": "projects",
  "group": "Design & Sizing",
  "name": "Solar designer · SLD",
  "plan": "pro",
  "what": "Design a system with roof, equipment and wiring diagram.",
  "steps": [
   "Pick a customer",
   "Press New design",
   "Place panels and choose equipment",
   "Save"
  ],
  "tip": "It saves to the customer’s record, ready to quote."
 },
 {
  "key": "pricing",
  "group": "Design & Sizing",
  "name": "Pricing engine",
  "plan": "",
  "what": "Price any system on the live rules.",
  "steps": [
   "Choose the equipment and roof details",
   "Read the price, margin and STCs"
  ],
  "tip": "Use it to test a price before quoting."
 },
 {
  "key": "rates",
  "group": "Design & Sizing",
  "name": "My rates & margin",
  "plan": "",
  "what": "Your install rates and margin on top of trade prices.",
  "steps": [
   "Owner: enter rates and margin",
   "Press Save rates"
  ],
  "tip": "New quotes use them. Quotes already sent don’t change."
 },
 {
  "key": "partnersite",
  "group": "Design & Sizing",
  "name": "Designer on my website",
  "plan": "pro",
  "what": "The EasyLink designer on your own website.",
  "steps": [
   "Press Set up my partner site",
   "Add name, colours and web address",
   "Paste the snippet into your site"
  ],
  "tip": "Leads from it are protected as yours for 90 days."
 },
 {
  "key": "cc",
  "group": "Communication",
  "name": "Contact Centre",
  "plan": "elite",
  "what": "Calls with recordings, transcripts and summaries.",
  "steps": [
   "Open a call to read its summary",
   "Use the phone to call back"
  ],
  "tip": "Needs your business phone number first. Calling hours are enforced."
 },
 {
  "key": "lists",
  "group": "Communication",
  "name": "Contact lists",
  "plan": "elite",
  "what": "Upload contacts and call them from one list.",
  "steps": [
   "Upload the spreadsheet",
   "Match its columns",
   "Start the calling queue"
  ],
  "tip": "Only upload people you are allowed to contact."
 },
 {
  "key": "cinbox",
  "group": "Communication",
  "name": "Inbox · all channels",
  "plan": "elite",
  "what": "Every customer conversation in one place.",
  "steps": [
   "Filter by channel",
   "Open and reply"
  ],
  "tip": "WhatsApp allows replies only within 24 hours of the customer’s last message."
 },
 {
  "key": "email",
  "group": "Communication",
  "name": "Email",
  "plan": "elite",
  "what": "Your business mailbox inside the portal.",
  "steps": [
   "Connect the mailbox",
   "Read and reply on the right customer"
  ],
  "tip": "One-click Outlook and Gmail sign-in was not set up at the last check."
 },
 {
  "key": "campaigns",
  "group": "Communication",
  "name": "Campaigns & lists",
  "plan": "elite",
  "what": "Email or text your own leads.",
  "steps": [
   "Press New campaign",
   "Choose email or SMS and who gets it",
   "Save a draft and check it",
   "Send"
  ],
  "tip": "Consent is checked and an unsubscribe link added. Customer SMS was still limited at the last check, so use email."
 },
 {
  "key": "ai",
  "group": "Communication",
  "name": "AI agents & numbers",
  "plan": "elite",
  "what": "Your business number and the AI that can answer it.",
  "steps": [
   "Owner: ask EasyLink for a number",
   "Give a team member a phone login"
  ],
  "tip": "EasyLink approves each number and has not yet switched on AI answering for installers."
 },
 {
  "key": "plan",
  "group": "Account",
  "name": "Membership & plan",
  "plan": "",
  "what": "Your plan, cost and usage.",
  "steps": [
   "Compare plans",
   "Choose one and go to checkout"
  ],
  "tip": "To change or cancel later, contact EasyLink."
 },
 {
  "key": "compat",
  "group": "Account",
  "name": "How accounts connect",
  "plan": "",
  "what": "Who shares each job record and who can do what.",
  "steps": [
   "Read it once when you start"
  ],
  "tip": "Useful for explaining the customer’s view to your team."
 }
];

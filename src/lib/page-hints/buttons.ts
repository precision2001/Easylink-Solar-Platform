/**
 * Tooltip text for buttons, by the button's words (lower case, counts and numbers removed) or, for a button
 * with only an icon, by its label in square brackets. `*_GREYED` says why a greyed-out button can't be
 * pressed yet; it's used only while the button is greyed out. Filters, tabs, record rows and obvious
 * controls (Close, Back, Next) have no entry.
 */

const IRREVERSIBLE = "This can't be undone.";

export const OPS_BUTTONS: Record<string, string> = {
  // Ops dock and header
  "💬 chats": "Website and WhatsApp chats waiting for a reply. Red means someone is waiting now.",
  "⚠ action needed": "Everything waiting on EasyLink staff, most urgent first, each linked to where you deal with it.",
  "[search]": "Search this page.",
  "log out": "Sign out of the portal on this device.",

  // Admin
  approve: "Approve this request. The person is told, and the account or document becomes active.",
  reject: "Turn down this request. You'll be asked for a reason, which the person sees.",
  "send reminder": "Email the person a reminder about what's still needed.",
  "extend days": "Keep this listing open for longer before it ends.",
  "view as": "Open the portal as this person sees it, to check what they see. Read only; nothing you see is changed.",
  "view as customer": "Open the customer portal as this customer sees it. Read only.",
  "send password link": "Email the customer a link to set a new password. Their current password stops working once they use it.",
  "turn login off": "Stop this person signing in. Their records stay; you can turn it back on later.",
  "download their data": "Download everything EasyLink holds about this person, for a privacy request.",
  review: "Open this application or account to check its details and documents.",
  suspend: "Suspend this account. They can't use the portal or get new jobs until it's made active again.",
  "change plan": "Move this installer to another membership plan. The new plan's features apply straight away.",
  "save standard": "Save your changes to the Standard plan.",
  "save pro": "Save your changes to the Pro plan.",
  "save elite": "Save your changes to the Elite plan.",
  "new promotion code": "Create a code installers can use at checkout for a discount or free period.",
  pause: "Pause this code so nobody can use it. Codes already used keep their benefit.",
  "save settings": "Save platform settings. They apply to everyone straight away.",
  "create phone login": "Give this staff member a phone sign-in so they can take and make calls.",
  deactivate: "Stop this staff member signing in. Their history stays.",
  "send invite": "Email an invitation to join EasyLink staff. They set their own password when they accept.",

  // AI
  "set all agents to recommend-only": "Make every AI agent suggest only: nothing happens until a person approves it. Applies everywhere straight away.",
  "build screen": "Have the AI build a screen from your request, such as a list or table you need.",
  "rebuild now": "Rebuild the call insights from all reviewed calls now, instead of waiting for the next automatic update.",
  promote: "Let this AI action act on its own, without waiting for a person. Only do this when its tests have passed.",
  "step back": "Make this AI action wait for a person again before it acts.",
  "approve and send": "Approve the AI's message and send it to the customer now.",
  "take over this journey": "Handle this customer yourself. The AI stops acting on them until you hand back.",
  "✦ ai: place all cards": "Let the AI put each card in the stage it thinks fits. Check the result afterwards.",

  // Booking link and calls
  "copy link": "Copy the booking link to paste into an email, SMS or website.",
  "save changes": "Save your changes.",
  "review new calls": "Score the calls that haven't been reviewed yet.",
  "new campaign": "Start a new email or SMS campaign. You choose who gets it and check it before it's sent.",
  "upload a contact list": "Upload a spreadsheet of contacts to call or message.",
  "import a list": "Import contacts from a file into the calling database.",
  "add contact": "Add one contact by hand.",
  "start calling queue": "Start calling the people in this list one after another in the dialer.",
  "show phone": "Show the phone keypad.",
  "stop calling this number": "Add this number to Do not call. Nobody, including the AI, can call it after this.",

  // Email
  compose: "Write a new email.",
  "change servers": "Change the mail server details used to connect this mailbox.",
  "connect mailbox": "Connect this mailbox so its emails file onto the right customer and job.",

  // Equipment
  "import now": "Download the latest CEC approved lists now, instead of waiting for the weekly import.",
  "set cec model": "Link this price book item to its CEC model number, so quotes using it are checked against the approved list.",

  // Fleet, handover and payouts
  "send offer to customer": "Send this offer to the customer. They get it by email.",
  "edit first": "Change the wording before it's sent.",
  "open the drafts": "Open the drafts waiting for you.",
  dismiss: "Hide this. It doesn't change anything else.",
  "approve pack": "Approve this handover pack. It's shared with the customer in their portal.",
  "send back to installer": "Return this pack to the installer with a note on what to fix.",
  "approve rctis": "Approve the RCTIs for this payout run so the payouts can be released.",
  "pause all dispatch": "Stop telling batteries to charge or discharge, for every site, until you resume.",
  "pause and check": "Pause this site's dispatch while you check it.",
  undo: "Undo your last change.",

  // Invoices, orders and payments
  "create invoice": "Make a new invoice. It's saved as a draft until you send it.",
  "add to cart": "Add this item to the order.",
  "[mark invoice as paid]": "Mark this invoice as paid.",
  "[view invoice]": "Open this invoice.",
  "[delete invoice]": `Delete this invoice. ${IRREVERSIBLE}`,
  "[send invoice]": "Email this invoice to the customer.",

  // Price book and products
  "add panel": "Add a panel to the price book draft.",
  "add inverter": "Add an inverter to the price book draft.",
  "add battery": "Add a battery to the price book draft.",
  "add ev charger": "Add an EV charger to the price book draft.",
  "add extra": "Add an extra cost, such as a tile roof or switchboard upgrade, to the price book draft.",
  remove: "Remove this item from the draft. Nothing changes for quotes until you publish.",
  "publish price book": "Make your draft live. New quotes use it straight away; quotes already sent don't change.",
  "discard draft": "Throw away your unpublished changes and go back to the live price book.",
  "add product": "Add a product to the catalogue.",

  // Quotes, leads and sales
  "quotes new quote": "Start a new quote for this lead.",
  "try again": "Load this again.",
  "[more actions]": "More things you can do with this lead.",
  csv: "Download this as a spreadsheet (CSV).",
  pdf: "Download this as a PDF.",
  "email follow-up": "Email this lead a follow-up.",
  "open callback": "Open this call back to make the call.",
  "new lead": "Add a new lead by hand.",
  "design the roof": "Design panels on this roof from aerial imagery.",
  "copy booking link": "Copy this customer's own booking link. Bookings made with it file onto their record.",
};

export const OPS_GREYED: Record<string, string> = {
  "create phone login": "Fill in first name, last name, a username (3 or more letters, numbers, dots, dashes) and a valid email first.",
  "connect mailbox": "Enter the email address and password first.",
  "outlook sign-in not set up yet": "Outlook sign-in needs EasyLink's Microsoft app registration first (not set up yet).",
  "gmail sign-in not set up yet": "Gmail sign-in needs EasyLink's Google app registration first (not set up yet).",
  "build screen": "Type what you want the screen to show (at least 5 characters). Also greyed out while the AI platform can't be reached.",
  "save changes": "Nothing has changed yet.",
  "publish price book": "Nothing to publish: the draft has no changes, or the live price book hasn't loaded.",
  "discard draft": "There are no unpublished changes to throw away.",
  "[call]": "Choose someone to call first.",
  call: "Choose someone to call first.",
  done: "Finish the required details first.",
};

export const INSTALLER_BUTTONS: Record<string, string> = {
  "[cart]": "Your equipment order. Open it to check out.",
  "[notifications]": "Your notifications. A number means there's something new.",
  later: "Hide this setup list for now. You can finish setting up later.",
  "save business details": "Save your business details. Customers and EasyLink see the new details straight away.",
  "add to team": "Invite this person to your team. They get an email to set their password.",
  "add document": "Upload a document, such as insurance or a licence, with its expiry date.",
  edit: "Change these details.",
  refresh: "Load the latest list.",
  "save rates": "Save your rates and margin. New quotes use them; quotes already sent don't change.",
  "new partner site": "Set up the EasyLink designer for your own website.",
  "set up my partner site": "Set up the EasyLink designer for your own website. Leads from it are protected as yours for 90 days.",
  "yes, registered": "Tell EasyLink your business is registered for GST, so your RCTIs include GST.",
  "not registered": "Tell EasyLink your business isn't registered for GST, so your RCTIs don't include GST.",
  "accept the rcti agreement": "Agree that EasyLink issues the tax invoice (RCTI) for each payout, so you don't send invoices. Only the business owner can accept.",
  "+ new deal": "Add a new deal by hand.",
  "new appointment": "Add an appointment to your calendar.",
  "+ add a crew": "Add a crew with its own base and travel distance.",
  "save changes": "Save your changes.",
  ask: "Ask the AI about this job. It answers from the job record only.",
  apply: "Apply your promotion code.",
  open: "Open this to see its details.",
  csv: "Download this as a spreadsheet (CSV).",
  pdf: "Download this as a PDF.",
  "copy booking link": "Copy this customer's own booking link. Bookings made with it file onto their record.",
  "log out": "Sign out of the portal on this device.",
};

export const INSTALLER_GREYED: Record<string, string> = {
  "add to team": "Enter a name (2 or more letters) and a valid email first.",
  ask: "Type your question first.",
  apply: "Enter a promotion code first.",
  add: "Fill in the details first.",
};

export const CUSTOMER_BUTTONS: Record<string, string> = {
  "[cart]": "Your cart. Open it to check out.",
  "[notifications]": "Your notifications. A number means there's something new.",
  "log out": "Sign out on this device.",
  "compare side by side": "See your system options next to each other: equipment, price and savings.",
  "view pdf": "Open this design as a PDF.",
  "download pdf": "Save this design as a PDF.",
  facebook: "Share your design on Facebook.",
  twitter: "Share your design on X (Twitter).",
  linkedin: "Share your design on LinkedIn.",
  email: "Share your design by email.",
  "copy link": "Copy a link to your design to share.",
  "refer a friend": "Refer a friend. You both get a reward when they go solar with us.",
  "copy invite": "Copy your invite link to send to a friend.",
  "choose standard": "Choose the Standard system. You can still change your mind before you sign.",
  "choose premium": "Choose the Premium system. You can still change your mind before you sign.",
  "choose battery add-on": "Choose the battery add-on. You can still change your mind before you sign.",
  "why this size?": "How we worked out the right system size for your home.",
  "save draft": "Save what you've entered so far and come back later.",
  continue: "Go to the next step.",
  "start a conversation": "Start talking to EasyLink AI.",
  "ask about this": "Ask EasyLink AI about this work.",
  "[ask]": "Send your question.",
  edit: "Change your details.",
  "[phone calls]": "Whether we may phone you. Change it any time.",
  "[text messages]": "Whether we may text you. Change it any time.",
  "[email]": "Whether we may email you. Change it any time.",
  "[share my details with installers]": "Whether we may share your details with installers so they can quote or install. Nothing is shared without this.",
};

export const CUSTOMER_GREYED: Record<string, string> = {
  facebook: "Sharing opens once your design has a share link.",
  twitter: "Sharing opens once your design has a share link.",
  linkedin: "Sharing opens once your design has a share link.",
  email: "Sharing opens once your design has a share link.",
  "copy link": "Sharing opens once your design has a share link.",
};

/** For buttons whose words include a number or name, such as an invoice number. */
export const BUTTON_PATTERNS: Record<"ops" | "installer" | "customer", [RegExp, string][]> = {
  ops: [
    [/^\[mark invoice .* as paid\]$/, OPS_BUTTONS["[mark invoice as paid]"]!],
    [/^\[view invoice .*\]$/, OPS_BUTTONS["[view invoice]"]!],
    [/^\[delete invoice .*\]$/, OPS_BUTTONS["[delete invoice]"]!],
    [/^\[send invoice .*\]$/, OPS_BUTTONS["[send invoice]"]!],
  ],
  installer: [],
  customer: [],
};

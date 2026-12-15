import type { Metadata } from "next";
import Link from "next/link";
import { ContactLines, H3, LEGAL_CONTACT, LegalDocument, List, P } from "@/components/pages/legal/LegalDocument";

export const metadata: Metadata = {
  title: "Privacy policy | EasyLink Solar",
  description: "How EasyLink Solar collects, uses, shares and protects your personal information.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocument
      title="Privacy policy"
      updated="15 December 2026"
      intro={
        <P>
          {LEGAL_CONTACT.business} (&ldquo;EasyLink&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) designs and supplies solar, battery and related energy systems, and connects customers with licensed installers. This policy explains how we handle your personal information under the Privacy Act 1988 (Cth) and the Australian Privacy Principles.
        </P>
      }
      sections={[
        {
          id: "collect",
          title: "What we collect",
          body: (
            <List
              items={[
                "Contact details: your name, email, mobile number and address.",
                "Your home and energy: your address and roof as seen in aerial and satellite imagery, the roof layout we design, and any power bill you upload (retailer, plan, usage and tariffs).",
                "Your designs, quotes, orders and payments, including the payment method you chose. We don't store full card numbers; our payment providers do.",
                "Your project: site details, photos, documents, certificates and installation records.",
                "Conversations: messages, emails, SMS, chats with EasyLink AI, and recordings and transcripts of phone calls with us.",
                "How you use our website and portals: pages visited, buttons and links clicked, which forms you submit (the names of the fields, not the rest of what you type), errors you run into, and the device and browser you use. A postcode you type is kept with the visit, as described under Website visits and approximate location.",
                "Your calling and marketing choices: what you have agreed to, when, and any request not to be contacted.",
              ]}
            />
          ),
        },
        {
          id: "how",
          title: "How we collect it",
          body: (
            <>
              <P>Mostly from you: when you create a design or account, upload a bill, contact us, buy from us or use your portal. We also collect information from:</P>
              <List
                items={[
                  "mapping and imagery services, to see your roof;",
                  "the installer working on your job, who adds photos, documents and progress;",
                  "payment providers, who confirm your payment;",
                  "the people who referred you, if you were referred;",
                  "contact lists we obtain from other organisations, where the people on them have agreed to be contacted.",
                ]}
              />
              <P>
                Our website and portals also record how they are used: page views, clicks on buttons and links, form submissions (field names only) and errors, linked to a visitor cookie and, once you sign in or save a design, to your record. This is not recorded if your browser sends a Do Not Track or Global Privacy Control signal. A postcode you type, and an approximate place taken from the network address, are described under Website visits and approximate location. A website analytics service separately records how pages are used; see our{" "}
                <Link href="/cookies" className="font-semibold text-sky-700 underline">
                  cookie policy
                </Link>
                .
              </P>
            </>
          ),
        },
        {
          id: "visits",
          title: "Website visits and approximate location",
          body: (
            <>
              <P>
                When you browse the public website, and your browser is not sending a Do Not Track or Global Privacy Control signal, we record the page, where you came from (the previous site, and a short campaign source when the link has one) and a coarse device type such as phone or desktop.
              </P>
              <P>
                We do not keep your network address. Before anything is stored, that address is turned into a salted hash. We keep a hash of the full address and a separate hash of the part that groups devices on the same home connection. The salt is a secret we hold. Changing it makes older hashes useless. The hash cannot be turned back into the address, and we do not share it with anyone so they can identify you. We do not buy a name, email or street address, and we do not attach one to a network address.
              </P>
              <P>
                At the time of the visit we may read an offline location database and keep only a coarse place: suburb, postcode and state, and a label for the kind of network (home, mobile, VPN or data centre). DB-IP City Lite, the database we use, has a city, a state and a city-centre coordinate, and no postcode of its own. When the visit is in Australia, the postcode is the postal area around that city centre. It is not your street or household, and it is not used to identify you. A visit outside Australia, or one that falls in no postal area, has no postcode from this lookup. If you type a postcode, or one is already saved on a lead or design this visit is linked to, we keep that instead. A postcode from the network location never replaces one you provided. It stays on that anonymous visit.
              </P>
              <P>
                We keep these records, including the hash, for 90 days and then delete them. The short-lived view of who is on the site is dropped after a few minutes. If the location database is not set up, the visit is still hashed and no suburb is stored.
              </P>
              <P>We use this to:</P>
              <List
                items={[
                  "show local information on the website, such as nearby installs, the installer who covers the suburb, and whether rebates are in use there;",
                  "connect browsing from before an enquiry to your lead, once you enquire or sign in, and only where you agreed to that browsing being remembered;",
                  "notice when a second device on the same home network opens a quote, or when a quote is opened from a different suburb;",
                  "leave visits from a VPN, a data centre, our staff or a competitor network out of the buying score, and flag an enquiry that arrives that way;",
                  "suggest a time of day you are usually on the site;",
                  "notice when several homes in one suburb are looking, so a local offer can be considered. EasyLink Operations sees these alerts with a name when the visit is already linked to a lead. An installer who covers the suburb, and is not assigned to that lead, sees only an anonymous line, such as “3 homes in Castle Hill viewing battery quotes”, with no name, phone, email or quote. The installer assigned to the lead can see the lead’s name with the alert. Alerts that repeat are combined, and they are limited in how often they are sent.",
                ]}
              />
              <P>
                On commercial and strata pages only, a connection that is not a home or mobile network may be checked against a business directory. That check is for the company, not a person. A home or mobile connection is never sent to that directory. What we keep is the company name, its website and its industry, plus the same salted hash, not the network address.
              </P>
              <H3>Data sources</H3>
              <P>
                IP Geolocation by{" "}
                <a href="https://db-ip.com" className="font-semibold text-sky-700 underline" rel="noopener noreferrer" target="_blank">
                  DB-IP
                </a>
                .
              </P>
              <P>
                Postcode boundaries:{" "}
                <a
                  href="https://www.abs.gov.au/statistics/standards/australian-statistical-geography-standard-asgs/edition-3-july-2021-june-2026/access-and-downloads/digital-boundary-files"
                  className="font-semibold text-sky-700 underline"
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Australian Bureau of Statistics, ASGS Edition 3 — Postal Areas 2021
                </a>
                , licensed under{" "}
                <a href="https://creativecommons.org/licenses/by/4.0/" className="font-semibold text-sky-700 underline" rel="noopener noreferrer" target="_blank">
                  CC BY 4.0
                </a>
                .
              </P>
            </>
          ),
        },
        {
          id: "use",
          title: "How we use it",
          body: (
            <List
              items={[
                "To design your system, prepare quotes and work out the rebates you may be eligible for.",
                "To supply products, arrange installation, apply for network approval and claim rebates on your behalf where you ask us to.",
                "To take payments, send receipts and keep records.",
                "To contact you about your design, quote, project, warranty and servicing by email, SMS and phone.",
                "To answer your questions, including through EasyLink AI.",
                "To improve our website, design tools and service, and to keep them secure.",
                "To send you marketing, only where you have agreed. You can opt out at any time using the unsubscribe link or by contacting us.",
              ]}
            />
          ),
        },
        {
          id: "ai",
          title: "AI and automated decisions",
          body: (
            <>
              <P>
                EasyLink uses artificial intelligence and other computer programs across our website, portals and phone line. This section explains what they do, what information they use and which decisions they make or help make. You can always ask to speak to a person, and you can ask a person to review any outcome below.
              </P>
              <H3>Where we use AI</H3>
              <List
                items={[
                  <><b>Roof and system design.</b> When you enter an address, our design tool reads satellite and street imagery of the roof, with an AI model and mapping data, to find the roof faces and lay out panels. It uses your address and the imagery of your property.</>,
                  <><b>Bills and savings.</b> If you upload a power bill, a program reads your retailer, plan, usage and tariffs to size a system and estimate savings.</>,
                  <><b>Prices, quotes and rebates.</b> Our pricing system works out indicative prices, the system options you are shown, and the rebates and certificates (such as STCs and battery rebates) that appear to apply. It uses your address, design, chosen products and payment method.</>,
                  <><b>EasyLink AI on the phone, in chat and in your portal.</b> EasyLink AI may answer calls and messages, answer questions, take your enquiry, give indicative price ranges, book or move a site visit, arrange a call back and log a service issue. It uses what you tell it and your record with us (contact details, enquiry, job stage and bookings). It tells you it is an AI and that calls are recorded.</>,
                  <><b>Call recording and analysis.</b> Calls are recorded and transcribed. Programs summarise each call, sort it by topic (for example new enquiry, battery interest, price question, complaint or safety issue), assess sentiment and suggest the next step for our team. Card, bank and identity numbers are redacted from transcripts.</>,
                  <><b>Records, photos and documents.</b> AI summarises your project record, labels photos and documents, and may ask for anything missing.</>,
                  <><b>Activity on our website and portals.</b> We record interaction events (see &ldquo;How we collect it&rdquo;) so our team and our AI can follow up at a useful time and so we can find and fix problems.</>,
                ]}
              />
              <H3>Decisions made by computer programs alone</H3>
              <List
                items={[
                  "The roof layout, system options, indicative prices and estimated savings and rebates shown to you in the design platform, and indicative price ranges given by EasyLink AI. These are estimates. A final quote is confirmed by a person.",
                  "Site visit, call back and service bookings made by EasyLink AI, and which installer or staff member they are given to, under rules our team sets.",
                  "Whether and when we may phone you: our systems check the Do Not Call Register, your consent, any request not to be called, and permitted calling hours for your location before a call is placed.",
                  "Routing of calls and messages to the right team, and urgent alerts to staff when a call mentions a complaint or a safety issue.",
                  "Reminders about designs, quotes, appointments and payments, sent by email or SMS.",
                ]}
              />
              <H3>Decisions a program helps a person make</H3>
              <List
                items={[
                  "Your final quote: our pricing system prepares it, and our staff or your installer can review and change it.",
                  "Which rebates and certificates are claimed for your system.",
                  "How and when our team follows up your enquiry, using call summaries, topics and suggested next steps.",
                  "Which installer is offered your job. EasyLink decides, and may use a program to suggest a match based on your location, the system and installer availability.",
                ]}
              />
              <P>
                The personal information these programs use is: your contact details; your address, roof imagery and design; your bill and energy use; your quotes, orders, payments and job records; your calls, messages and their transcripts; your activity on our website and portals; and your contact and marketing choices. We do not use AI to decide whether to give you credit; if you choose a buy now, pay later provider, it makes its own assessment.
              </P>
              <P>
                We keep a record of what our AI decided and why, so a person can check it. We keep sales call recordings for 12 months, and recordings connected to a contract for 7 years.
              </P>
            </>
          ),
        },
        {
          id: "share",
          title: "Who we share it with",
          body: (
            <>
              <P>
                We never sell lists of customers, and we never pass your details to an installer you haven&apos;t chosen or approved. We share your personal information only as
                needed to provide our service:
              </P>
              <List
                items={[
                  "the installer and licensed electricians assigned to your job, to quote, install and service your system;",
                  "the installer whose Ready Deal you buy, or the partner installer you approve under Ready Sites (see below);",
                  "your electricity network, for connection and export approval;",
                  "rebate agents and government bodies, to claim rebates and certificates you are eligible for;",
                  "payment and buy now, pay later providers, to process payments;",
                  "service providers who host and run our systems, send messages and calls, provide maps and imagery, provide AI services and measure how our website is used;",
                  "anyone you ask us to share it with, or where the law requires.",
                ]}
              />
              <P>Our service providers may only use your information to provide their services to us.</P>
            </>
          ),
        },
        {
          id: "marketplace",
          title: "Ready Deals and Ready Sites",
          body: (
            <>
              <P>
                <strong>Ready Deals.</strong> When you buy an installer&apos;s Ready Deal, we share your name, contact details, address, the answers you gave at checkout and
                any energy bill you upload with that installer only, so they can check your site, install your system and provide warranty and after-sales service. We
                show you the installer&apos;s business name, ABN and accreditation number before you pay. News and offers from the installer, and from us, are each
                optional and asked for separately; you can buy without agreeing to either.
              </P>
              <P>
                <strong>Ready Sites.</strong> Sometimes the installer handling your job can&apos;t complete it in time, or EasyLink arranges your installation through a
                partner installer. Before anything about you is offered to another installer, we text and email you a link to approve or decline, showing what stays
                the same (your system and price) and what would be shared. Until you approve, installers see only your suburb and system size. When you approve, your
                details go to one accredited installer, who takes the job and pays EasyLink a fee for it. If you decline or don&apos;t answer within 5 business days,
                nothing is shared. Where you agreed in writing when accepting an EasyLink quote, we keep a record of that agreement instead.
              </P>
              <P>
                Every installer on our marketplace is checked by EasyLink first: their ABN, electrical contractor licence, SAA accreditation and public liability
                insurance. An installer who receives your details may use them only for your job, and keeps the records the law requires (such as your contract,
                compliance certificate and STC paperwork). The installer who passed your job on no longer has access to it and isn&apos;t told who took it.
              </P>
            </>
          ),
        },
        {
          id: "referrals",
          title: "Referrals and sharing",
          body: (
            <>
              <P>
                If you invite someone by entering their name and email, we use those details to send them your invitation and to record the referral. Please only invite people who would expect to hear from you. If someone uses your referral link or code, we record that they came from you.
              </P>
              <P>
                Your portal shows the name and email of the people you referred and whether each referral has gone ahead, so that a reward can be paid. If you were referred, the person who referred you can see that. We collect everything else about a referred person from them directly, when they use our website.
              </P>
              <P>
                When we send your design to you by email or SMS at your request, the message includes your address and system details, so take care who you forward it to.
              </P>
            </>
          ),
        },
        {
          id: "overseas",
          title: "Where your information is stored",
          body: (
            <>
              <P>
                Our website, portals, database, call recordings and phone system are hosted in Australia with a cloud hosting provider. The AI models that read roofs and bills, summarise records and run EasyLink AI on our phone line also run in Australia.
              </P>
              <P>Some service providers may store or process information outside Australia, mainly in the United States:</P>
              <List
                items={[
                  "the AI service behind the question-and-answer chat on our website (the questions you type);",
                  "calling and transcription services, for calls made by our team;",
                  "mapping and imagery services, for maps, address lookup and roof imagery (your address and location on the map), and a sign-in service if you choose to sign in with it;",
                  "a website analytics service;",
                  "an email delivery service;",
                  "payment and buy now, pay later providers.",
                ]}
              />
              <P>We choose providers with appropriate security and privacy commitments, and they may only use your information to provide their services to us.</P>
            </>
          ),
        },
        {
          id: "security",
          title: "Keeping it safe",
          body: (
            <P>
              We use access controls, encryption in transit, secure hosting and staff training to protect your information. We keep it only as long as we need it for the purposes above or as the law requires (for example, tax and warranty records), then delete or de-identify it.
            </P>
          ),
        },
        {
          id: "access",
          title: "Access, correction and deletion",
          body: (
            <>
              <P>
                You can ask for a copy of the information we hold about you, ask us to correct it, ask us to change who can see it, or ask us to delete it. Customers can do this from{" "}
                <Link href="/customers/privacy" className="font-semibold text-sky-700 underline">
                  My data and consent
                </Link>{" "}
                in the customer portal, or by contacting us. We respond within 30 days. If we can&apos;t do what you ask, for example because we must keep records by law, we&apos;ll tell you why.
              </P>
            </>
          ),
        },
        {
          id: "complaints",
          title: "Questions and complaints",
          body: (
            <>
              <P>Contact us first and we&apos;ll try to resolve your concern quickly:</P>
              <ContactLines />
              <P>
                If you&apos;re not satisfied with our response, you can contact the Office of the Australian Information Commissioner at{" "}
                <a href="https://www.oaic.gov.au" className="font-semibold text-sky-700 underline" rel="noopener noreferrer" target="_blank">
                  oaic.gov.au
                </a>{" "}
                or 1300 363 992.
              </P>
            </>
          ),
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: <P>We may update this policy from time to time. The latest version is always on this page, with the date it was last updated.</P>,
        },
      ]}
    />
  );
}

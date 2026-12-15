import type { Metadata } from "next";
import { MasterInbox } from "@/components/master-dashboard/MasterInbox";
import { WebChatOps } from "@/components/master-dashboard/WebChatOps";

export const metadata: Metadata = {
  title: "Inbox | EasyLink",
  description: "Customers, installers and partners — every channel in one place.",
};

export default function MasterInboxPage() {
  return (
    <>
      <WebChatOps />
      <MasterInbox />
    </>
  );
}

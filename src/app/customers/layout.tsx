import { CustomerPortalProviders } from "@/components/providers/CustomerPortalProviders";
import { PortalFrame } from "@/components/customer/home3d/PortalFrame";

// Server Component on purpose: everything that needs the browser lives in
// CustomerPortalProviders (session, notifications) and PortalFrame (the 3D
// home, menu and header). PortalFrame leaves the public /customers page and
// sign in as they are.
export default function CustomersLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <CustomerPortalProviders>
      <div className="min-h-screen font-dm-sans antialiased">
        <PortalFrame>{children}</PortalFrame>
      </div>
    </CustomerPortalProviders>
  );
}

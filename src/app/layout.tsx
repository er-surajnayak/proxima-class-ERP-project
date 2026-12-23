import type { Metadata } from "next";
import { PortalProvider } from "@/components/PortalContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "Parents Portal | Proxima Class ERP (IBM Carbon + FastAPI)",
  description:
    "Monitor your ward's internal assessment marks, examination results, academic progress, alerts, and PDF transcripts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <PortalProvider>{children}</PortalProvider>
      </body>
    </html>
  );
}

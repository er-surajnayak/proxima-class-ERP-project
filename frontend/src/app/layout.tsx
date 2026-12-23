import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@carbon/styles/css/styles.min.css";
import "./globals.css";
import "@carbon/styles/css/styles.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Proxima Class ERP",
  description: "Unified portal for teachers, students, and parents.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f4f4f4] text-[#161616]">
        {children}
      </body>
    </html>
  );
}

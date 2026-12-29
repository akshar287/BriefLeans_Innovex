import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefLens — Turn Vague Requests Into Clear Project Briefs",
  description:
    "Paste a client request and instantly separate confirmed requirements, unclear wording, missing decisions, and conflicts with exact source quotes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.className}>
      <body className="min-h-screen bg-[#f6f7f8] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}

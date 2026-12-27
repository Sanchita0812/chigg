import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Twiggy Genie · AI Food Ordering over MCP",
  description:
    "Order food safely in natural language or Hinglish across 6 Indian cities. Powered by Twiggy Commerce API, Streamable HTTP MCP server, and hard code-level guardrails.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased bg-[#FAF8F5] text-[#1C1917] selection:bg-[#FC5C2E]/20">
        {children}
      </body>
    </html>
  );
}

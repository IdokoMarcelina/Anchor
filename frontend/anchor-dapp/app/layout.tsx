import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: "Anchor | Smart Liquidity Protection",
  description: "AI-powered Uniswap v4 concentrated liquidity protection system with Reactive Network automation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}


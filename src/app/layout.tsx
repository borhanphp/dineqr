import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DineQR BD — Smart Restaurant Table QR Ordering & Payment System",
  description:
    "Scan table QR code to browse menu, order multi-round meals directly to the kitchen, call waiter, and pay seamlessly via bKash, Nagad, Bangla QR, Card, or Cash.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-amber-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}


import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Origamoo — Fold beyond paper",
    template: "%s | Origamoo",
  },
  description:
    "A serene 3D origami studio for free folding and guided paper craft lessons.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "QuickOps — Ops Queue",
    description: "Operational request triage and deterministic assignment queue.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body className="min-h-screen antialiased">{children}</body>
        </html>
    );
}
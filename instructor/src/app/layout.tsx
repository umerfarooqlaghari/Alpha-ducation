import type { Metadata } from "next";
import { Hanken_Grotesk } from "next/font/google";
import { ConfirmNotice } from "@/components/confirm-notice";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Suspense } from "react";
import "./globals.css";

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Edlumio for instructors",
    template: "%s | Edlumio for instructors",
  },
  description: "Make courses and teach your classes on Edlumio.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hanken.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <Suspense>
          <ConfirmNotice />
        </Suspense>
        <main className="flex flex-1 flex-col">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

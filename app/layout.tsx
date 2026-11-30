import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saurashtra Circle — Your city, closer",
  description: "A friendly home for Rajkot communities, local events, and the Marwadi University campus.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

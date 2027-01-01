import type { ReactNode } from "react";
import "./base.css";
const title = "Alumnx Compass · Career explorer";
const description =
  "Explore cited training guides and compare fictional jobs against your resume, entirely in your browser. Independent portfolio prototype by Gaurav Singh.";
export const metadata = {
  title,
  description,
  openGraph: { title, description, type: "website" },
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

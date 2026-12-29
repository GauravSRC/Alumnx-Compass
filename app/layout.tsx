import type { ReactNode } from "react";
export const metadata = {
  title: "Alumnx Compass",
  description: "Explore training, career paths and job matches with evidence.",
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from "next";
import Script from "next/script";
import { AppFooter } from "@/components/AppFooter";
import "./globals.css";

export const metadata: Metadata = {
  title: "LLM Council Starter",
  description: "Open-source starter for multi-model prompt refinement, execution, review, and synthesis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeScript = `
    (() => {
      const theme = localStorage.getItem("llm-council-theme") === "light" ? "light" : "dark";
      document.documentElement.dataset.theme = theme;
    })();
  `;

  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <Script
          dangerouslySetInnerHTML={{ __html: themeScript }}
          id="theme-init"
          strategy="beforeInteractive"
        />
      </head>
      <body>
        <div className="page-frame">{children}</div>
        <AppFooter />
      </body>
    </html>
  );
}

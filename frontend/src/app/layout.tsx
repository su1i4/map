import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SessionProvider } from "@/entities/session";
import { IntlRoot } from "@/i18n/intl-root";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: t("siteTitle"), template: "%s · ChessPath" },
    description: t("siteDescription"),
  };
}

export const viewport: Viewport = {
  themeColor: "#f6f3ea",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        {/* Язык берётся из cookie запроса, поэтому содержимое рендерится на каждый запрос */}
        <Suspense fallback={null}>
          <IntlRoot>
            <SessionProvider>{children}</SessionProvider>
          </IntlRoot>
        </Suspense>
      </body>
    </html>
  );
}

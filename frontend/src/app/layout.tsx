import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { SessionProvider } from "@/entities/session";

export const metadata: Metadata = {
  title: {
    default: "ChessPath — шахматы с нуля до продвинутого уровня",
    template: "%s · ChessPath",
  },
  description:
    "Уроки, тактические задачи, игра и анализ с движком. Учитесь шахматам шаг за шагом.",
};

export const viewport: Viewport = {
  themeColor: "#f6f3ea",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}

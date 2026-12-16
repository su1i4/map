import type { Metadata } from "next";
import { FavoritesPage } from "./favorites-page";

export const metadata: Metadata = { title: "Избранное" };

export default function Page() {
  return <FavoritesPage />;
}

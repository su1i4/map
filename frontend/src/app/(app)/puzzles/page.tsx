import type { Metadata } from "next";
import { PuzzlesHub } from "./puzzles-hub";

export const metadata: Metadata = { title: "Задачи" };

export default function Page() {
  return <PuzzlesHub />;
}

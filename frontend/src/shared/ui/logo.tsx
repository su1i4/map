import Link from "next/link";
import { cn } from "@/shared/lib/cn";

interface LogoProps {
  href?: string;
  /** light — для тёмного фона */
  tone?: "dark" | "light";
}

export function Logo({ href = "/", tone = "dark" }: LogoProps) {
  const light = tone === "light";
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-semibold",
        light ? "text-white" : "text-ink",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-9 place-items-center rounded-xl text-xl leading-none shadow-sm",
          light ? "bg-white text-brand-900" : "bg-brand-700 text-white",
        )}
      >
        ♞
      </span>
      <span className="text-lg tracking-tight">
        Chess<span className={light ? "text-gold" : "text-brand-600"}>Path</span>
      </span>
    </Link>
  );
}

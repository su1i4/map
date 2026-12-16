import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center px-4 py-20 text-center">
      <div>
        <p className="text-6xl" aria-hidden>♚</p>
        <h1 className="mt-4 text-2xl font-bold text-ink">Страница не найдена</h1>
        <p className="mt-2 text-muted">Похоже, этот ход невозможен.</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700">
          На главную
        </Link>
      </div>
    </main>
  );
}

export function FormSkeleton({ fields }: { fields: number }) {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-hidden>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-4 w-24 rounded bg-line" />
          <div className="h-11 rounded-xl bg-line/70" />
        </div>
      ))}
      <div className="mt-2 h-11 rounded-xl bg-brand-100" />
    </div>
  );
}

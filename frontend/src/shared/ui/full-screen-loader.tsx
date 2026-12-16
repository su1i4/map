import { Spinner } from "./spinner";

export function FullScreenLoader() {
  return (
    <div className="grid min-h-dvh flex-1 place-items-center text-brand-600">
      <Spinner className="size-8" />
    </div>
  );
}

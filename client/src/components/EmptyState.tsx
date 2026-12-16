export default function EmptyState({ message, href, action }: {
  message: string;
  href: string;
  action: string;
}) {
  return (
    <div className="flex min-h-60 flex-col items-center justify-center gap-4 text-center text-sm">
      <p className="text-zinc-600">{message}</p>
      <a href={href} className="rounded-xl bg-brand px-4 py-2 font-medium text-white hover:brightness-110 motion-safe:transition-transform motion-safe:duration-150 motion-safe:active:scale-[0.98]">
        {action}
      </a>
    </div>
  );
}

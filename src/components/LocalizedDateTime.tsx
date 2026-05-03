"use client";

export function LocalizedDateTime({
  value,
  className,
  dateStyle = "short",
  timeStyle = "medium",
}: {
  value: string | Date;
  className?: string;
  dateStyle?: "full" | "long" | "medium" | "short";
  timeStyle?: "full" | "long" | "medium" | "short";
}) {
  const date = value instanceof Date ? value : new Date(value);
  const formatted = new Intl.DateTimeFormat(undefined, {
    dateStyle,
    timeStyle,
  }).format(date);

  return (
    <time className={className} dateTime={date.toISOString()} suppressHydrationWarning>
      {formatted}
    </time>
  );
}

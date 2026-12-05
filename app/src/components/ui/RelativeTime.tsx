"use client";

import { useEffect, useState } from "react";
import { formatRelative } from "@/lib/format";

/** "2 hours ago". Recomputed after mount so static HTML never shows a stale time. */
export function RelativeTime({ iso }: { iso: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh the build-time value once on the client
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {formatRelative(iso, now)}
    </time>
  );
}

/** Short relative-time label, e.g. "2h ago", "9d ago". */
export function timeAgo(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/** Short stable-looking id derived from a real id, e.g. "RB-4F2A". */
export function shortId(id: string): string {
  return `RB-${id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}`;
}

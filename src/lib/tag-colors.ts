/**
 * Colors a user can give a watchlist tag. Only the dot is colored; the label stays
 * neutral so tags never compete with gain/loss colors.
 */
export const TAG_COLORS = [
  { key: "gray", label: "Gray", dot: "bg-stone-400" },
  { key: "blue", label: "Blue", dot: "bg-sky-500" },
  { key: "green", label: "Green", dot: "bg-emerald-500" },
  { key: "amber", label: "Amber", dot: "bg-amber-500" },
  { key: "orange", label: "Orange", dot: "bg-orange-500" },
  { key: "red", label: "Red", dot: "bg-rose-500" },
  { key: "purple", label: "Purple", dot: "bg-violet-500" },
  { key: "pink", label: "Pink", dot: "bg-pink-500" },
] as const;

export function getTagColor(color: string | null | undefined) {
  return TAG_COLORS.find((c) => c.key === color) ?? TAG_COLORS[0];
}

export const TAG_COLORS = [
  { key: 'gray',   label: 'Gray',   bg: 'bg-slate-100',  text: 'text-slate-700',  dot: 'bg-slate-400'  },
  { key: 'blue',   label: 'Blue',   bg: 'bg-blue-100',   text: 'text-blue-700',   dot: 'bg-blue-500'   },
  { key: 'green',  label: 'Green',  bg: 'bg-green-100',  text: 'text-green-700',  dot: 'bg-green-500'  },
  { key: 'amber',  label: 'Amber',  bg: 'bg-amber-100',  text: 'text-amber-700',  dot: 'bg-amber-500'  },
  { key: 'orange', label: 'Orange', bg: 'bg-orange-100', text: 'text-orange-700', dot: 'bg-orange-500' },
  { key: 'red',    label: 'Red',    bg: 'bg-red-100',    text: 'text-red-700',    dot: 'bg-red-500'    },
  { key: 'purple', label: 'Purple', bg: 'bg-purple-100', text: 'text-purple-700', dot: 'bg-purple-500' },
  { key: 'pink',   label: 'Pink',   bg: 'bg-pink-100',   text: 'text-pink-700',   dot: 'bg-pink-500'   },
] as const;

export type TagColorKey = typeof TAG_COLORS[number]['key'];

export function getTagColor(color: string | null | undefined) {
  return TAG_COLORS.find(c => c.key === color) ?? TAG_COLORS[0];
}

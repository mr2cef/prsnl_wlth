---
paths:
  - "src/**/*.tsx"
---

# React, Next.js und UI

Wie die App aussieht, zeigt `docs/design/reference.html`. Tokens und Bausteine: `docs/STYLE-GUIDE.md`, Werte nur in `src/app/globals.css`.

## React / Next.js

- Server Components sind Standard. `"use client"` nur für State, Effekte oder Browser-APIs, so weit unten im Baum wie möglich.
- Hooks nie bedingt aufrufen. Kein synchrones `setState` in `useEffect`. Abgeleitete Werte berechnen statt in State spiegeln.
- Jede Seite mit Datenabfragen hat ein `loading.tsx` daneben, mit den echten Titeln und Skeletons aus `src/components/page-skeletons.tsx`. Es gilt auch für alle Seiten darunter; hat die Liste andere Skeletons als ihre Unterseiten, kommt sie in eine Route-Group (`depots/(list)`). Was `loading.tsx` importiert, darf nicht aus einer `"use client"`-Datei kommen, außer Komponenten: Konstanten sind dort nur eine Referenz.
- React Hook Form: `useWatch` statt `form.watch()`.
- Async-Bestätigung im AlertDialog über einen normalen `Button`, nicht `AlertDialogAction` (Radix schließt den Dialog vor Ende des Handlers).
- Komponenten über ~250 Zeilen aufteilen: Logik nach `src/lib/`, Teile in eigene Komponenten.
- Datenzugriff aus Client-Komponenten nur über `api` aus `src/lib/api-client.ts`, kein `fetch`. Fehler kommen als `ApiError` (Meldung mit `errorMessage()`; Aktionen ohne Fehlerfeld melden per `toastError()`, nie stumm schlucken), Polling über `pollUntil()`. Laden beim Rendern über `useLoad()`, kein eigenes `useEffect` mit `api`; was der Server schon kennt, lädt die Seite und gibt es als Prop. Ein neuer Endpoint bekommt dort eine Funktion.

## Zahlen anzeigen

- Bausteine aus `docs/STYLE-GUIDE.md` → „UI building blocks“ benutzen: `PageHeader`, `SectionHeader`, `KpiGrid`, `Money`, `Percent`, `FormError`/`FormSuccess`/`FormWarning`, `Tag`, `SegmentedControl`, `Sparkline`, `gainLossClass()`, für Charts `chart-theme.tsx`. Keine kopierten Klassenlisten für diese Fälle.

- Jede Finanzzahl (Betrag, Prozent, Kennzahl, Stückzahl) bekommt die Klasse `tabular-nums`. `font-[tabular-nums]` wirkt nicht.
- Formatieren nur mit `formatCurrency()`, `formatNumber()`, `formatPercent()` aus `src/lib/format.ts` sowie `formatKpi()` und `formatYield()` aus `src/lib/format-kpi.ts`.
- Fehlende Werte als „N/A“, nie als 0 oder leer.
- Gewinn `text-gain`, Verlust `text-loss`, neutral/unbekannt `text-muted-foreground`. Grün und Rot nur für P&L (immer mit Vorzeichen) und für Erfolgs-/Fehlermeldungen (`FormSuccess`, `FormError`, `destructive`). Transaktionstypen, Rollen und Status-Tags bleiben neutral.

## Farben

- Nur Tokens (`text-brand`, `text-warn`, `bg-secondary`, …), keine Tailwind-Palettenfarben (`green-500`, `slate-…`) und keine `rgb()`-Werte. Ausnahme: die Punktfarben der Watchlist-Tags (`src/lib/tag-colors.ts`).
- Der Akzent `brand` markiert nur aktive Navigation, Fokus und die Hauptlinie im Chart. Der Primärbutton ist `default` (Vordergrundfarbe), nicht der Akzent.
- Keine Verläufe, keine farbigen Schatten. Charts: `var(--chart-1)`, nie `hsl(var(--…))` (Tokens sind oklch).

## Größen und Abstände

- Text: Seitentitel und Abschnittstitel über `PageHeader`/`SectionHeader`, KPI-Werte über `KpiGrid`, Tabellen und Fließtext `text-sm`, Labels `text-xs text-muted-foreground`. Gewichte nur `font-normal`, `font-medium`, `font-semibold`; kein `font-bold`. Ticker `font-mono`.
- Icons: `h-3 w-3` inline/Badges, `h-4 w-4` Buttons/Navigation, `h-8 w-8` Dialoge/Empty States.
- Rundung: Flächen `rounded-lg` (6 px), Inputs/Buttons `rounded-md` (4 px), Tags `rounded-sm`. Kein `rounded-full` außer für Punkte. Karten nur für Depots; KPIs und Tabellen nicht in Karten.
- Mobile first ab 375px: `sm:` Tablet (z. B. `hidden sm:table-cell`), `md:` Desktop (Seitenpadding `p-4 md:p-6`), `lg:` breite Raster.
- Abstände bevorzugt aus `gap-2/3/4`, `space-y-1.5/2/4`, `px-3/4`, `py-2/3`.

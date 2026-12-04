---
paths:
  - "src/**/*.tsx"
---

# React, Next.js und UI

Design-Tokens, Farben und Layout-Shell stehen in `docs/STYLE-GUIDE.md` und `src/app/globals.css`.

## React / Next.js

- Server Components sind Standard. `"use client"` nur für State, Effekte oder Browser-APIs, so weit unten im Baum wie möglich.
- Hooks nie bedingt aufrufen. Kein synchrones `setState` in `useEffect`. Abgeleitete Werte berechnen statt in State spiegeln.
- React Hook Form: `useWatch` statt `form.watch()`.
- Async-Bestätigung im AlertDialog über einen normalen `Button`, nicht `AlertDialogAction` (Radix schließt den Dialog vor Ende des Handlers).
- Komponenten über ~250 Zeilen aufteilen: Logik nach `src/lib/`, Teile in eigene Komponenten.
- Datenzugriff aus Client-Komponenten nur über `api` aus `src/lib/api-client.ts`, kein `fetch`. Fehler kommen als `ApiError` (Meldung mit `errorMessage()`; Aktionen ohne Fehlerfeld melden per `toastError()`, nie stumm schlucken), Polling über `pollUntil()`. Ein neuer Endpoint bekommt dort eine Funktion.

## Zahlen anzeigen

- Bausteine aus `docs/STYLE-GUIDE.md` → „UI Building Blocks“ benutzen: `PageHeader`, `SectionHeader`, `KpiGrid`, `Money`, `Percent`, `FormError`/`FormSuccess`/`FormWarning`, `gainLossClass()`. Keine kopierten Klassenlisten für diese Fälle.

- Jede Finanzzahl (Betrag, Prozent, Kennzahl, Stückzahl) bekommt die Klasse `tabular-nums`. `font-[tabular-nums]` wirkt nicht.
- Formatieren nur mit `formatCurrency()`, `formatNumber()`, `formatPercent()` aus `src/lib/format.ts` sowie `formatKpi()` und `formatYield()` aus `src/lib/format-kpi.ts`.
- Fehlende Werte als „N/A“, nie als 0 oder leer.
- Gewinn `text-green-500`, Verlust `text-red-500`, neutral/unbekannt `text-muted-foreground`.

## Größen und Abstände

- Text: KPI-Werte `text-2xl font-bold`, Abschnittstitel `text-lg font-semibold`, Tabellen und Fließtext `text-sm`, Labels `text-xs font-medium text-muted-foreground`.
- Icons: `h-3 w-3` inline/Badges, `h-4 w-4` Buttons/Navigation, `h-8 w-8` Dialoge/Empty States.
- Rundung: Cards `rounded-xl` (Card-Standard), Inputs/Buttons/Container `rounded-md`, Badges/Avatare `rounded-full`.
- Mobile first ab 375px: `sm:` Tablet (z. B. `hidden sm:table-cell`), `md:` Desktop (Seitenpadding `p-4 md:p-6`), `lg:` breite Raster.
- Abstände bevorzugt aus `gap-2/3/4`, `space-y-1.5/2/4`, `px-3/4`, `py-2/3`.

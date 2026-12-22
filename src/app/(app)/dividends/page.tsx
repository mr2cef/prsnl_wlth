import { DividendCalendarTable } from "@/components/dividend-calendar-table";
import { loadDividendRows } from "@/lib/dividends";
import { requireUser } from "@/lib/session";

export default async function DividendsPage() {
  const user = await requireUser();

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <DividendCalendarTable rows={await loadDividendRows(user.id)} />
    </div>
  );
}

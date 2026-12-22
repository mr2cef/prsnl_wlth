import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/prisma";

import { fetchAndUpsertCalendarEvents } from "../dividend-events";
import { loadQuoteSummary } from "../quote-summary";

vi.mock("@/lib/prisma", () => ({
  prisma: { stock: { upsert: vi.fn() }, dividend: { upsert: vi.fn() } },
}));
vi.mock("../quote-summary", () => ({ loadQuoteSummary: vi.fn() }));
const summary = loadQuoteSummary as unknown as ReturnType<typeof vi.fn>;
const upsert = prisma.dividend.upsert as unknown as ReturnType<typeof vi.fn>;

const exDividendDate = new Date("2027-01-15T00:00:00.000Z");

describe("fetchAndUpsertCalendarEvents", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("stores a quarter of the annual rate; London rates are already in pounds", async () => {
    summary.mockResolvedValue({
      calendarEvents: { exDividendDate },
      summaryDetail: { dividendRate: 0.4, currency: "GBp" },
    });
    await fetchAndUpsertCalendarEvents("VOD.L");
    const { create } = upsert.mock.calls[0][0];
    expect(create).toMatchObject({ ticker: "VOD.L", exDate: exDividendDate, currency: "GBP" });
    expect(create.amount.toString()).toBe("0.1");
    expect(create.payDate).toBeNull();
  });

  it.each([
    ["no answer", null],
    ["no date", { summaryDetail: { dividendRate: 1, currency: "EUR" } }],
    ["no rate", { calendarEvents: { exDividendDate }, summaryDetail: { currency: "EUR" } }],
    ["no currency", { calendarEvents: { exDividendDate }, summaryDetail: { dividendRate: 1 } }],
  ])("stores nothing with %s", async (_case, answer) => {
    summary.mockResolvedValue(answer);
    await fetchAndUpsertCalendarEvents("X");
    expect(upsert).not.toHaveBeenCalled();
  });
});

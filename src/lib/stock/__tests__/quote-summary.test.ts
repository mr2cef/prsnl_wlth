import { beforeEach, describe, expect, it, vi } from "vitest";

import { loadQuoteSummary } from "../quote-summary";
import { yahoo } from "../yahoo-client";

vi.mock("../yahoo-client", () => ({ yahoo: { quoteSummary: vi.fn() } }));
const quoteSummary = vi.mocked(yahoo.quoteSummary);

const validationError = (result: unknown) =>
  Object.assign(new Error("invalid"), { name: "FailedYahooValidationError", result });

describe("loadQuoteSummary", () => {
  beforeEach(() => {
    quoteSummary.mockReset();
  });

  it("returns data that only failed Yahoo's validation", async () => {
    const partial = { summaryDetail: { trailingPE: 12 } };
    quoteSummary.mockRejectedValue(validationError(partial));
    expect(await loadQuoteSummary("SAP.DE", ["summaryDetail"])).toEqual(partial);
  });

  it("is null for other errors and for a validation error without data", async () => {
    quoteSummary.mockRejectedValueOnce(new Error("Quote not found"));
    expect(await loadQuoteSummary("NOPE", ["summaryDetail"])).toBeNull();
    quoteSummary.mockRejectedValueOnce(validationError(undefined));
    expect(await loadQuoteSummary("NOPE", ["summaryDetail"])).toBeNull();
  });
});

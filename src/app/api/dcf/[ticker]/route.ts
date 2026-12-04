import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { prisma } from "@/lib/prisma";

const Params = z.object({ ticker: z.string().transform((s) => s.toUpperCase()) });

const rate = (min: number, max: number) => z.number().min(min).max(max).nullable().optional();
const years = z.number().int().min(1).max(20).nullable().optional();

const OverrideSchema = z.object({
  baseFcf: z.number().nullable().optional(),
  growthRate1: rate(-1, 10),
  growthRate2: rate(-1, 10),
  terminalGrowthRate: rate(-1, 1),
  discountRate: rate(0.001, 2),
  stage1Years: years,
  stage2Years: years,
});

export const PUT = apiRoute(
  { params: Params, body: OverrideSchema },
  async ({ user, params, body }) => {
    await prisma.dcfOverride.upsert({
      where: { userId_ticker: { userId: user.id, ticker: params.ticker } },
      create: { userId: user.id, ticker: params.ticker, ...body },
      update: body,
    });
    return { ok: true };
  },
);

export const DELETE = apiRoute({ params: Params }, async ({ user, params }) => {
  // deleteMany: no error if nothing is stored
  await prisma.dcfOverride.deleteMany({ where: { userId: user.id, ticker: params.ticker } });
});

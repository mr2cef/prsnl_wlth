import { apiRoute } from "@/lib/api/handler";
import { DcfOverrideSchema } from "@/lib/api/schemas";
import { TickerParams } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";

export const PUT = apiRoute(
  { params: TickerParams, body: DcfOverrideSchema },
  async ({ user, params, body }) => {
    await prisma.dcfOverride.upsert({
      where: { userId_ticker: { userId: user.id, ticker: params.ticker } },
      create: { userId: user.id, ticker: params.ticker, ...body },
      update: body,
    });
    return { ok: true };
  },
);

export const DELETE = apiRoute({ params: TickerParams }, async ({ user, params }) => {
  // deleteMany: no error if nothing is stored
  await prisma.dcfOverride.deleteMany({ where: { userId: user.id, ticker: params.ticker } });
});

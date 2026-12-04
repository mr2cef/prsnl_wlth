import { Prisma } from "@/generated/prisma/client";

import type { TxnInput } from "../holdings";

type Num = number | string;

export function trade(
  type: "BUY" | "SELL",
  ticker: string,
  qty: Num,
  price: Num,
  fees: Num = 0,
): TxnInput {
  return {
    type,
    ticker,
    quantity: new Prisma.Decimal(qty),
    price: new Prisma.Decimal(price),
    fees: new Prisma.Decimal(fees),
  };
}

export function cash(
  type: "CASH_IN" | "CASH_OUT" | "DIVIDEND",
  amount: Num,
  ticker: string | null = null,
): TxnInput {
  return {
    type,
    ticker,
    quantity: null,
    price: new Prisma.Decimal(amount),
    fees: new Prisma.Decimal(0),
  };
}

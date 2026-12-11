import { Prisma } from '@prisma/client';

export function toMoneyDecimal(amount: number | string | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(new Prisma.Decimal(amount).toFixed(2));
}

export function multiplyMoney(unitPrice: Prisma.Decimal | number | string, quantity: number): Prisma.Decimal {
  const unit = new Prisma.Decimal(unitPrice);
  return toMoneyDecimal(unit.mul(quantity));
}

export function toMoneyNumber(amount: Prisma.Decimal | number | string): number {
  return Number(new Prisma.Decimal(amount).toFixed(2));
}

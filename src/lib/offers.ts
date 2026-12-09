import { havanaToday } from "./havana";

export type OfferDiscountKind = "percent" | "fixed";

export type OfferRule = {
  id: string;
  discountKind: OfferDiscountKind;
  /** Porcentaje en bps (1000 = 10 %) o descuento fijo en centavos. */
  discountValue: number;
  pointsMultiplier: number;
  startsOn: string;
  endsOn: string;
  isActive: boolean;
};

export type ActiveOfferPrice = {
  offerId: string;
  priceCents: number;
  discountCents: number;
  pointsMultiplier: number;
  endsOn: string;
};

export function offerWindowActive(
  offer: Pick<OfferRule, "startsOn" | "endsOn" | "isActive">,
  today = havanaToday(),
) {
  if (!offer.isActive) return false;
  return offer.startsOn <= today && today <= offer.endsOn;
}

export function offerDiscountCents(
  priceCents: number,
  kind: OfferDiscountKind,
  value: number,
) {
  const price = Math.max(1, Math.round(priceCents));
  const raw = Math.max(0, Math.round(value));

  if (kind === "percent") {
    const bps = Math.min(9000, raw);
    return Math.min(price - 1, Math.round((price * bps) / 10_000));
  }

  return Math.min(price - 1, raw);
}

export function offerPriceCents(
  priceCents: number,
  kind: OfferDiscountKind,
  value: number,
) {
  const price = Math.max(1, Math.round(priceCents));
  return Math.max(1, price - offerDiscountCents(price, kind, value));
}

/** La mejor oferta activa para un producto: menor precio y, en empate, más puntos. */
export function pickBestOffer(
  priceCents: number,
  offers: OfferRule[],
  today = havanaToday(),
): ActiveOfferPrice | null {
  let best: ActiveOfferPrice | null = null;

  for (const offer of offers) {
    if (!offerWindowActive(offer, today)) continue;

    const price = offerPriceCents(
      priceCents,
      offer.discountKind,
      offer.discountValue,
    );
    const candidate: ActiveOfferPrice = {
      offerId: offer.id,
      priceCents: price,
      discountCents: Math.max(1, Math.round(priceCents) - price),
      pointsMultiplier: Math.max(1, Math.round(offer.pointsMultiplier)),
      endsOn: offer.endsOn,
    };

    if (
      !best ||
      candidate.priceCents < best.priceCents ||
      (candidate.priceCents === best.priceCents &&
        candidate.pointsMultiplier > best.pointsMultiplier)
    ) {
      best = candidate;
    }
  }

  return best;
}

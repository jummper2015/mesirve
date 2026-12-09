import { randomBytes } from "node:crypto";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  notifications,
  orderItems,
  orders,
  pointsLedger,
  profiles,
  referralCodes,
  referrals,
} from "@/db/schema";
import { pointsForOrder, referralPointsFor } from "./loyalty";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = Pick<typeof db, "insert" | "select">;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function referralCode() {
  const bytes = randomBytes(6);
  const body = Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length])
    .join("");
  return `MS-${body}`;
}

/** Devuelve el código de referido del perfil, creándolo si aún no existe. */
export async function ensureReferralCode(profileId: string): Promise<string> {
  const [existing] = await db
    .select({ code: referralCodes.code })
    .from(referralCodes)
    .where(eq(referralCodes.profileId, profileId))
    .limit(1);

  if (existing) return existing.code;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = referralCode();
    const [created] = await db
      .insert(referralCodes)
      .values({ profileId, code })
      .onConflictDoNothing()
      .returning({ code: referralCodes.code });

    if (created) return created.code;

    const [raced] = await db
      .select({ code: referralCodes.code })
      .from(referralCodes)
      .where(eq(referralCodes.profileId, profileId))
      .limit(1);

    if (raced) return raced.code;
  }

  throw new Error("No se pudo generar el código de referido");
}

/** Atribuye un registro a quien lo recomendó. Nunca falla el registro. */
export async function recordReferral(
  refereeId: string,
  rawCode: string | null | undefined,
): Promise<void> {
  const code = rawCode?.trim().toUpperCase();
  if (!code) return;

  try {
    await db.transaction(async (tx) => {
      const [referralCode] = await tx
        .select({
          id: referralCodes.id,
          profileId: referralCodes.profileId,
        })
        .from(referralCodes)
        .where(eq(referralCodes.code, code))
        .limit(1);

      if (!referralCode || referralCode.profileId === refereeId) return;

      const [created] = await tx
        .insert(referrals)
        .values({
          referrerId: referralCode.profileId,
          refereeId,
          codeId: referralCode.id,
          status: "pending",
        })
        .onConflictDoNothing()
        .returning({ id: referrals.id });

      if (!created) return;

      await tx
        .update(referralCodes)
        .set({ usesCount: sql`${referralCodes.usesCount} + 1` })
        .where(eq(referralCodes.id, referralCode.id));
    });
  } catch (error) {
    console.error("[recordReferral]", error);
  }
}

export async function getPointsBalance(
  profileId: string,
  executor: Executor = db,
): Promise<number> {
  const [row] = await executor
    .select({
      balance: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int`,
    })
    .from(pointsLedger)
    .where(eq(pointsLedger.profileId, profileId));

  return Number(row?.balance ?? 0);
}

export function isManagerInviteExpired(expiresAt: Date): boolean {
  return expiresAt.getTime() <= Date.now();
}

export async function getUnreadNotificationCount(
  profileId: string,
): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(
      and(
        eq(notifications.profileId, profileId),
        isNull(notifications.readAt),
      ),
    );

  return Number(row?.count ?? 0);
}

type NotificationInput = {
  profileId: string;
  type: string;
  titleEs: string;
  titleEn: string;
  bodyEs?: string | null;
  bodyEn?: string | null;
  href?: string | null;
};

export async function notify(
  executor: Executor,
  input: NotificationInput | NotificationInput[],
) {
  const rows = Array.isArray(input) ? input : [input];
  if (rows.length === 0) return;
  await executor.insert(notifications).values(rows);
}

export async function notifyAdmins(
  executor: Executor,
  input: Omit<NotificationInput, "profileId">,
) {
  const admins = await executor
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.isAdmin, true));

  await notify(
    executor,
    admins.map((admin) => ({ ...input, profileId: admin.id })),
  );
}

/**
 * Acredita los puntos del pedido y el bono del referente. Es idempotente:
 * el índice único (order_id, reason) impide duplicar la entrega.
 */
export async function creditOrderLoyalty(
  tx: Transaction,
  orderId: string,
): Promise<number> {
  const [order] = await tx
    .select({
      id: orders.id,
      code: orders.code,
      profileId: orders.profileId,
      subtotalUsdCents: orders.subtotalUsdCents,
      discountUsdCents: orders.discountUsdCents,
      pointsRedeemed: orders.pointsRedeemed,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.profileId) return 0;

  const items = await tx
    .select({
      lineTotalUsdCents: orderItems.lineTotalUsdCents,
      pointsMultiplier: orderItems.pointsMultiplier,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  const earned = pointsForOrder({
    lines: items,
    subtotalUsdCents: order.subtotalUsdCents,
    discountUsdCents: order.discountUsdCents,
    pointsRedeemed: order.pointsRedeemed,
  });

  if (earned <= 0) return 0;

  const [ledgerRow] = await tx
    .insert(pointsLedger)
    .values({
      profileId: order.profileId,
      orderId,
      delta: earned,
      reason: "order_earned",
    })
    .onConflictDoNothing()
    .returning({ id: pointsLedger.id });

  if (!ledgerRow) return 0;

  await notify(tx, {
    profileId: order.profileId,
    type: "points_earned",
    titleEs: `Ganaste ${earned} puntos`,
    titleEn: `You earned ${earned} points`,
    bodyEs: `Por tu pedido ${order.code}. Ya puedes usarlos en tu próxima compra.`,
    bodyEn: `From order ${order.code}. You can use them on your next purchase.`,
    href: "/cuenta/puntos",
  });

  const [referral] = await tx
    .select({
      id: referrals.id,
      referrerId: referrals.referrerId,
      status: referrals.status,
    })
    .from(referrals)
    .where(
      and(
        eq(referrals.refereeId, order.profileId),
        ne(referrals.status, "cancelled"),
      ),
    )
    .limit(1);

  if (!referral) return earned;

  const bonus = referralPointsFor(earned);
  if (bonus <= 0) return earned;

  const [bonusRow] = await tx
    .insert(pointsLedger)
    .values({
      profileId: referral.referrerId,
      orderId,
      delta: bonus,
      reason: "referral_bonus",
    })
    .onConflictDoNothing()
    .returning({ id: pointsLedger.id });

  if (!bonusRow) return earned;

  await tx
    .update(referrals)
    .set({
      status: "rewarded",
      qualifiedOrderId: sql`coalesce(${referrals.qualifiedOrderId}, ${orderId})`,
      rewardedAt: sql`coalesce(${referrals.rewardedAt}, now())`,
    })
    .where(eq(referrals.id, referral.id));

  const wasPending = referral.status === "pending";

  await notify(tx, {
    profileId: referral.referrerId,
    type: wasPending ? "referral_first_purchase" : "referral_recurring",
    titleEs: wasPending
      ? "Tu referido hizo su primera compra"
      : "Tu referido volvió a comprar",
    titleEn: wasPending
      ? "Your referral made their first purchase"
      : "Your referral purchased again",
    bodyEs: `Ganaste ${bonus} puntos recurrentes.`,
    bodyEn: `You earned ${bonus} recurring points.`,
    href: "/cuenta/puntos",
  });

  return earned;
}

/** Devuelve los puntos usados si el pedido se rechaza o cancela. */
export async function refundOrderPoints(
  tx: Transaction,
  orderId: string,
): Promise<number> {
  const [order] = await tx
    .select({
      profileId: orders.profileId,
      code: orders.code,
      pointsRedeemed: orders.pointsRedeemed,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.profileId || order.pointsRedeemed <= 0) return 0;

  const [created] = await tx
    .insert(pointsLedger)
    .values({
      profileId: order.profileId,
      orderId,
      delta: order.pointsRedeemed,
      reason: "order_refund",
    })
    .onConflictDoNothing()
    .returning({ id: pointsLedger.id });

  if (!created) return 0;

  await notify(tx, {
    profileId: order.profileId,
    type: "points_refunded",
    titleEs: "Te devolvimos tus puntos",
    titleEn: "Your points were returned",
    bodyEs: `Pedido ${order.code}: ${order.pointsRedeemed} puntos vuelven a tu saldo.`,
    bodyEn: `Order ${order.code}: ${order.pointsRedeemed} points are back in your balance.`,
    href: "/cuenta/puntos",
  });

  return order.pointsRedeemed;
}

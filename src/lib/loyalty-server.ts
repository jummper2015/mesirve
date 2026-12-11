import { randomBytes } from "node:crypto";
import { and, eq, isNull, ne, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  managerLedger,
  notifications,
  orders,
  pointsLedger,
  profiles,
  referralCodes,
  referrals,
  settings,
  welcomeBonusClaims,
} from "@/db/schema";
import {
  DEFAULT_MAX_BONUS_POINTS,
  managerCommissionCup,
  orderLoyaltyBreakdown,
  referralPointsFor,
} from "./loyalty";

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

export const MAX_BONUS_POINTS_KEY = "loyalty.max_bonus_points";

export async function getLoyaltySettings(
  executor: Executor = db,
): Promise<{ maxBonusPoints: number }> {
  const [row] = await executor
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, MAX_BONUS_POINTS_KEY))
    .limit(1);

  const raw = row?.value;
  const candidate =
    typeof raw === "number"
      ? raw
      : typeof raw === "object" && raw !== null && "maxBonusPoints" in raw
        ? Number((raw as { maxBonusPoints?: unknown }).maxBonusPoints)
        : NaN;

  return {
    maxBonusPoints:
      Number.isFinite(candidate) && candidate >= 0
        ? Math.floor(candidate)
        : DEFAULT_MAX_BONUS_POINTS,
  };
}

export type WelcomeBonusStatus =
  | "none"
  | "pending"
  | "approved"
  | "rejected"
  | "used"
  | "expired"
  | "cancelled";

export type WelcomeBonusState = {
  claim: {
    id: string;
    status: WelcomeBonusStatus;
    expiresAt: Date | null;
    adminNote: string | null;
  } | null;
  status: WelcomeBonusStatus;
  hasPriorOrder: boolean;
  /** Puede aplicarse en el checkout ahora mismo. */
  canUseAtCheckout: boolean;
};

export async function getWelcomeBonusState(
  profileId: string,
  executor: Executor = db,
): Promise<WelcomeBonusState> {
  const [claimRows, priorRows] = await Promise.all([
    executor
      .select({
        id: welcomeBonusClaims.id,
        status: welcomeBonusClaims.status,
        expiresAt: welcomeBonusClaims.expiresAt,
        adminNote: welcomeBonusClaims.adminNote,
      })
      .from(welcomeBonusClaims)
      .where(eq(welcomeBonusClaims.profileId, profileId))
      .limit(1),
    executor
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(
        and(
          eq(orders.profileId, profileId),
          notInArray(orders.status, ["cancelled", "rejected"]),
        ),
      ),
  ]);

  const claim = claimRows[0] ?? null;
  const hasPriorOrder = Number(priorRows[0]?.count ?? 0) > 0;
  const now = new Date();
  const status: WelcomeBonusStatus = claim
    ? claim.status === "approved" &&
      claim.expiresAt &&
      claim.expiresAt.getTime() <= now.getTime()
      ? "expired"
      : (claim.status as WelcomeBonusStatus)
    : "none";

  return {
    claim: claim ? { ...claim, status } : null,
    status,
    hasPriorOrder,
    canUseAtCheckout: status === "approved" && !hasPriorOrder,
  };
}

export async function getManagerBalance(
  managerId: string,
  executor: Executor = db,
): Promise<number> {
  const [row] = await executor
    .select({
      balance: sql<number>`coalesce(sum(${managerLedger.delta}), 0)::int`,
    })
    .from(managerLedger)
    .where(eq(managerLedger.managerId, managerId));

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
      bonusPoints: orders.bonusPoints,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.profileId) return 0;

  const loyaltySettings = await getLoyaltySettings(tx);
  const breakdown = orderLoyaltyBreakdown({
    productSubtotalUsdCents: order.subtotalUsdCents,
    couponDiscountUsdCents: order.discountUsdCents,
    bonusPoints: order.bonusPoints,
    maxBonusPoints: loyaltySettings.maxBonusPoints,
  });
  const earned = breakdown.totalPoints;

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

  const extra = breakdown.bonusPoints;
  await notify(tx, {
    profileId: order.profileId,
    type: "points_earned",
    titleEs: `Ganaste ${earned} puntos`,
    titleEn: `You earned ${earned} points`,
    bodyEs:
      extra > 0
        ? `Por tu pedido ${order.code}: ${breakdown.tierPoints} por la compra y ${extra} extra. Ya puedes usarlos en tu próxima compra.`
        : `Por tu pedido ${order.code}. Ya puedes usarlos en tu próxima compra.`,
    bodyEn:
      extra > 0
        ? `From order ${order.code}: ${breakdown.tierPoints} for the purchase and ${extra} extra. You can use them on your next purchase.`
        : `From order ${order.code}. You can use them on your next purchase.`,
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

  // Los gestores no acumulan puntos de cliente: su comisión en CUP se acredita
  // cuando el pedido queda pagado.
  const [referrer] = await tx
    .select({ isManager: profiles.isManager })
    .from(profiles)
    .where(eq(profiles.id, referral.referrerId))
    .limit(1);
  if (referrer?.isManager) return earned;

  const bonus = referralPointsFor();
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
    bodyEs: `Ganaste ${bonus} punto por este pedido.`,
    bodyEn: `You earned ${bonus} point for this order.`,
    href: "/cuenta/puntos",
  });

  return earned;
}

/**
 * Acredita la comisión en CUP de un gestor cuando se aprueba el pago de un
 * pedido de su referido. Idempotente por el índice (order_id, reason).
 */
export async function creditManagerCommission(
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
      status: orders.status,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.profileId || order.status !== "paid") return 0;

  const [referral] = await tx
    .select({ id: referrals.id, referrerId: referrals.referrerId })
    .from(referrals)
    .where(
      and(
        eq(referrals.refereeId, order.profileId),
        ne(referrals.status, "cancelled"),
      ),
    )
    .limit(1);

  if (!referral) return 0;

  const [manager] = await tx
    .select({ id: profiles.id, isManager: profiles.isManager })
    .from(profiles)
    .where(eq(profiles.id, referral.referrerId))
    .limit(1);

  if (!manager?.isManager) return 0;

  const amount = managerCommissionCup({
    productSubtotalUsdCents: order.subtotalUsdCents,
    couponDiscountUsdCents: order.discountUsdCents,
  });
  if (amount <= 0) return 0;

  const [ledgerRow] = await tx
    .insert(managerLedger)
    .values({
      managerId: manager.id,
      orderId,
      delta: amount,
      reason: "commission",
      note: `Pedido ${order.code}`,
    })
    .onConflictDoNothing()
    .returning({ id: managerLedger.id });

  if (!ledgerRow) return 0;

  await tx
    .update(referrals)
    .set({ status: "qualified" })
    .where(
      and(eq(referrals.id, referral.id), eq(referrals.status, "pending")),
    );

  await notify(tx, {
    profileId: manager.id,
    type: "manager_commission",
    titleEs: `Ganaste ${amount.toLocaleString("es-CU")} CUP`,
    titleEn: `You earned ${amount.toLocaleString("en-US")} CUP`,
    bodyEs: `Comisión por el pedido ${order.code} de tu referido.`,
    bodyEn: `Commission from your referral's order ${order.code}.`,
    href: "/cuenta/puntos",
  });

  return amount;
}

/** Revierte la comisión de un pedido pagado que luego se cancela o rechaza. */
export async function reverseManagerCommission(
  tx: Transaction,
  orderId: string,
): Promise<number> {
  const [commission] = await tx
    .select({
      managerId: managerLedger.managerId,
      delta: managerLedger.delta,
    })
    .from(managerLedger)
    .where(
      and(
        eq(managerLedger.orderId, orderId),
        eq(managerLedger.reason, "commission"),
      ),
    )
    .limit(1);

  if (!commission) return 0;

  const [row] = await tx
    .insert(managerLedger)
    .values({
      managerId: commission.managerId,
      orderId,
      delta: -commission.delta,
      reason: "commission_reversal",
      note: "Reverso por cancelación o rechazo del pedido",
    })
    .onConflictDoNothing()
    .returning({ id: managerLedger.id });

  if (!row) return 0;

  await notify(tx, {
    profileId: commission.managerId,
    type: "manager_commission_reversed",
    titleEs: "Comisión revertida",
    titleEn: "Commission reversed",
    bodyEs: `Se descontaron ${commission.delta.toLocaleString("es-CU")} CUP porque el pedido fue cancelado o rechazado.`,
    bodyEn: `${commission.delta.toLocaleString("en-US")} CUP were removed because the order was cancelled or rejected.`,
    href: "/cuenta/puntos",
  });

  return commission.delta;
}

/** Devuelve el bono de bienvenida a `approved` si el pedido se cancela. */
export async function releaseWelcomeBonus(
  tx: Transaction,
  orderId: string,
): Promise<boolean> {
  const [order] = await tx
    .select({
      claimId: orders.welcomeClaimId,
      code: orders.code,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order?.claimId) return false;

  const [claim] = await tx
    .select({
      id: welcomeBonusClaims.id,
      status: welcomeBonusClaims.status,
      expiresAt: welcomeBonusClaims.expiresAt,
    })
    .from(welcomeBonusClaims)
    .where(eq(welcomeBonusClaims.id, order.claimId))
    .limit(1)
    .for("update");

  if (!claim || claim.status !== "used") return false;

  const expired =
    claim.expiresAt != null && claim.expiresAt.getTime() <= Date.now();

  await tx
    .update(welcomeBonusClaims)
    .set({
      status: expired ? "expired" : "approved",
      usedOrderId: null,
      usedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(welcomeBonusClaims.id, claim.id));

  return true;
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

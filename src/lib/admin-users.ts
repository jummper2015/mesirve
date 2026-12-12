import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  favorites,
  managerLedger,
  managerPayouts,
  orders,
  pointsLedger,
  products,
  profiles,
  referrals,
  reviews,
} from "@/db/schema";

/**
 * Estados que cuentan como compra cobrada. `delivered` implica que el pedido
 * pasó por `paid`, así que todos suman al gasto y a la actividad del cliente.
 */
const PAID_STATUSES = sql`('paid','preparing','on_the_way','delivered')`;

/**
 * Drizzle omite el nombre de la tabla en las columnas de una consulta con una
 * sola tabla. Dentro de una subconsulta correlacionada eso haría que `id`
 * apunte a la tabla interna (`orders.id`, `referrals.id`). Forzamos la
 * referencia cualificada a la tabla externa.
 */
const PROFILE_ID = sql.raw('"profiles"."id"');

/**
 * `pg` devuelve las fechas de SQL crudo como texto, no como `Date`. Las
 * páginas usan `Intl.DateTimeFormat`, que lanza si recibe un string.
 */
function toDate(value: Date | string | null): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toRequiredDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export const ADMIN_USERS_PAGE_SIZE = 25;

export type AdminUserRole = "all" | "customer" | "manager" | "admin";
export type AdminUserActivity = "all" | "buyers" | "no_orders" | "inactive";

export type AdminUserFilters = {
  query?: string;
  role?: AdminUserRole;
  activity?: AdminUserActivity;
  page?: number;
};

export type AdminUserRow = {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  isAdmin: boolean;
  isManager: boolean;
  createdAt: Date;
  ordersCount: number;
  paidOrders: number;
  spentUsdCents: number;
  pointsBalance: number;
  referralsCount: number;
  lastOrderAt: Date | null;
};

export type AdminUsersSummary = {
  total: number;
  customers: number;
  managers: number;
  admins: number;
  withReferrals: number;
  buyers: number;
  active90: number;
  new30: number;
};

export type AdminUserStats = {
  ordersCount: number;
  paidOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  spentUsdCents: number;
  averageOrderUsdCents: number;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
  pointsBalance: number;
  pointsEarned: number;
  pointsSpent: number;
  directReferrals: number;
  treeSize: number;
  treeBuyers: number;
  treeActive: number;
};

export type AdminReferralNode = {
  id: string;
  parentId: string;
  depth: number;
  email: string;
  fullName: string | null;
  isManager: boolean;
  createdAt: Date;
  paidOrders: number;
  spentUsdCents: number;
  lastOrderAt: Date | null;
};

export type AdminUserDetail = {
  profile: {
    id: string;
    email: string;
    fullName: string | null;
    phone: string | null;
    countryCode: string | null;
    preferredCurrency: string;
    preferredLocale: string;
    isAdmin: boolean;
    isManager: boolean;
    createdAt: Date;
  };
  stats: AdminUserStats;
  referrer: {
    id: string;
    email: string;
    fullName: string | null;
  } | null;
  tree: AdminReferralNode[];
  points: {
    id: string;
    delta: number;
    reason: (typeof pointsLedger.$inferSelect)["reason"];
    createdAt: Date;
    orderCode: string | null;
  }[];
  orders: {
    id: string;
    code: string;
    status: (typeof orders.$inferSelect)["status"];
    totalUsdCents: number;
    createdAt: Date;
    deliveredAt: Date | null;
  }[];
  favorites: {
    productId: string;
    slug: string;
    nameEs: string;
    createdAt: Date;
  }[];
  reviews: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: Date;
    productName: string;
  }[];
  manager: {
    balanceCup: number;
    earnedCup: number;
    paidCup: number;
    commissions: number;
    ledger: {
      id: string;
      delta: number;
      reason: (typeof managerLedger.$inferSelect)["reason"];
      note: string | null;
      createdAt: Date;
      orderCode: string | null;
    }[];
    payouts: {
      id: string;
      amountCup: number;
      status: (typeof managerPayouts.$inferSelect)["status"];
      method: string | null;
      createdAt: Date;
    }[];
  } | null;
};

function readRole(value: string | undefined): AdminUserRole {
  return value === "customer" || value === "manager" || value === "admin"
    ? value
    : "all";
}

function readActivity(value: string | undefined): AdminUserActivity {
  return value === "buyers" || value === "no_orders" || value === "inactive"
    ? value
    : "all";
}

export function readAdminUserFilters(params: {
  q?: string;
  rol?: string;
  actividad?: string;
  pagina?: string;
}): AdminUserFilters {
  const page = Number(params.pagina);
  return {
    query: params.q?.trim() || undefined,
    role: readRole(params.rol),
    activity: readActivity(params.actividad),
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
  };
}

function listConditions(filters: AdminUserFilters): SQL[] {
  const conditions: SQL[] = [];

  if (filters.query) {
    const like = `%${filters.query}%`;
    const search = or(
      ilike(profiles.email, like),
      ilike(profiles.fullName, like),
      ilike(profiles.phone, like),
    );
    if (search) conditions.push(search);
  }

  if (filters.role === "admin") {
    conditions.push(eq(profiles.isAdmin, true));
  } else if (filters.role === "manager") {
    conditions.push(eq(profiles.isManager, true));
  } else if (filters.role === "customer") {
    conditions.push(eq(profiles.isAdmin, false), eq(profiles.isManager, false));
  }

  if (filters.activity === "buyers") {
    conditions.push(sql`exists (
      select 1 from ${orders} o
      where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
    )`);
  } else if (filters.activity === "no_orders") {
    conditions.push(sql`not exists (
      select 1 from ${orders} o
      where o.profile_id = ${PROFILE_ID}
        and o.status not in ('cancelled','rejected')
    )`);
  } else if (filters.activity === "inactive") {
    conditions.push(sql`exists (
      select 1 from ${orders} o
      where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
    )`);
    conditions.push(sql`not exists (
      select 1 from ${orders} o
      where o.profile_id = ${PROFILE_ID}
        and o.status in ${PAID_STATUSES}
        and o.created_at >= now() - interval '90 days'
    )`);
  }

  return conditions;
}

/** Listado paginado de perfiles con sus compras, puntos y referidos. */
export async function getAdminUsers(
  filters: AdminUserFilters = {},
): Promise<{ rows: AdminUserRow[]; total: number; page: number; pageCount: number }> {
  const page = Math.max(1, filters.page ?? 1);
  const offset = (page - 1) * ADMIN_USERS_PAGE_SIZE;
  const conditions = listConditions(filters);
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        phone: profiles.phone,
        isAdmin: profiles.isAdmin,
        isManager: profiles.isManager,
        createdAt: profiles.createdAt,
        ordersCount: sql<number>`(
          select count(*) from ${orders} o
          where o.profile_id = ${PROFILE_ID}
            and o.status not in ('cancelled','rejected')
        )::int`,
        paidOrders: sql<number>`(
          select count(*) from ${orders} o
          where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
        )::int`,
        spentUsdCents: sql<number>`(
          select coalesce(sum(o.total_usd_cents), 0) from ${orders} o
          where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
        )::int`,
        pointsBalance: sql<number>`(
          select coalesce(sum(pl.delta), 0) from ${pointsLedger} pl
          where pl.profile_id = ${PROFILE_ID}
        )::int`,
        referralsCount: sql<number>`(
          select count(*) from ${referrals} r where r.referrer_id = ${PROFILE_ID}
        )::int`,
        lastOrderAt: sql<Date | null>`(
          select max(o.created_at) from ${orders} o
          where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
        )`,
      })
      .from(profiles)
      .where(where)
      .orderBy(desc(profiles.createdAt))
      .limit(ADMIN_USERS_PAGE_SIZE)
      .offset(offset),
    db.select({ value: count() }).from(profiles).where(where),
  ]);

  const total = Number(totalRows[0]?.value ?? 0);

  return {
    rows: rows.map((row) => ({
      ...row,
      lastOrderAt: toDate(row.lastOrderAt),
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)),
  };
}

/** Totales de la base de usuarios, independientes del filtro activo. */
export async function getAdminUsersSummary(): Promise<AdminUsersSummary> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      customers: sql<number>`count(*) filter (where not ${profiles.isAdmin} and not ${profiles.isManager})::int`,
      managers: sql<number>`count(*) filter (where ${profiles.isManager})::int`,
      admins: sql<number>`count(*) filter (where ${profiles.isAdmin})::int`,
      withReferrals: sql<number>`count(*) filter (where exists (
        select 1 from ${referrals} r where r.referrer_id = ${PROFILE_ID}
      ))::int`,
      buyers: sql<number>`count(*) filter (where exists (
        select 1 from ${orders} o
        where o.profile_id = ${PROFILE_ID} and o.status in ${PAID_STATUSES}
      ))::int`,
      active90: sql<number>`count(*) filter (where exists (
        select 1 from ${orders} o
        where o.profile_id = ${PROFILE_ID}
          and o.status in ${PAID_STATUSES}
          and o.created_at >= now() - interval '90 days'
      ))::int`,
      new30: sql<number>`count(*) filter (
        where ${profiles.createdAt} >= now() - interval '30 days'
      )::int`,
    })
    .from(profiles);

  return (
    row ?? {
      total: 0,
      customers: 0,
      managers: 0,
      admins: 0,
      withReferrals: 0,
      buyers: 0,
      active90: 0,
      new30: 0,
    }
  );
}

/** Árbol de referidos hacia abajo, con actividad de cada nodo. */
export async function getAdminReferralTree(
  profileId: string,
): Promise<AdminReferralNode[]> {
  const result = await db.execute(sql`
    with recursive tree as (
      select r.referee_id as id, r.referrer_id as parent_id, 1 as depth,
             array[r.referee_id]::uuid[] as path
      from referrals r
      where r.referrer_id = ${profileId}
      union all
      select r.referee_id, r.referrer_id, t.depth + 1,
             t.path || r.referee_id
      from referrals r
      join tree t on r.referrer_id = t.id
      where t.depth < 6 and not (r.referee_id = any(t.path))
    )
    select
      t.id,
      t.parent_id as "parentId",
      t.depth,
      p.email,
      p.full_name as "fullName",
      p.is_manager as "isManager",
      p.created_at as "createdAt",
      (
        select count(*) from orders o
        where o.profile_id = t.id and o.status in ('paid','preparing','on_the_way','delivered')
      )::int as "paidOrders",
      (
        select coalesce(sum(o.total_usd_cents), 0) from orders o
        where o.profile_id = t.id and o.status in ('paid','preparing','on_the_way','delivered')
      )::int as "spentUsdCents",
      (
        select max(o.created_at) from orders o
        where o.profile_id = t.id and o.status in ('paid','preparing','on_the_way','delivered')
      ) as "lastOrderAt"
    from tree t
    join profiles p on p.id = t.id
    order by t.depth, p.created_at
  `);

  const rows = result.rows as unknown as Array<
    Omit<AdminReferralNode, "createdAt" | "lastOrderAt"> & {
      createdAt: Date | string;
      lastOrderAt: Date | string | null;
    }
  >;

  return rows.map((row) => ({
    ...row,
    createdAt: toRequiredDate(row.createdAt),
    lastOrderAt: toDate(row.lastOrderAt),
  }));
}

/** Ficha completa de un usuario para el admin. */
export async function getAdminUserDetail(
  profileId: string,
): Promise<AdminUserDetail | null> {
  const [profile] = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      phone: profiles.phone,
      countryCode: profiles.countryCode,
      preferredCurrency: profiles.preferredCurrency,
      preferredLocale: profiles.preferredLocale,
      isAdmin: profiles.isAdmin,
      isManager: profiles.isManager,
      createdAt: profiles.createdAt,
    })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1);

  if (!profile) return null;

  const [
    statsRows,
    pointsRows,
    referralRows,
    referrerRows,
    orderRows,
    favoriteRows,
    reviewRows,
    tree,
    managerRows,
    ledgerRows,
    payoutRows,
    pointHistory,
  ] = await Promise.all([
    db
      .select({
        ordersCount: sql<number>`count(*)::int`,
        paidOrders: sql<number>`count(*) filter (where ${orders.status} in ${PAID_STATUSES})::int`,
        deliveredOrders: sql<number>`count(*) filter (where ${orders.status} = 'delivered')::int`,
        cancelledOrders: sql<number>`count(*) filter (where ${orders.status} in ('cancelled','rejected'))::int`,
        spentUsdCents: sql<number>`coalesce(sum(${orders.totalUsdCents}) filter (where ${orders.status} in ${PAID_STATUSES}), 0)::int`,
        firstOrderAt: sql<Date | null>`min(${orders.createdAt}) filter (where ${orders.status} in ${PAID_STATUSES})`,
        lastOrderAt: sql<Date | null>`max(${orders.createdAt}) filter (where ${orders.status} in ${PAID_STATUSES})`,
      })
      .from(orders)
      .where(eq(orders.profileId, profileId)),
    db
      .select({
        balance: sql<number>`coalesce(sum(${pointsLedger.delta}), 0)::int`,
        earned: sql<number>`coalesce(sum(${pointsLedger.delta}) filter (where ${pointsLedger.delta} > 0), 0)::int`,
        spent: sql<number>`coalesce(-sum(${pointsLedger.delta}) filter (where ${pointsLedger.delta} < 0), 0)::int`,
      })
      .from(pointsLedger)
      .where(eq(pointsLedger.profileId, profileId)),
    db
      .select({ value: count() })
      .from(referrals)
      .where(eq(referrals.referrerId, profileId)),
    db
      .select({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
      })
      .from(referrals)
      .innerJoin(profiles, eq(profiles.id, referrals.referrerId))
      .where(eq(referrals.refereeId, profileId))
      .limit(1),
    db
      .select({
        id: orders.id,
        code: orders.code,
        status: orders.status,
        totalUsdCents: orders.totalUsdCents,
        createdAt: orders.createdAt,
        deliveredAt: orders.deliveredAt,
      })
      .from(orders)
      .where(eq(orders.profileId, profileId))
      .orderBy(desc(orders.createdAt))
      .limit(12),
    db
      .select({
        productId: products.id,
        slug: products.slug,
        nameEs: products.nameEs,
        createdAt: favorites.createdAt,
      })
      .from(favorites)
      .innerJoin(products, eq(products.id, favorites.productId))
      .where(eq(favorites.profileId, profileId))
      .orderBy(desc(favorites.createdAt))
      .limit(12),
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        productName: products.nameEs,
      })
      .from(reviews)
      .innerJoin(products, eq(products.id, reviews.productId))
      .where(eq(reviews.profileId, profileId))
      .orderBy(desc(reviews.createdAt))
      .limit(12),
    getAdminReferralTree(profileId),
    profile.isManager
      ? db
          .select({
            balance: sql<number>`coalesce(sum(${managerLedger.delta}), 0)::int`,
            earned: sql<number>`coalesce(sum(${managerLedger.delta}) filter (where ${managerLedger.delta} > 0), 0)::int`,
            paid: sql<number>`coalesce(-sum(${managerLedger.delta}) filter (where ${managerLedger.delta} < 0), 0)::int`,
            commissions: sql<number>`count(*) filter (where ${managerLedger.reason} = 'commission')::int`,
          })
          .from(managerLedger)
          .where(eq(managerLedger.managerId, profileId))
      : Promise.resolve([]),
    profile.isManager
      ? db
          .select({
            id: managerLedger.id,
            delta: managerLedger.delta,
            reason: managerLedger.reason,
            note: managerLedger.note,
            createdAt: managerLedger.createdAt,
            orderCode: orders.code,
          })
          .from(managerLedger)
          .leftJoin(orders, eq(orders.id, managerLedger.orderId))
          .where(eq(managerLedger.managerId, profileId))
          .orderBy(desc(managerLedger.createdAt))
          .limit(20)
      : Promise.resolve([]),
    profile.isManager
      ? db
          .select({
            id: managerPayouts.id,
            amountCup: managerPayouts.amountCup,
            status: managerPayouts.status,
            method: managerPayouts.method,
            createdAt: managerPayouts.createdAt,
          })
          .from(managerPayouts)
          .where(eq(managerPayouts.managerId, profileId))
          .orderBy(desc(managerPayouts.createdAt))
          .limit(10)
      : Promise.resolve([]),
    db
      .select({
        id: pointsLedger.id,
        delta: pointsLedger.delta,
        reason: pointsLedger.reason,
        createdAt: pointsLedger.createdAt,
        orderCode: orders.code,
      })
      .from(pointsLedger)
      .leftJoin(orders, eq(orders.id, pointsLedger.orderId))
      .where(eq(pointsLedger.profileId, profileId))
      .orderBy(desc(pointsLedger.createdAt))
      .limit(15),
  ]);

  const rawStats = statsRows[0];
  const points = pointsRows[0] ?? { balance: 0, earned: 0, spent: 0 };
  const paidOrders = Number(rawStats?.paidOrders ?? 0);
  const spentUsdCents = Number(rawStats?.spentUsdCents ?? 0);
  const treeBuyers = tree.filter((node) => node.paidOrders > 0).length;
  const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const treeActive = tree.filter(
    (node) =>
      node.lastOrderAt != null &&
      new Date(node.lastOrderAt).getTime() >= ninetyDaysAgo,
  ).length;

  const managerRow = managerRows[0];

  return {
    profile,
    stats: {
      ordersCount: Number(rawStats?.ordersCount ?? 0),
      paidOrders,
      deliveredOrders: Number(rawStats?.deliveredOrders ?? 0),
      cancelledOrders: Number(rawStats?.cancelledOrders ?? 0),
      spentUsdCents,
      averageOrderUsdCents:
        paidOrders > 0 ? Math.round(spentUsdCents / paidOrders) : 0,
      firstOrderAt: toDate(rawStats?.firstOrderAt ?? null),
      lastOrderAt: toDate(rawStats?.lastOrderAt ?? null),
      pointsBalance: Number(points.balance),
      pointsEarned: Number(points.earned),
      pointsSpent: Number(points.spent),
      directReferrals: Number(referralRows[0]?.value ?? 0),
      treeSize: tree.length,
      treeBuyers,
      treeActive,
    },
    referrer: referrerRows[0] ?? null,
    tree,
    points: pointHistory,
    orders: orderRows,
    favorites: favoriteRows,
    reviews: reviewRows,
    manager: managerRow
      ? {
          balanceCup: Number(managerRow.balance),
          earnedCup: Number(managerRow.earned),
          paidCup: Number(managerRow.paid),
          commissions: Number(managerRow.commissions),
          ledger: ledgerRows,
          payouts: payoutRows,
        }
      : null,
  };
}

export type AdminManagerReferral = {
  id: string;
  refereeId: string;
  email: string;
  fullName: string | null;
  status: (typeof referrals.$inferSelect)["status"];
  createdAt: Date;
  paidOrders: number;
  spentUsdCents: number;
  commissionCup: number;
  lastOrderAt: Date | null;
  active90: boolean;
};

/** Referidos directos de un gestor con las compras y CUP que generaron. */
export async function getAdminManagerReferrals(
  managerId: string,
): Promise<AdminManagerReferral[]> {
  const result = await db.execute(sql`
    select
      r.id,
      r.referee_id as "refereeId",
      p.email,
      p.full_name as "fullName",
      r.status,
      r.created_at as "createdAt",
      count(o.id) filter (
        where o.status in ('paid','preparing','on_the_way','delivered')
      )::int as "paidOrders",
      coalesce(sum(o.total_usd_cents) filter (
        where o.status in ('paid','preparing','on_the_way','delivered')
      ), 0)::int as "spentUsdCents",
      coalesce(sum(ml.delta) filter (where ml.reason = 'commission'), 0)::int as "commissionCup",
      max(o.created_at) filter (
        where o.status in ('paid','preparing','on_the_way','delivered')
      ) as "lastOrderAt",
      coalesce(bool_or(
        o.status in ('paid','preparing','on_the_way','delivered')
        and o.created_at >= now() - interval '90 days'
      ), false) as "active90"
    from referrals r
    join profiles p on p.id = r.referee_id
    left join orders o on o.profile_id = r.referee_id
    left join manager_ledger ml
      on ml.order_id = o.id
      and ml.manager_id = ${managerId}
      and ml.reason = 'commission'
    where r.referrer_id = ${managerId}
    group by r.id, r.referee_id, p.email, p.full_name, r.status, r.created_at
    order by r.created_at desc
  `);

  const rows = result.rows as unknown as Array<
    Omit<AdminManagerReferral, "createdAt" | "lastOrderAt"> & {
      createdAt: Date | string;
      lastOrderAt: Date | string | null;
    }
  >;

  return rows.map((row) => ({
    ...row,
    createdAt: toRequiredDate(row.createdAt),
    lastOrderAt: toDate(row.lastOrderAt),
  }));
}

export type AdminManagerRow = {
  id: string;
  email: string;
  fullName: string | null;
  createdAt: Date;
  referralsCount: number;
  buyerReferrals: number;
  activeReferrals: number;
  spentUsdCents: number;
  earnedCup: number;
  balanceCup: number;
};

/** Gestores con el rendimiento de su árbol para el listado del admin. */
export async function getAdminManagers(): Promise<AdminManagerRow[]> {
  return db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      createdAt: profiles.createdAt,
      referralsCount: sql<number>`(
        select count(*) from ${referrals} r where r.referrer_id = ${PROFILE_ID}
      )::int`,
      buyerReferrals: sql<number>`(
        select count(*) from ${referrals} r
        where r.referrer_id = ${PROFILE_ID}
          and exists (
            select 1 from ${orders} o
            where o.profile_id = r.referee_id and o.status in ${PAID_STATUSES}
          )
      )::int`,
      activeReferrals: sql<number>`(
        select count(*) from ${referrals} r
        where r.referrer_id = ${PROFILE_ID}
          and exists (
            select 1 from ${orders} o
            where o.profile_id = r.referee_id
              and o.status in ${PAID_STATUSES}
              and o.created_at >= now() - interval '90 days'
          )
      )::int`,
      spentUsdCents: sql<number>`(
        select coalesce(sum(o.total_usd_cents), 0) from ${orders} o
        where o.profile_id in (
          select r.referee_id from ${referrals} r where r.referrer_id = ${PROFILE_ID}
        ) and o.status in ${PAID_STATUSES}
      )::int`,
      earnedCup: sql<number>`(
        select coalesce(sum(${managerLedger.delta}), 0) from ${managerLedger}
        where ${managerLedger.managerId} = ${PROFILE_ID}
          and ${managerLedger.delta} > 0
      )::int`,
      balanceCup: sql<number>`(
        select coalesce(sum(${managerLedger.delta}), 0) from ${managerLedger}
        where ${managerLedger.managerId} = ${PROFILE_ID}
      )::int`,
    })
    .from(profiles)
    .where(eq(profiles.isManager, true))
    .orderBy(desc(sql`(
      select coalesce(sum(${managerLedger.delta}), 0) from ${managerLedger}
      where ${managerLedger.managerId} = ${PROFILE_ID}
    )`));
}

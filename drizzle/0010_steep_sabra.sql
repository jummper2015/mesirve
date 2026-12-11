CREATE TYPE "public"."manager_ledger_reason" AS ENUM('commission', 'commission_reversal', 'payout_request', 'payout_refund', 'manual_adjustment');--> statement-breakpoint
CREATE TYPE "public"."welcome_bonus_status" AS ENUM('pending', 'approved', 'rejected', 'used', 'expired', 'cancelled');--> statement-breakpoint
CREATE TABLE "manager_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"manager_id" uuid NOT NULL,
	"order_id" uuid,
	"delta" integer NOT NULL,
	"reason" "manager_ledger_reason" NOT NULL,
	"note" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "manager_payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"manager_id" uuid NOT NULL,
	"amount_cup" integer NOT NULL,
	"status" "redemption_status" DEFAULT 'pending' NOT NULL,
	"method" text,
	"note" text,
	"admin_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "welcome_bonus_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"status" "welcome_bonus_status" DEFAULT 'pending' NOT NULL,
	"admin_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"used_order_id" uuid,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coupons" ADD COLUMN "bonus_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "bonus_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "bonus_points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "welcome_bonus_usd_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "welcome_claim_id" uuid;--> statement-breakpoint
ALTER TABLE "manager_ledger" ADD CONSTRAINT "manager_ledger_manager_id_profiles_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manager_ledger" ADD CONSTRAINT "manager_ledger_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manager_ledger" ADD CONSTRAINT "manager_ledger_created_by_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manager_payouts" ADD CONSTRAINT "manager_payouts_manager_id_profiles_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manager_payouts" ADD CONSTRAINT "manager_payouts_reviewed_by_profiles_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "welcome_bonus_claims" ADD CONSTRAINT "welcome_bonus_claims_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "welcome_bonus_claims" ADD CONSTRAINT "welcome_bonus_claims_reviewed_by_profiles_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "manager_ledger_manager_idx" ON "manager_ledger" USING btree ("manager_id");--> statement-breakpoint
CREATE UNIQUE INDEX "manager_ledger_order_reason_idx" ON "manager_ledger" USING btree ("order_id","reason");--> statement-breakpoint
CREATE INDEX "manager_payouts_manager_idx" ON "manager_payouts" USING btree ("manager_id");--> statement-breakpoint
CREATE INDEX "manager_payouts_status_idx" ON "manager_payouts" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "welcome_bonus_claims_profile_idx" ON "welcome_bonus_claims" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "welcome_bonus_claims_status_idx" ON "welcome_bonus_claims" USING btree ("status");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_welcome_claim_id_welcome_bonus_claims_id_fk" FOREIGN KEY ("welcome_claim_id") REFERENCES "public"."welcome_bonus_claims"("id") ON DELETE set null ON UPDATE no action;
CREATE TYPE "public"."fee_transaction_type" AS ENUM('payment', 'refund', 'void');--> statement-breakpoint
ALTER TABLE "fee_payments" ADD COLUMN "transaction_type" "fee_transaction_type" DEFAULT 'payment' NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD COLUMN "related_payment_id" uuid;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD COLUMN "receipt_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_related_payment_id_fee_payments_id_fk" FOREIGN KEY ("related_payment_id") REFERENCES "public"."fee_payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fee_payments_single_void_unique" ON "fee_payments" USING btree ("school_id","related_payment_id") WHERE "fee_payments"."transaction_type" = 'void';--> statement-breakpoint
CREATE INDEX "fee_payments_related_payment_id_idx" ON "fee_payments" USING btree ("related_payment_id");--> statement-breakpoint
CREATE INDEX "fee_payments_transaction_type_idx" ON "fee_payments" USING btree ("transaction_type");--> statement-breakpoint
ALTER TABLE "fee_payments" DROP COLUMN "updated_at";--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."prevent_fee_payments_mutation"() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'fee_payments is an immutable ledger; record a new refund or void transaction instead';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "fee_payments_immutable_ledger"
BEFORE UPDATE OR DELETE ON "fee_payments"
FOR EACH ROW
EXECUTE FUNCTION "public"."prevent_fee_payments_mutation"();
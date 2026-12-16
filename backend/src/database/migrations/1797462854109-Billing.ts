import { MigrationInterface, QueryRunner } from 'typeorm';

export class Billing1797462854109 implements MigrationInterface {
  name = 'Billing1797462854109';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "subscriptions" ("user_id" uuid NOT NULL, "premium_until" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d0a95ef8a28188364c546eb65c1" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "provider" character varying(20) NOT NULL, "provider_payment_id" character varying(120), "period" character varying(10) NOT NULL, "amount" integer NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'KGS', "status" character varying(12) NOT NULL DEFAULT 'pending', "promo_code_id" uuid, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "paid_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_payments_provider_ref" ON "payments" ("provider", "provider_payment_id") WHERE "provider_payment_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_user_created" ON "payments" ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "promo_codes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "code" character varying(40) NOT NULL, "kind" character varying(10) NOT NULL, "value" integer NOT NULL, "max_uses" integer, "used" integer NOT NULL DEFAULT '0', "expires_at" TIMESTAMP WITH TIME ZONE, "active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c7b4f01710fda5afa056a2b4a35" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_promo_codes_code" ON "promo_codes" ("code") `,
    );
    await queryRunner.query(
      `CREATE TABLE "promo_redemptions" ("promo_code_id" uuid NOT NULL, "user_id" uuid NOT NULL, "redeemed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_309867ff226735ded800bf41fc2" PRIMARY KEY ("promo_code_id", "user_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "usage_counters" ("user_id" uuid NOT NULL, "day" date NOT NULL, "kind" character varying(20) NOT NULL, "count" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_e243f95cfa37cbf0f1e1a0baefa" PRIMARY KEY ("user_id", "day", "kind"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD "premium" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_d0a95ef8a28188364c546eb65c1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "FK_427785468fb7d2733f59e7d7d39" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "promo_redemptions" ADD CONSTRAINT "FK_86e2ca7e056d554ec51f39a7671" FOREIGN KEY ("promo_code_id") REFERENCES "promo_codes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "promo_redemptions" ADD CONSTRAINT "FK_8fd9caec505c3d0e23664b79209" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage_counters" ADD CONSTRAINT "FK_c9fa4c48ed77252ef609b6b45bd" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usage_counters" DROP CONSTRAINT "FK_c9fa4c48ed77252ef609b6b45bd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "promo_redemptions" DROP CONSTRAINT "FK_8fd9caec505c3d0e23664b79209"`,
    );
    await queryRunner.query(
      `ALTER TABLE "promo_redemptions" DROP CONSTRAINT "FK_86e2ca7e056d554ec51f39a7671"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" DROP CONSTRAINT "FK_427785468fb7d2733f59e7d7d39"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_d0a95ef8a28188364c546eb65c1"`,
    );
    await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "premium"`);
    await queryRunner.query(`DROP TABLE "usage_counters"`);
    await queryRunner.query(`DROP TABLE "promo_redemptions"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_promo_codes_code"`);
    await queryRunner.query(`DROP TABLE "promo_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_payments_user_created"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_payments_provider_ref"`);
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP TABLE "subscriptions"`);
  }
}

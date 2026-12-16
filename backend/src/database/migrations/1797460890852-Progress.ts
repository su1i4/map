import { MigrationInterface, QueryRunner } from 'typeorm';

export class Progress1797460890852 implements MigrationInterface {
  name = 'Progress1797460890852';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_activity_days" ("user_id" uuid NOT NULL, "day" date NOT NULL, "puzzles" integer NOT NULL DEFAULT '0', "lessons" integer NOT NULL DEFAULT '0', "games" integer NOT NULL DEFAULT '0', "reviews" integer NOT NULL DEFAULT '0', "xp" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_355159101cd2503cdefbe299dc5" PRIMARY KEY ("user_id", "day"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_achievements" ("user_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "unlocked_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "seen" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_ab61772659e730912d170fe4d03" PRIMARY KEY ("user_id", "code"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "review_items" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "kind" character varying(12) NOT NULL, "ref" character varying(80) NOT NULL, "payload" jsonb NOT NULL DEFAULT '{}', "status" character varying(10) NOT NULL DEFAULT 'active', "due_at" TIMESTAMP WITH TIME ZONE NOT NULL, "interval_days" real NOT NULL DEFAULT '0', "ease" real NOT NULL DEFAULT '2.5', "reps" integer NOT NULL DEFAULT '0', "lapses" integer NOT NULL DEFAULT '0', "last_reviewed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_417e5a69fd5f01f31e3c0303dfe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_review_items_user_status_due" ON "review_items" ("user_id", "status", "due_at") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_review_items_user_kind_ref" ON "review_items" ("user_id", "kind", "ref") `,
    );
    await queryRunner.query(
      `CREATE TABLE "favorites" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "kind" character varying(10) NOT NULL, "ref_id" character varying(64) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_890818d27523748dd36a4d1bdc8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_favorites_user_created" ON "favorites" ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_favorites_user_kind_ref" ON "favorites" ("user_id", "kind", "ref_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "collections" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "name" character varying(60) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_21c00b1ebbd41ba1354242c5c4e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_collections_user" ON "collections" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "collection_items" ("collection_id" uuid NOT NULL, "favorite_id" uuid NOT NULL, "added_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_332ef20ad6f83c6b8ca58bb0ccd" PRIMARY KEY ("collection_id", "favorite_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "placement_tests" ("user_id" uuid NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'active', "step" smallint NOT NULL DEFAULT '0', "target" integer NOT NULL DEFAULT '1200', "results" jsonb NOT NULL DEFAULT '[]', "attempt_id" uuid, "estimate" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_6c2904556b141e341de24ebdf1e" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" ADD "current_streak" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" ADD "best_streak" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" ADD "last_active_day" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" ADD "onboarded" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" ADD "placement_level" smallint`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_activity_days" ADD CONSTRAINT "FK_af77c6fd3e81bd333e32bc7fbdc" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_achievements" ADD CONSTRAINT "FK_c755e3741cd46fc5ae3ef06592c" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "review_items" ADD CONSTRAINT "FK_59331b413929e3a4f65e5ececb7" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_35a6b05ee3b624d0de01ee50593" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "collections" ADD CONSTRAINT "FK_728c4a63e823bcd4c687fe46747" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_items" ADD CONSTRAINT "FK_21bf61f8ce7e69b7bcaee625676" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_items" ADD CONSTRAINT "FK_0bbb06e0493ee5ea5f0e709ac5d" FOREIGN KEY ("favorite_id") REFERENCES "favorites"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "placement_tests" ADD CONSTRAINT "FK_6c2904556b141e341de24ebdf1e" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    // Уже существующие аккаунты не отправляем на онбординг
    await queryRunner.query(
      `INSERT INTO "user_stats" ("user_id", "onboarded") SELECT "id", true FROM "users"
       ON CONFLICT ("user_id") DO UPDATE SET "onboarded" = true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "placement_tests" DROP CONSTRAINT "FK_6c2904556b141e341de24ebdf1e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_items" DROP CONSTRAINT "FK_0bbb06e0493ee5ea5f0e709ac5d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "collection_items" DROP CONSTRAINT "FK_21bf61f8ce7e69b7bcaee625676"`,
    );
    await queryRunner.query(
      `ALTER TABLE "collections" DROP CONSTRAINT "FK_728c4a63e823bcd4c687fe46747"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_35a6b05ee3b624d0de01ee50593"`,
    );
    await queryRunner.query(
      `ALTER TABLE "review_items" DROP CONSTRAINT "FK_59331b413929e3a4f65e5ececb7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_achievements" DROP CONSTRAINT "FK_c755e3741cd46fc5ae3ef06592c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_activity_days" DROP CONSTRAINT "FK_af77c6fd3e81bd333e32bc7fbdc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" DROP COLUMN "placement_level"`,
    );
    await queryRunner.query(`ALTER TABLE "user_stats" DROP COLUMN "onboarded"`);
    await queryRunner.query(
      `ALTER TABLE "user_stats" DROP COLUMN "last_active_day"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" DROP COLUMN "best_streak"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_stats" DROP COLUMN "current_streak"`,
    );
    await queryRunner.query(`DROP TABLE "placement_tests"`);
    await queryRunner.query(`DROP TABLE "collection_items"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_collections_user"`);
    await queryRunner.query(`DROP TABLE "collections"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_favorites_user_kind_ref"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_favorites_user_created"`);
    await queryRunner.query(`DROP TABLE "favorites"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_review_items_user_kind_ref"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_review_items_user_status_due"`,
    );
    await queryRunner.query(`DROP TABLE "review_items"`);
    await queryRunner.query(`DROP TABLE "user_achievements"`);
    await queryRunner.query(`DROP TABLE "user_activity_days"`);
  }
}

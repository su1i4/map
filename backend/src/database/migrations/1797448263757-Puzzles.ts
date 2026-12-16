import { MigrationInterface, QueryRunner } from 'typeorm';

export class Puzzles1797448263757 implements MigrationInterface {
  name = 'Puzzles1797448263757';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "puzzles" ("id" character varying(16) NOT NULL, "fen" character varying(100) NOT NULL, "moves" text array NOT NULL, "rating" integer NOT NULL, "rating_deviation" integer NOT NULL DEFAULT '80', "popularity" integer NOT NULL DEFAULT '0', "nb_plays" integer NOT NULL DEFAULT '0', "themes" text array NOT NULL DEFAULT '{}', "opening_tags" text array NOT NULL DEFAULT '{}', "game_url" character varying(255), "source" character varying(10) NOT NULL DEFAULT 'lichess', CONSTRAINT "PK_edb2bdf7671741f1efb202fc090" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzles_rating" ON "puzzles" ("rating") `,
    );
    await queryRunner.query(
      `CREATE TABLE "puzzle_theme_counts" ("theme" character varying(40) NOT NULL, "count" integer NOT NULL, CONSTRAINT "PK_839e3179824ff7384aa479357cd" PRIMARY KEY ("theme"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "daily_puzzles" ("day" date NOT NULL, "puzzle_id" character varying(16) NOT NULL, CONSTRAINT "PK_167c44d928d37208021316c5b5e" PRIMARY KEY ("day"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "puzzle_attempts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "puzzle_id" character varying(16) NOT NULL, "mode" character varying(10) NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'active', "progress" smallint NOT NULL DEFAULT '1', "rated" boolean NOT NULL, "hint_used" boolean NOT NULL DEFAULT false, "rating_before" real, "rating_after" real, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_577fd0c1bce693b62f183d00317" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_attempts_user_created" ON "puzzle_attempts" ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzle_attempts_user_puzzle" ON "puzzle_attempts" ("user_id", "puzzle_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_puzzle_ratings" ("user_id" uuid NOT NULL, "rating" real NOT NULL DEFAULT '1500', "rd" real NOT NULL DEFAULT '350', "volatility" real NOT NULL DEFAULT '0.06', "nb" integer NOT NULL DEFAULT '0', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2cb89da2fbb49632b2756bd88ef" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_attempts" ADD CONSTRAINT "FK_9be562f78cde1f15f9b9980d496" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_attempts" ADD CONSTRAINT "FK_b91b0d9247ec4cc0a82072cc349" FOREIGN KEY ("puzzle_id") REFERENCES "puzzles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_puzzle_ratings" ADD CONSTRAINT "FK_2cb89da2fbb49632b2756bd88ef" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    // Поиск задач по темам (themes && ARRAY[...]) — нужен GIN-индекс, TypeORM его сам не создаёт
    await queryRunner.query(
      `CREATE INDEX "IDX_puzzles_themes" ON "puzzles" USING GIN ("themes")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzles_themes"`);
    await queryRunner.query(
      `ALTER TABLE "user_puzzle_ratings" DROP CONSTRAINT "FK_2cb89da2fbb49632b2756bd88ef"`,
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_attempts" DROP CONSTRAINT "FK_b91b0d9247ec4cc0a82072cc349"`,
    );
    await queryRunner.query(
      `ALTER TABLE "puzzle_attempts" DROP CONSTRAINT "FK_9be562f78cde1f15f9b9980d496"`,
    );
    await queryRunner.query(`DROP TABLE "user_puzzle_ratings"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_puzzle_attempts_user_puzzle"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_puzzle_attempts_user_created"`,
    );
    await queryRunner.query(`DROP TABLE "puzzle_attempts"`);
    await queryRunner.query(`DROP TABLE "daily_puzzles"`);
    await queryRunner.query(`DROP TABLE "puzzle_theme_counts"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_puzzles_rating"`);
    await queryRunner.query(`DROP TABLE "puzzles"`);
  }
}

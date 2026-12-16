import { MigrationInterface, QueryRunner } from 'typeorm';

export class GamesAndPositions1797446066836 implements MigrationInterface {
  name = 'GamesAndPositions1797446066836';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "saved_positions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "fen" character varying(100) NOT NULL, "title" character varying(80) NOT NULL, "note" character varying(500) NOT NULL DEFAULT '', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e05b7cdb7ba3bd722e246a5f8ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_saved_positions_user_created" ON "saved_positions" ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "games" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "user_id" uuid NOT NULL, "engine_level" smallint NOT NULL, "user_color" character(1) NOT NULL, "initial_fen" character varying(100) NOT NULL, "moves" text array NOT NULL DEFAULT '{}', "pgn" text NOT NULL DEFAULT '', "result" character varying(7) NOT NULL DEFAULT '*', "termination" character varying(24), "status" character varying(10) NOT NULL DEFAULT 'active', "review" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finished_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_c9b16b62917b5595af982d66337" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_games_user_created" ON "games" ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_positions" ADD CONSTRAINT "FK_60789b5694de83f563a5b785176" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "games" ADD CONSTRAINT "FK_c26f4ceea870c6b52d767c2e24f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "games" DROP CONSTRAINT "FK_c26f4ceea870c6b52d767c2e24f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_positions" DROP CONSTRAINT "FK_60789b5694de83f563a5b785176"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_games_user_created"`);
    await queryRunner.query(`DROP TABLE "games"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_saved_positions_user_created"`,
    );
    await queryRunner.query(`DROP TABLE "saved_positions"`);
  }
}

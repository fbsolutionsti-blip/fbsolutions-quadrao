CREATE TYPE "public"."card_status" AS ENUM('todo', 'doing', 'done');--> statement-breakpoint
CREATE TABLE "weeks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"closed_at" timestamp DEFAULT now() NOT NULL,
	"closed_by" uuid
);
--> statement-breakpoint
ALTER TABLE "cards" ALTER COLUMN "column_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "status" "card_status" DEFAULT 'todo' NOT NULL;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "week_id" uuid;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "position" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_week_id_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."weeks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Dados: a ordem das colunas por cliente vira a ordem das empresas (pelo nome); as outras vão para o fim.
UPDATE "companies" SET "position" = c."position" FROM "columns" c WHERE lower(trim(c."title")) = lower(trim("companies"."name"));--> statement-breakpoint
UPDATE "companies" SET "position" = o."p" FROM (
  SELECT "id", (SELECT coalesce(max("position"), 0) FROM "columns") + 1024 * row_number() OVER (ORDER BY "created_at", "id") AS "p"
  FROM "companies" WHERE "position" = 0
) o WHERE o."id" = "companies"."id";--> statement-breakpoint
-- Status: concluída ou na coluna "Feito" = Feito; etiqueta "Fazendo" = Fazendo; o resto fica A fazer.
UPDATE "cards" SET "status" = 'doing' WHERE "id" IN (
  SELECT cl."card_id" FROM "card_labels" cl JOIN "labels" l ON l."id" = cl."label_id" WHERE lower(trim(l."name")) = 'fazendo'
);--> statement-breakpoint
UPDATE "cards" SET "status" = 'done' WHERE "completed_at" IS NOT NULL
  OR "column_id" IN (SELECT "id" FROM "columns" WHERE lower(trim("title")) = 'feito');--> statement-breakpoint
DELETE FROM "labels" WHERE lower(trim("name")) IN ('a fazer', 'fazendo');

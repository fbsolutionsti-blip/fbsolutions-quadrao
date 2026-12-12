CREATE TABLE "companies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companies_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Leva o cliente digitado (texto) para a tabela de empresas e liga cada tarefa à sua empresa.
INSERT INTO "companies" ("name") SELECT DISTINCT btrim("client") FROM "cards" WHERE btrim("client") <> '' ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "cards" SET "company_id" = c."id" FROM "companies" c WHERE btrim("cards"."client") = c."name";

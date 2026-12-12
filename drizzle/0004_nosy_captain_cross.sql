ALTER TABLE "companies" ADD COLUMN "color" text DEFAULT '#64748b' NOT NULL;--> statement-breakpoint
-- Empresas que já existiam ganham uma cor aleatória da paleta (src/lib/colors.ts).
UPDATE "companies" SET "color" = (ARRAY['#2563eb','#16a34a','#d97706','#9333ea','#db2777','#0891b2','#65a30d','#c2410c','#4f46e5','#0d9488','#a16207','#64748b'])[floor(random() * 12 + 1)::int];

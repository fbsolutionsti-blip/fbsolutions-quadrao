-- Paletas separadas (src/lib/colors.ts): 8 cores só de cliente, 10 só de etiqueta.
-- Clientes já salvos: cada um ganha uma das 8 cores, na ordem em que foi criado (sem repetir até o 8º).
UPDATE "companies" c SET "color" = (ARRAY['#2563eb','#16a34a','#ea580c','#9333ea','#db2777','#0891b2','#ca8a04','#475569'])[((r.n - 1) % 8) + 1]
FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS n FROM "companies") r
WHERE c."id" = r."id";--> statement-breakpoint
-- Etiquetas com cor fora da paleta de etiqueta passam para uma cor de etiqueta (em rodízio).
UPDATE "labels" l SET "color" = (ARRAY['#dc2626','#4f46e5','#0d9488','#65a30d','#d97706','#be123c','#0284c7','#7c3aed','#c026d3','#92400e'])[((r.n - 1) % 10) + 1]
FROM (SELECT "id", row_number() OVER (ORDER BY "name", "id") AS n FROM "labels"
      WHERE "color" NOT IN ('#dc2626','#4f46e5','#0d9488','#65a30d','#d97706','#be123c','#0284c7','#7c3aed','#c026d3','#92400e')) r
WHERE l."id" = r."id";

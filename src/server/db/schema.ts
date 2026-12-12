import {
  boolean,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  date,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["chefe", "dev"]);
export const statusEnum = pgEnum("card_status", ["todo", "doing", "done"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at").notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
});

export const boards = pgTable("boards", {
  id: id(),
  title: text("title").notNull(),
  createdAt: createdAt(),
});

export const columns = pgTable("columns", {
  id: id(),
  boardId: uuid("board_id")
    .notNull()
    .references(() => boards.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  position: doublePrecision("position").notNull(),
});

export const companies = pgTable("companies", {
  id: id(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#64748b"),
  position: doublePrecision("position").notNull().default(0), // ordem das colunas do quadro
  createdAt: createdAt(),
});

/** Fechamento de semana: junta as tarefas concluídas desde o fechamento anterior. */
export const weeks = pgTable("weeks", {
  id: id(),
  closedAt: timestamp("closed_at").notNull().defaultNow(),
  closedBy: uuid("closed_by").references(() => users.id, { onDelete: "set null" }),
});

export const cards = pgTable("cards", {
  id: id(),
  // shortcut: coluna antiga, sem uso desde o quadro por cliente; sai na migração 0008, depois do deploy.
  columnId: uuid("column_id").references(() => columns.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  assigneeId: uuid("assignee_id").references(() => users.id, { onDelete: "set null" }),
  dueDate: date("due_date"),
  status: statusEnum("status").notNull().default("todo"),
  position: doublePrecision("position").notNull(), // ordem dentro de cliente + status
  archived: boolean("archived").notNull().default(false),
  completedAt: timestamp("completed_at"), // concluída: sai do quadro e é apagada 2 meses depois
  weekId: uuid("week_id").references(() => weeks.id, { onDelete: "set null" }), // null = aguardando fechamento
  createdAt: createdAt(),
});

export const labels = pgTable("labels", {
  id: id(),
  boardId: uuid("board_id")
    .notNull()
    .references(() => boards.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull().default("#64748b"),
});

export const cardLabels = pgTable(
  "card_labels",
  {
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    labelId: uuid("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.cardId, t.labelId] })],
);

export const checklistItems = pgTable("checklist_items", {
  id: id(),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  done: boolean("done").notNull().default(false),
  position: doublePrecision("position").notNull(),
});

export const links = pgTable("links", {
  id: id(),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  title: text("title").notNull().default(""),
});

export const files = pgTable("files", {
  id: id(),
  cardId: uuid("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(),
  size: integer("size").notNull(),
  url: text("url").notNull(),
});

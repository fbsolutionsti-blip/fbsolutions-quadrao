export type Role = "chefe" | "dev";
export type User = { id: string; name: string; role: Role };
export type Label = { id: string; name: string; color: string };
export type Company = { id: string; name: string; color: string; position: number };
export type CardStatus = "todo" | "doing" | "done";
export type Week = { id: string; closedAt: string; closedBy: string | null };
export type ChecklistItem = { id: string; text: string; done: boolean; position: number };
export type LinkItem = { id: string; url: string; title: string };
export type FileItem = { id: string; name: string; type: string; size: number; url: string };
export type Card = {
  id: string;
  title: string;
  description: string;
  companyId: string | null;
  status: CardStatus;
  assigneeId: string | null;
  dueDate: string | null;
  position: number;
  createdAt: string;
  completedAt: string | null;
  weekId: string | null; // null = concluída aguardando o fechamento da semana
  labels: Label[];
  checklist: ChecklistItem[];
  links: LinkItem[];
  files: FileItem[];
};
/** As colunas do quadro são os clientes (empresas), na ordem de `position`. */
export type Board = { id: string; title: string; cards: Card[]; labels: Label[]; companies: Company[] };
export type Me = { user: User; users: User[] };

export type AccountType = 'ADMIN' | 'KHIDMA_AGENT';

export interface User {
  id: number;
  username: string;
  accountType: AccountType;
  statut: boolean;
  prenom: string;
  nom: string;
  telephone: string;
  whatsapp: string | null;
  hasAssignment?: boolean;
  assignedResidenceName?: string | null;
}

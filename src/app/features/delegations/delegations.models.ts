import { SpringPage } from '../accommodation/accommodation.models';

export interface DelegationSummary {
  id: number;
  nom: string;
  nombre: number;
}

export interface Guest {
  id: number;
  prenom: string;
  nom: string;
  telephone: string;
  adresse: string | null;
  email: string | null;
  estResponsable: boolean;
  delegation: DelegationSummary;
}

export interface Delegation extends DelegationSummary {
  chef: Guest | null;
  invites: Guest[];
}

export interface EventItem {
  id: number;
  libelle: string;
  dateDebut: string | null;
  dateFin: string | null;
}

export type DelegationPage = SpringPage<Delegation>;

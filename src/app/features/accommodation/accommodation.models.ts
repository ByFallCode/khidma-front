import { User } from '../../core/models/user.model';

export interface StoredResource {
  id: number;
  type: string;
  nom: string;
}

export interface ResidenceSummary {
  id: number;
  libelle: string;
}

export interface PavilionSummary {
  id: number;
  libelle: string;
  residence?: { id: number };
}

export interface Room {
  id: number;
  nombrePlace: number;
  numero: string;
  niveau: number;
  reference: string;
  placeReservee: number;
  pavillon: PavilionSummary;
}

export interface Pavilion {
  id: number;
  libelle: string;
  niveau: number;
  residence: ResidenceSummary;
  chambres: Room[];
}

export interface Residence {
  id: number;
  libelle: string;
  adresse: string;
  telephoneResidence: string;
  archive: boolean;
  image: StoredResource | null;
  responsable: User | null;
  pavillons: Pavilion[];
}

export interface SpringPage<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

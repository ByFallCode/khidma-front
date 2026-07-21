import { SpringPage, ResidenceSummary, Room } from '../accommodation/accommodation.models';
import { DelegationSummary, EventItem, Guest } from '../delegations/delegations.models';
import { Host, RoomManager } from '../reception/reception.models';

export interface Reservation {
  id: number;
  createdAt: string;
  updatedAt: string;
  dateEntree: string;
  dateSortie: string;
  dateSortieProvisoire: string;
  statut: boolean | null;
  presence: boolean | null;
  evenement: EventItem;
  chambre: Room;
  invite: Guest;
  accueillant: Host | null;
  responsable: RoomManager | null;
}

export interface ReservationGuestPayload {
  prenom: string;
  nom: string;
  telephone: string;
  chambre: { id: number };
  accueillant?: { id: number };
  responsable?: { id: number };
  presence: boolean | null;
}

export interface ReservationBatchPayload {
  period: { entree: string; sortie: string };
  evenement: { id: number };
  delegation: DelegationSummary | null;
  invites: ReservationGuestPayload[];
}

export interface ReservationUpdatePayload {
  id: number;
  dateEntree: string;
  dateSortie: string;
  presence: boolean;
  chambre: { id: number };
  accueillant: { id: number };
  responsable: { id: number };
}

export interface ReservationFilters {
  year: number;
  event: number;
  residence: number;
  presence: number;
}

export type ReservationPage = SpringPage<Reservation>;
export type { ResidenceSummary };

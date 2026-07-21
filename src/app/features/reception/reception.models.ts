import { User } from '../../core/models/user.model';
import { Residence, ResidenceSummary, SpringPage } from '../accommodation/accommodation.models';

export interface Host {
  id: number;
  utilisateur: User;
  residence: ResidenceSummary;
}

export interface RoomManager {
  id: number;
  prenom: string;
  nom: string;
  telephone: string;
  residence: Residence;
  chambres: null;
}

export type HostPage = SpringPage<Host>;
export type RoomManagerPage = SpringPage<RoomManager>;

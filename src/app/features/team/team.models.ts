import { AccountType, User } from '../../core/models/user.model';
import { ResidenceSummary, SpringPage } from '../accommodation/accommodation.models';

export type Responsibility =
  'RESPONSABLE_RESIDENCE' | 'ACCUEILLANT' | 'RESPONSABLE_DELEGATION' | 'CHEF_CHAMBRE';

export type DayOfWeek =
  'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface Role {
  id: number;
  libelle: AccountType;
}

export interface RotationSlot {
  id?: number;
  dayOfWeek: DayOfWeek | null;
  fromTime: string;
  toTime: string;
}

export interface Assignment {
  id: number;
  agent: User;
  residence: ResidenceSummary;
  responsibilities: Responsibility[];
  rotationSlots: RotationSlot[];
  startDate: string | null;
  endDate: string | null;
}

export type UserPage = SpringPage<User>;
export type AssignmentPage = SpringPage<Assignment>;

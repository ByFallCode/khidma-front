import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Delegation, DelegationPage, EventItem, Guest } from './delegations.models';

export interface GuestPayload {
  prenom: string;
  nom: string;
  telephone: string;
  adresse: string | null;
  email: string | null;
}

export interface DelegationPayload {
  id?: number;
  nom: string;
  nombre: number;
  chef: GuestPayload;
  invites: GuestPayload[];
}

export interface EventPayload {
  id?: number;
  libelle: string;
  dateDebut: string | null;
  dateFin: string | null;
}

@Injectable({ providedIn: 'root' })
export class DelegationsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  delegations(page: number) {
    const params = new HttpParams().set('page', page).set('size', 10);
    return this.http.get<DelegationPage>(`${this.baseUrl}/delegations`, { params });
  }

  delegation(id: number) {
    return this.http.get<Delegation>(`${this.baseUrl}/delegations/${id}`);
  }

  createDelegation(payload: DelegationPayload) {
    return this.http.post<Delegation>(`${this.baseUrl}/delegations`, payload);
  }

  updateDelegation(payload: DelegationPayload) {
    return this.http.put<Delegation>(`${this.baseUrl}/delegations`, payload);
  }

  deleteDelegation(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/delegations/${id}`);
  }

  addGuest(delegationId: number, payload: GuestPayload) {
    return this.http.post<Guest>(`${this.baseUrl}/invites`, {
      ...payload,
      estResponsable: false,
      delegation: { id: delegationId },
    });
  }

  updateGuest(guest: Guest, payload: GuestPayload) {
    return this.http.put<Guest>(`${this.baseUrl}/invites/${guest.id}`, {
      ...payload,
      estResponsable: guest.estResponsable,
      delegation: { id: guest.delegation.id },
    });
  }

  deleteGuest(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/invites/${id}`);
  }

  events() {
    return this.http.get<EventItem[]>(`${this.baseUrl}/evenements`);
  }

  saveEvent(payload: EventPayload) {
    return this.http.post<EventItem>(`${this.baseUrl}/evenements`, payload);
  }

  deleteEvent(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/evenements/${id}`);
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Residence } from '../accommodation/accommodation.models';
import { Host, HostPage, RoomManager, RoomManagerPage } from './reception.models';

export interface HostPayload {
  id?: number;
  utilisateur: { prenom: string; nom: string; telephone: string };
  residence: { id: number };
}

export interface RoomManagerPayload {
  id?: number;
  prenom: string;
  nom: string;
  telephone: string;
  residence: { id: number };
  chambres: { id: number }[];
}

@Injectable({ providedIn: 'root' })
export class ReceptionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  residences() {
    return this.http.get<Residence[]>(`${this.baseUrl}/residences`);
  }

  hosts(page: number, residence: number | null, search = '') {
    let params = new HttpParams()
      .set('page', page)
      .set('size', 12)
      .set('residence', residence ?? -1);
    if (search.trim()) params = params.set('search', search.trim());
    return this.http.get<HostPage>(`${this.baseUrl}/accueillants`, { params });
  }

  saveHost(payload: HostPayload) {
    return payload.id
      ? this.http.put<Host>(`${this.baseUrl}/accueillants`, payload)
      : this.http.post<Host>(`${this.baseUrl}/accueillants`, payload);
  }

  deleteHost(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/accueillants/${id}`);
  }

  managers(page: number, residence: number | null, search = '') {
    let params = new HttpParams()
      .set('page', page)
      .set('size', 12)
      .set('residence', residence ?? -1);
    if (search.trim()) params = params.set('search', search.trim());
    return this.http.get<RoomManagerPage>(`${this.baseUrl}/responsables`, { params });
  }

  saveManager(payload: RoomManagerPayload) {
    return this.http.post<RoomManager>(`${this.baseUrl}/responsables`, payload);
  }

  deleteManager(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/responsables/${id}`);
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Residence, Room } from '../accommodation/accommodation.models';
import { DelegationPage, EventItem } from '../delegations/delegations.models';
import { HostPage, RoomManagerPage } from '../reception/reception.models';
import {
  Reservation,
  ReservationBatchPayload,
  ReservationFilters,
  ReservationPage,
  ReservationUpdatePayload,
} from './reservations.models';

@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  reservations(page: number, filters: ReservationFilters) {
    const params = new HttpParams()
      .set('page', page)
      .set('size', 15)
      .set('year', filters.year)
      .set('event', filters.event)
      .set('residence', filters.residence)
      .set('presence', filters.presence);
    return this.http.get<ReservationPage>(`${this.baseUrl}/reservations`, { params });
  }

  allReservations(filters: ReservationFilters) {
    const request = (page: number) => {
      const params = new HttpParams()
        .set('page', page)
        .set('size', 100)
        .set('year', filters.year)
        .set('event', filters.event)
        .set('residence', filters.residence)
        .set('presence', filters.presence);
      return this.http.get<ReservationPage>(`${this.baseUrl}/reservations`, { params });
    };
    return request(0).pipe(
      switchMap((first) => {
        if (first.totalPages <= 1)
          return of({
            ...first,
            size: first.content.length,
            totalPages: first.content.length ? 1 : 0,
          });
        return forkJoin(
          Array.from({ length: first.totalPages - 1 }, (_, index) => request(index + 1)),
        ).pipe(
          map((pages) => ({
            ...first,
            content: [first, ...pages].flatMap((page) => page.content),
            size: first.totalElements,
            number: 0,
            first: true,
            last: true,
            totalPages: 1,
          })),
        );
      }),
    );
  }

  conflictCandidates(year: number) {
    const params = new HttpParams()
      .set('page', 0)
      .set('size', 100)
      .set('year', year)
      .set('event', -1)
      .set('residence', -1)
      .set('presence', -1);
    return this.http.get<ReservationPage>(`${this.baseUrl}/reservations`, { params });
  }

  create(payload: ReservationBatchPayload) {
    return this.http.post<Reservation[]>(`${this.baseUrl}/reservations`, payload);
  }

  update(payload: ReservationUpdatePayload) {
    return this.http.put<Reservation>(`${this.baseUrl}/reservations`, payload);
  }

  delete(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/reservations/${id}`);
  }

  residences() {
    return this.http.get<Residence[]>(`${this.baseUrl}/residences`);
  }
  events() {
    return this.http.get<EventItem[]>(`${this.baseUrl}/evenements`);
  }

  delegations() {
    const params = new HttpParams().set('page', 0).set('size', 100);
    return this.http.get<DelegationPage>(`${this.baseUrl}/delegations`, { params });
  }

  availableRooms(residenceId: number, from: string, to: string) {
    return this.http.get<Room[]>(
      `${this.baseUrl}/chambres/residence/${residenceId}/disponible/${encodeURIComponent(from)}/${encodeURIComponent(to)}`,
    );
  }

  hosts(residenceId: number) {
    const params = new HttpParams().set('page', 0).set('size', 100).set('residence', residenceId);
    return this.http.get<HostPage>(`${this.baseUrl}/accueillants`, { params });
  }

  managers(residenceId: number) {
    const params = new HttpParams().set('page', 0).set('size', 200).set('residence', residenceId);
    return this.http.get<RoomManagerPage>(`${this.baseUrl}/responsables`, { params });
  }

  export(
    residenceId: number,
    filters: ReservationFilters,
    format: 'xlsx' | 'pdf',
    locale: 'fr' | 'ar',
  ) {
    const params = new HttpParams()
      .set('year', filters.year)
      .set('event', filters.event)
      .set('presence', filters.presence)
      .set('locale', locale);
    const segment = format === 'pdf' ? 'exportation/pdf/residence' : 'exportation/residence';
    return this.http.get(`${this.baseUrl}/reservations/${segment}/${residenceId}`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }
}

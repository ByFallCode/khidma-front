import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Residence } from '../accommodation/accommodation.models';
import { ReservationFilters, ReservationPage } from '../reservations/reservations.models';
import { AvailableRoomStats, TotalStats } from './dashboard.models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  residences() {
    return this.http.get<Residence[]>(`${this.baseUrl}/residences`);
  }
  totals(residenceId: number) {
    return this.http.get<TotalStats>(`${this.baseUrl}/stats/${residenceId}`);
  }
  availableRooms(residenceId: number) {
    return this.http.get<AvailableRoomStats[]>(`${this.baseUrl}/stats/${residenceId}/chambres`);
  }

  recentReservations(residenceId = -1) {
    const filters: ReservationFilters = {
      year: -1,
      event: -1,
      residence: residenceId,
      presence: -1,
    };
    const params = new HttpParams()
      .set('page', 0)
      .set('size', 5)
      .set('year', filters.year)
      .set('event', filters.event)
      .set('residence', filters.residence)
      .set('presence', filters.presence);
    return this.http.get<ReservationPage>(`${this.baseUrl}/reservations`, { params });
  }
}

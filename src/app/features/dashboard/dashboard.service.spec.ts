import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DashboardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads totals from the residence-scoped stats route', () => {
    service.totals(4).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/stats/4`);
    expect(request.request.method).toBe('GET');
    request.flush({ pavillons: 2, chambres: 12, delegations: 3, reservations: 18 });
  });

  it('loads the 30-day room availability breakdown', () => {
    service.availableRooms(4).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/stats/4/chambres`);
    expect(request.request.method).toBe('GET');
    request.flush([{ pavillon: 'Nord', chambres: 5 }]);
  });

  it('requests only five recent reservations for the selected residence', () => {
    service.recentReservations(4).subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/reservations`);
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('5');
    expect(request.request.params.get('residence')).toBe('4');
    expect(request.request.params.get('year')).toBe('-1');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 5,
      number: 0,
      first: true,
      last: true,
      empty: true,
    });
  });

  it('requests recent reservations from every residence for the admin dashboard', () => {
    service.recentReservations().subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/reservations`);
    expect(request.request.params.get('size')).toBe('5');
    expect(request.request.params.get('residence')).toBe('-1');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 5,
      number: 0,
      first: true,
      last: true,
      empty: true,
    });
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ReservationsService } from './reservations.service';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReservationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends every Laravel list filter including -1 values', () => {
    service.reservations(2, { year: 2026, event: 4, residence: 3, presence: -1 }).subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/reservations`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('15');
    expect(request.request.params.get('year')).toBe('2026');
    expect(request.request.params.get('event')).toBe('4');
    expect(request.request.params.get('residence')).toBe('3');
    expect(request.request.params.get('presence')).toBe('-1');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 15,
      number: 2,
      first: false,
      last: true,
      empty: true,
    });
  });

  it('uses the availability route with ISO dates in path segments', () => {
    service.availableRooms(7, '2026-08-01', '2026-08-03').subscribe();
    const request = http.expectOne(
      `${environment.apiUrl}/chambres/residence/7/disponible/2026-08-01/2026-08-03`,
    );
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('loads up to 100 reservations to detect guest date conflicts', () => {
    service.conflictCandidates(2026).subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/reservations`);
    expect(request.request.params.get('year')).toBe('2026');
    expect(request.request.params.get('size')).toBe('100');
    expect(request.request.params.get('event')).toBe('-1');
    expect(request.request.params.get('residence')).toBe('-1');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 100,
      number: 0,
      first: true,
      last: true,
      empty: true,
    });
  });

  it('combines every Laravel page before grouping reservations by delegation', () => {
    service
      .allReservations({ year: -1, event: -1, residence: -1, presence: -1 })
      .subscribe((result) => {
        expect(result.content.map((item) => item.id)).toEqual([1, 2]);
        expect(result.totalPages).toBe(1);
      });
    const first = http.expectOne(
      (item) =>
        item.url === `${environment.apiUrl}/reservations` && item.params.get('page') === '0',
    );
    first.flush({
      content: [{ id: 1 }],
      totalPages: 2,
      totalElements: 2,
      size: 100,
      number: 0,
      first: true,
      last: false,
      empty: false,
    });
    const second = http.expectOne(
      (item) =>
        item.url === `${environment.apiUrl}/reservations` && item.params.get('page') === '1',
    );
    second.flush({
      content: [{ id: 2 }],
      totalPages: 2,
      totalElements: 2,
      size: 100,
      number: 1,
      first: false,
      last: true,
      empty: false,
    });
  });

  it('creates a reservation batch with the exact nested payload', () => {
    const payload = {
      period: { entree: '2026-08-01', sortie: '2026-08-03' },
      evenement: { id: 2 },
      delegation: null,
      invites: [
        { prenom: 'Awa', nom: 'Fall', telephone: '770000001', chambre: { id: 8 }, presence: true },
      ],
    };
    service.create(payload).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/reservations`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush([]);
  });

  it('requests a localized PDF export as a blob', () => {
    service.export(3, { year: 2026, event: 2, residence: 3, presence: 1 }, 'pdf', 'ar').subscribe();
    const request = http.expectOne(
      (item) => item.url === `${environment.apiUrl}/reservations/exportation/pdf/residence/3`,
    );
    expect(request.request.responseType).toBe('blob');
    expect(request.request.params.get('locale')).toBe('ar');
    expect(request.request.params.get('presence')).toBe('1');
    request.flush(new Blob());
  });
});

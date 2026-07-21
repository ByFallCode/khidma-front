import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { DelegationsService } from './delegations.service';

describe('DelegationsService', () => {
  let service: DelegationsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DelegationsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the Laravel delegation pagination contract', () => {
    service.delegations(2).subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/delegations`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('10');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 10,
      number: 2,
      first: false,
      last: true,
      empty: true,
    });
  });

  it('loads one delegation directly for contextual navigation', () => {
    service.delegation(12).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/delegations/12`);
    expect(request.request.method).toBe('GET');
    request.flush({ id: 12, nom: 'Dakar', nombre: 4, chef: null, invites: [] });
  });

  it('adds a guest with the nested delegation identifier', () => {
    const guest = {
      prenom: 'Awa',
      nom: 'Diop',
      telephone: '770000001',
      adresse: null,
      email: null,
    };
    service.addGuest(8, guest).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/invites`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      ...guest,
      estResponsable: false,
      delegation: { id: 8 },
    });
    request.flush({});
  });

  it('deletes a guest through the protected Laravel route', () => {
    service.deleteGuest(14).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/invites/14`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
  });

  it('updates a guest while preserving its delegation and role', () => {
    const guest = {
      id: 14,
      prenom: 'Awa',
      nom: 'Diop',
      telephone: '770000001',
      adresse: null,
      email: null,
      estResponsable: true,
      delegation: { id: 8, nom: 'Dakar', nombre: 4 },
    };
    const payload = {
      prenom: 'Awa',
      nom: 'Fall',
      telephone: '770000009',
      adresse: null,
      email: null,
    };

    service.updateGuest(guest, payload).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/invites/14`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      prenom: 'Awa',
      nom: 'Fall',
      telephone: '770000009',
      adresse: null,
      email: null,
      estResponsable: true,
      delegation: { id: 8 },
    });
    request.flush(guest);
  });

  it('updates an event through POST with its id in the payload', () => {
    const event = { id: 4, libelle: 'Grand Magal', dateDebut: '2026-08-01', dateFin: '2026-08-03' };
    service.saveEvent(event).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/evenements`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(event);
    request.flush({});
  });
});

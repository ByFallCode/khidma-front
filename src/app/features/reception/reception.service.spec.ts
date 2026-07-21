import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ReceptionService } from './reception.service';

describe('ReceptionService', () => {
  let service: ReceptionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ReceptionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the host residence filter expected by Laravel', () => {
    service.hosts(1, 7, 'Ndiaye').subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/accueillants`);
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('size')).toBe('12');
    expect(request.request.params.get('residence')).toBe('7');
    expect(request.request.params.get('search')).toBe('Ndiaye');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 12,
      number: 1,
      first: false,
      last: true,
      empty: true,
    });
  });

  it('updates a host through the non-parametrized PUT route', () => {
    const payload = {
      id: 3,
      utilisateur: { prenom: 'Awa', nom: 'Fall', telephone: '770000000' },
      residence: { id: 2 },
    };
    service.saveHost(payload).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/accueillants`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush({});
  });

  it('sends room identifiers when saving a room manager', () => {
    const payload = {
      prenom: 'Moussa',
      nom: 'Diop',
      telephone: '771111111',
      residence: { id: 2 },
      chambres: [{ id: 8 }, { id: 9 }],
    };
    service.saveManager(payload).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/responsables`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({});
  });
});

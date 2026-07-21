import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { TeamService } from './team.service';

describe('TeamService', () => {
  let service: TeamService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TeamService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the Laravel user pagination contract', () => {
    service.users(2, 'Fall', 'KHIDMA_AGENT', 100).subscribe();
    const request = http.expectOne((item) => item.url === `${environment.apiUrl}/utilisateurs`);
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('100');
    expect(request.request.params.get('search')).toBe('Fall');
    expect(request.request.params.get('accountType')).toBe('KHIDMA_AGENT');
    request.flush({
      content: [],
      totalPages: 0,
      totalElements: 0,
      size: 100,
      number: 2,
      first: false,
      last: true,
      empty: true,
    });
  });

  it('sends assignment identifiers and responsibilities without Spring wrappers', () => {
    const payload = {
      agentId: 4,
      residenceId: 2,
      responsibilities: ['ACCUEILLANT'],
      startDate: null,
      endDate: null,
      rotationSlots: [],
    };
    service.createAssignment(payload).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/assignments`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({});
  });
});

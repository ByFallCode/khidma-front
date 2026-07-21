import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

function jwt(payload: object): string {
  const encoded = btoa(JSON.stringify(payload))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `header.${encoded}.signature`;
}

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('updates authentication reactively after login', () => {
    expect(auth.isAuthenticated()).toBe(false);

    auth.login({ username: '770000000', password: 'secret' }).subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({
      token: jwt({
        sub: '770000000',
        roles: ['ROLE_ADMIN'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.claims()?.sub).toBe('770000000');
  });

  it('updates the current user and token after a profile change', () => {
    auth
      .updateOwnProfile({
        prenom: 'Awa',
        nom: 'Diop',
        telephone: '771111111',
        whatsapp: '781111111',
      })
      .subscribe();

    const request = http.expectOne(`${environment.apiUrl}/utilisateurs/me`);
    expect(request.request.method).toBe('PUT');
    request.flush({
      user: {
        id: 1,
        username: '771111111',
        accountType: 'ADMIN',
        statut: true,
        prenom: 'Awa',
        nom: 'Diop',
        telephone: '771111111',
        whatsapp: '781111111',
      },
      token: jwt({
        sub: '771111111',
        roles: ['ROLE_ADMIN'],
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });

    expect(auth.displayName()).toBe('Awa Diop');
    expect(auth.claims()?.sub).toBe('771111111');
  });
});

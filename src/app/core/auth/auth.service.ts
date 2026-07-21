import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../models/user.model';
import { AuthClaims, LoginRequest, LoginResponse } from './auth.models';

const TOKEN_KEY = 'mk_access_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenState = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  private readonly userState = signal<User | null>(null);

  readonly user = this.userState.asReadonly();
  readonly claims = computed(() => this.decodeToken(this.token));
  readonly isAuthenticated = computed(() => {
    const claims = this.claims();
    return !!claims && claims.exp * 1000 > Date.now();
  });
  readonly displayName = computed(() => {
    const user = this.userState();
    return user ? `${user.prenom} ${user.nom}`.trim() : (this.claims()?.sub ?? '');
  });

  get token(): string | null {
    return this.tokenState();
  }

  login(credentials: LoginRequest) {
    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, credentials)
      .pipe(tap(({ token }) => this.storeToken(token)));
  }

  loadAccount() {
    return this.http
      .get<User>(`${environment.apiUrl}/utilisateurs/info`)
      .pipe(tap((user) => this.userState.set(user)));
  }

  updateOwnProfile(profile: Pick<User, 'prenom' | 'nom' | 'telephone' | 'whatsapp'>) {
    return this.http
      .put<{ user: User; token: string }>(`${environment.apiUrl}/utilisateurs/me`, profile)
      .pipe(
        tap(({ user, token }) => {
          this.userState.set(user);
          this.storeToken(token);
        }),
      );
  }

  changeOwnPassword(currentPassword: string, newPassword: string) {
    return this.http.put<void>(`${environment.apiUrl}/utilisateurs/me/password`, {
      currentPassword,
      newPassword,
    });
  }

  logout(redirect = true): void {
    localStorage.removeItem(TOKEN_KEY);
    this.tokenState.set(null);
    this.userState.set(null);
    if (redirect) {
      void this.router.navigate(['/connexion']);
    }
  }

  private storeToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    this.tokenState.set(token);
  }

  private decodeToken(token: string | null): AuthClaims | null {
    if (!token) return null;
    try {
      const rawPayload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = rawPayload.padEnd(Math.ceil(rawPayload.length / 4) * 4, '=');
      const json = decodeURIComponent(
        atob(payload)
          .split('')
          .map((character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`)
          .join(''),
      );
      return JSON.parse(json) as AuthClaims;
    } catch {
      return null;
    }
  }
}

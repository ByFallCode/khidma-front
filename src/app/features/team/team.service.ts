import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { User } from '../../core/models/user.model';
import { Residence } from '../accommodation/accommodation.models';
import { Assignment, AssignmentPage, Role, RotationSlot, UserPage } from './team.models';

export interface CreateUserPayload {
  prenom: string;
  nom: string;
  telephone: string;
  whatsapp: string | null;
  password: string | null;
  accountType: 'ADMIN' | 'KHIDMA_AGENT';
}

export interface AssignmentPayload {
  agentId: number;
  residenceId: number;
  responsibilities: string[];
  startDate: string | null;
  endDate: string | null;
  rotationSlots: Omit<RotationSlot, 'id'>[];
}

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  users(page: number, search = '', accountType = '', size = 12) {
    let params = new HttpParams().set('page', page).set('size', Math.min(size, 100));
    if (search.trim()) params = params.set('search', search.trim());
    if (accountType) params = params.set('accountType', accountType);
    return this.http.get<UserPage>(`${this.baseUrl}/utilisateurs`, { params });
  }

  createUser(payload: CreateUserPayload) {
    return this.http.post<User>(`${this.baseUrl}/utilisateurs`, payload);
  }

  toggleUser(userId: number) {
    return this.http.put<User>(`${this.baseUrl}/utilisateurs/statut/${userId}`, null);
  }

  changePassword(userId: number, password: string) {
    return this.http.put<void>(`${this.baseUrl}/utilisateurs/${userId}/password`, { password });
  }

  roles() {
    return this.http.get<Role[]>(`${this.baseUrl}/roles`);
  }

  residences() {
    return this.http.get<Residence[]>(`${this.baseUrl}/residences`);
  }

  assignments(residenceId: number, page: number, search = '') {
    let params = new HttpParams().set('residenceId', residenceId).set('page', page).set('size', 12);
    if (search.trim()) params = params.set('search', search.trim());
    return this.http.get<AssignmentPage>(`${this.baseUrl}/assignments`, { params });
  }

  createAssignment(payload: AssignmentPayload) {
    return this.http.post<Assignment>(`${this.baseUrl}/assignments`, payload);
  }

  updateAssignment(id: number, payload: AssignmentPayload) {
    return this.http.put<Assignment>(`${this.baseUrl}/assignments/${id}`, payload);
  }

  deleteAssignment(id: number) {
    return this.http.delete<void>(`${this.baseUrl}/assignments/${id}`);
  }
}

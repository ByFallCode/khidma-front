import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Pavilion, Residence, Room, SpringPage, StoredResource } from './accommodation.models';

export interface ResidenceFormValue {
  libelle: string;
  adresse: string;
  telephoneResidence: string;
  prenom: string;
  nom: string;
  telephone: string;
  whatsapp: string | null;
}

export interface PavilionFormValue {
  libelle: string;
  niveau: number;
}

export interface RoomFormValue {
  numero: string;
  niveau: number;
  nombrePlace: number;
}

@Injectable({ providedIn: 'root' })
export class AccommodationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  residences() {
    return this.http.get<Residence[]>(`${this.baseUrl}/residences`);
  }

  createResidence(value: ResidenceFormValue, image: File | null) {
    const body = new FormData();
    Object.entries(value).forEach(([key, item]) => {
      if (item !== null) body.append(key, String(item));
    });
    if (image) body.append('image', image);
    return this.http.post<Residence>(`${this.baseUrl}/residences`, body);
  }

  updateResidence(residence: Residence, value: ResidenceFormValue) {
    return this.http.put<Residence>(`${this.baseUrl}/residences`, {
      id: residence.id,
      libelle: value.libelle,
      adresse: value.adresse,
      telephoneResidence: value.telephoneResidence,
      prenom: value.prenom,
      nom: value.nom,
      telephone: value.telephone,
      whatsapp: value.whatsapp,
    });
  }

  createPavilion(residenceId: number, value: PavilionFormValue) {
    return this.http.post<Pavilion>(`${this.baseUrl}/pavillons`, {
      ...value,
      residence: { id: residenceId },
      chambres: [],
    });
  }

  updatePavilion(id: number, value: PavilionFormValue) {
    return this.http.put<Pavilion>(`${this.baseUrl}/pavillons/${id}`, value);
  }

  rooms(pavilionId: number, page: number, size = 12) {
    const params = new HttpParams().set('page', page).set('size', Math.min(size, 100));
    return this.http.get<SpringPage<Room>>(`${this.baseUrl}/chambres/pavillon/${pavilionId}`, {
      params,
    });
  }

  createRoom(pavilionId: number, value: RoomFormValue) {
    return this.http.post<Room>(`${this.baseUrl}/chambres`, {
      ...value,
      pavillon: { id: pavilionId },
    });
  }

  updateRoom(room: Room, pavilionId: number, value: RoomFormValue) {
    return this.http.put<Room>(`${this.baseUrl}/chambres`, {
      id: room.id,
      ...value,
      pavillon: { id: pavilionId },
    });
  }

  imageUrl(resource: StoredResource | null): string | null {
    return resource ? `${this.baseUrl}/ressources/${resource.id}` : null;
  }
}

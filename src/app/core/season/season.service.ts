import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

interface SeasonEvent {
  id: number;
  libelle: string;
  dateDebut: string | null;
  dateFin: string | null;
}

@Injectable({ providedIn: 'root' })
export class SeasonService {
  private readonly http = inject(HttpClient);
  private readonly events = signal<SeasonEvent[]>([]);
  private readonly loaded = signal(false);
  readonly current = computed(() => {
    const today = new Date().toISOString().slice(0, 10);
    const events = this.events();
    return (
      events.find(
        (event) =>
          event.dateDebut && event.dateDebut <= today && (!event.dateFin || event.dateFin >= today),
      ) ??
      events
        .filter((event) => event.dateDebut && event.dateDebut >= today)
        .sort((a, b) => (a.dateDebut ?? '').localeCompare(b.dateDebut ?? ''))[0] ??
      events[0] ??
      null
    );
  });

  load(): void {
    if (this.loaded()) return;
    this.loaded.set(true);
    this.http.get<SeasonEvent[]>(`${environment.apiUrl}/evenements`).subscribe({
      next: (events) => this.events.set(events),
      error: () => this.loaded.set(false),
    });
  }
}

import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { EventItem } from '../delegations/delegations.models';
import { DelegationsService, EventPayload } from '../delegations/delegations.service';

@Component({
  selector: 'app-events-page',
  imports: [ReactiveFormsModule],
  templateUrl: './events.page.html',
  styleUrl: './events.page.scss',
})
export class EventsPage implements OnInit {
  private readonly api = inject(DelegationsService);
  protected readonly events = signal<EventItem[]>([]);
  protected readonly editing = signal<EventItem | null>(null);
  protected readonly duplicating = signal<EventItem | null>(null);
  protected readonly dialogOpen = signal(false);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly form = new FormGroup({
    libelle: new FormControl('', { nonNullable: true, validators: Validators.required }),
    dateDebut: new FormControl('', { nonNullable: true }),
    dateFin: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.loadEvents();
  }

  protected openEvent(event: EventItem | null = null): void {
    this.editing.set(event);
    this.duplicating.set(null);
    this.form.reset({
      libelle: event?.libelle ?? '',
      dateDebut: event?.dateDebut ?? '',
      dateFin: event?.dateFin ?? '',
    });
    this.error.set('');
    this.dialogOpen.set(true);
  }

  protected duplicateEvent(event: EventItem): void {
    this.editing.set(null);
    this.duplicating.set(event);
    this.form.reset({
      libelle: `${event.libelle} (copie)`,
      dateDebut: event.dateDebut ?? '',
      dateFin: event.dateFin ?? '',
    });
    this.error.set('');
    this.dialogOpen.set(true);
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialogOpen.set(false);
  }

  protected saveEvent(): void {
    if (this.form.invalid) return this.form.markAllAsTouched();
    const value = this.form.getRawValue();
    if (value.dateDebut && value.dateFin && value.dateFin < value.dateDebut) {
      this.error.set('La date de fin doit être après la date de début.');
      return;
    }
    const payload: EventPayload = {
      id: this.editing()?.id,
      libelle: value.libelle,
      dateDebut: value.dateDebut || null,
      dateFin: value.dateFin || null,
    };
    this.saving.set(true);
    this.error.set('');
    this.api
      .saveEvent(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.dialogOpen.set(false);
          this.success.set(
            this.editing()
              ? 'Événement modifié.'
              : this.duplicating()
                ? 'Événement dupliqué.'
                : 'Événement ajouté.',
          );
          this.editing.set(null);
          this.duplicating.set(null);
          this.loadEvents();
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected deleteEvent(event: EventItem): void {
    if (!confirm(`Supprimer l’événement « ${event.libelle} » ?`)) return;
    this.error.set('');
    this.api.deleteEvent(event.id).subscribe({
      next: () => {
        this.success.set('Événement supprimé.');
        this.loadEvents();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  protected formatDate(date: string | null): string {
    if (!date) return 'Non définie';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
  }

  private loadEvents(): void {
    this.loading.set(true);
    this.api
      .events()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (events) => this.events.set(events),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }
}

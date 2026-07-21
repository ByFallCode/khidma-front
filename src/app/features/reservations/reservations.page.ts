import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { Residence, Room } from '../accommodation/accommodation.models';
import { Delegation, EventItem, Guest } from '../delegations/delegations.models';
import {
  DelegationPayload,
  DelegationsService,
  GuestPayload,
} from '../delegations/delegations.service';
import { Host, RoomManager } from '../reception/reception.models';
import {
  Reservation,
  ReservationBatchPayload,
  ReservationFilters,
  ReservationGuestPayload,
  ReservationPage,
  ReservationUpdatePayload,
} from './reservations.models';
import { ReservationsService } from './reservations.service';

type Dialog = 'batch' | 'edit' | 'delegation' | null;
type DelegationBooking = { delegation: Guest['delegation']; reservations: Reservation[] };
type GuestForm = FormGroup<{
  prenom: FormControl<string>;
  nom: FormControl<string>;
  telephone: FormControl<string>;
  adresse: FormControl<string>;
  email: FormControl<string>;
}>;
type BookingRow = FormGroup<{
  guestId: FormControl<number>;
  selected: FormControl<boolean>;
  roomId: FormControl<number | null>;
  presence: FormControl<boolean | null>;
}>;

@Component({
  selector: 'app-reservations-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reservations.page.html',
})
export class ReservationsPage implements OnInit {
  private readonly api = inject(ReservationsService);
  private readonly delegationApi = inject(DelegationsService);
  private readonly router = inject(Router);
  protected readonly page = signal<ReservationPage | null>(null);
  protected readonly residences = signal<Residence[]>([]);
  protected readonly events = signal<EventItem[]>([]);
  protected readonly delegations = signal<Delegation[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly hosts = signal<Host[]>([]);
  protected readonly managers = signal<RoomManager[]>([]);
  protected readonly filters = signal<ReservationFilters>({
    year: -1,
    event: -1,
    residence: -1,
    presence: -1,
  });
  protected readonly selectedDelegationId = signal<number | null>(null);
  protected readonly dialog = signal<Dialog>(null);
  protected readonly editing = signal<Reservation | null>(null);
  protected readonly loading = signal(true);
  protected readonly availabilityLoading = signal(false);
  protected readonly availabilityChecked = signal(false);
  protected readonly saving = signal(false);
  protected readonly exporting = signal(false);
  protected readonly filtersOpen = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly delegationBookings = computed(() => {
    const groups = new Map<number, DelegationBooking>();
    for (const reservation of this.page()?.content ?? []) {
      const delegation = reservation.invite.delegation;
      const group = groups.get(delegation.id);
      if (group) group.reservations.push(reservation);
      else groups.set(delegation.id, { delegation, reservations: [reservation] });
    }
    return [...groups.values()].sort((a, b) =>
      a.delegation.nom.localeCompare(b.delegation.nom, 'fr'),
    );
  });
  protected readonly selectedBooking = computed(
    () =>
      this.delegationBookings().find(
        (item) => item.delegation.id === this.selectedDelegationId(),
      ) ?? null,
  );
  protected readonly selectedGuestsCount = computed(
    () => this.bookingRows.controls.filter((row) => row.controls.selected.value).length,
  );
  protected readonly years = computed(() => {
    const values = new Set<number>([new Date().getFullYear()]);
    this.events().forEach((event) => {
      if (event.dateDebut) values.add(Number(event.dateDebut.slice(0, 4)));
    });
    this.page()?.content.forEach((item) => values.add(Number(item.dateEntree.slice(0, 4))));
    return [...values].filter(Boolean).sort((a, b) => b - a);
  });

  protected readonly bookingForm = new FormGroup({
    entree: new FormControl('', { nonNullable: true, validators: Validators.required }),
    sortie: new FormControl('', { nonNullable: true, validators: Validators.required }),
    eventId: new FormControl<number | null>(null, Validators.required),
    residenceId: new FormControl<number | null>(null, Validators.required),
    delegationId: new FormControl<number | null>(null, Validators.required),
    hostId: new FormControl<number | null>(null, Validators.required),
    managerId: new FormControl<number | null>(null, Validators.required),
    rows: new FormArray<BookingRow>([]),
  });
  protected readonly editForm = new FormGroup({
    entree: new FormControl('', { nonNullable: true, validators: Validators.required }),
    sortie: new FormControl('', { nonNullable: true, validators: Validators.required }),
    roomId: new FormControl<number | null>(null, Validators.required),
    hostId: new FormControl<number | null>(null, Validators.required),
    managerId: new FormControl<number | null>(null, Validators.required),
    presence: new FormControl(false, { nonNullable: true, validators: Validators.required }),
  });
  protected readonly delegationForm = new FormGroup({
    nom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nombre: new FormControl(1, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(50)],
    }),
    chef: this.createGuestForm(),
    invites: new FormArray<GuestForm>([]),
  });

  protected get bookingRows(): FormArray<BookingRow> {
    return this.bookingForm.controls.rows;
  }

  protected get delegationInviteForms(): FormArray<GuestForm> {
    return this.delegationForm.controls.invites;
  }

  ngOnInit(): void {
    forkJoin({
      page: this.api.allReservations(this.filters()),
      residences: this.api.residences(),
      events: this.api.events(),
      delegations: this.api.delegations(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ page, residences, events, delegations }) => {
          this.page.set(page);
          this.residences.set(residences);
          this.events.set(events);
          this.delegations.set(delegations.content);
          this.selectedDelegationId.set(this.delegationBookings()[0]?.delegation.id ?? null);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected setFilter(key: keyof ReservationFilters, event: globalThis.Event): void {
    this.filters.update((filters) => ({
      ...filters,
      [key]: Number((event.target as HTMLSelectElement).value),
    }));
    this.loadReservations(0);
  }

  protected resetFilters(): void {
    this.filters.set({ year: -1, event: -1, residence: -1, presence: -1 });
    this.loadReservations(0);
  }
  protected selectBooking(delegationId: number): void {
    this.selectedDelegationId.set(delegationId);
  }
  protected bookingPeriod(reservations: Reservation[]): { from: string; to: string } {
    const entries = reservations.map((item) => item.dateEntree.slice(0, 10)).sort();
    const exits = reservations.map((item) => item.dateSortie.slice(0, 10)).sort();
    return { from: entries[0] ?? '', to: exits.at(-1) ?? '' };
  }

  protected openBatch(): void {
    const today = new Date().toISOString().slice(0, 10);
    this.bookingForm.reset({
      entree: today,
      sortie: today,
      eventId: this.events()[0]?.id ?? null,
      residenceId: this.residences()[0]?.id ?? null,
      delegationId: this.delegations()[0]?.id ?? null,
      hostId: null,
      managerId: null,
    });
    this.populateGuests();
    this.rooms.set([]);
    this.hosts.set([]);
    this.managers.set([]);
    this.error.set('');
    this.dialog.set('batch');
    this.refreshAvailability();
  }

  protected openDelegation(): void {
    this.delegationInviteForms.clear();
    this.delegationForm.reset({
      nom: '',
      nombre: 1,
      chef: { prenom: '', nom: '', telephone: '', adresse: '', email: '' },
    });
    this.error.set('');
    this.dialog.set('delegation');
  }

  protected addDelegationInvite(): void {
    if (!this.canAddDelegationInvite()) {
      this.error.set(
        'Le chef compte dans l’effectif annoncé. Augmentez l’effectif pour ajouter un invité.',
      );
      return;
    }
    this.error.set('');
    this.delegationInviteForms.push(this.createGuestForm());
  }

  protected removeDelegationInvite(index: number): void {
    this.delegationInviteForms.removeAt(index);
  }

  protected canAddDelegationInvite(): boolean {
    return (
      this.delegationInviteForms.length < Math.max(0, this.delegationForm.controls.nombre.value - 1)
    );
  }

  protected saveDelegation(): void {
    if (this.delegationForm.invalid) return this.delegationForm.markAllAsTouched();
    const value = this.delegationForm.getRawValue();
    const registered = 1 + value.invites.length;
    if (registered > value.nombre) {
      this.error.set(
        `L’effectif annoncé doit être au moins égal aux ${registered} personnes enregistrées, chef compris.`,
      );
      return;
    }
    const payload: DelegationPayload = {
      nom: value.nom,
      nombre: value.nombre,
      chef: this.toGuestPayload(value.chef),
      invites: value.invites.map((guest) => this.toGuestPayload(guest)),
    };
    this.saving.set(true);
    this.error.set('');
    this.delegationApi
      .createDelegation(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (delegation) => {
          this.delegations.update((items) => [
            delegation,
            ...items.filter((item) => item.id !== delegation.id),
          ]);
          this.success.set('Délégation créée. Complétez maintenant sa réservation.');
          this.openBatchForDelegation(delegation);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected openBatchForBooking(booking: DelegationBooking): void {
    const delegation = this.delegations().find((item) => item.id === booking.delegation.id);
    if (!delegation) return;
    const reservedIds = new Set(booking.reservations.map((item) => item.invite.id));
    const allGuests = [...(delegation.chef ? [delegation.chef] : []), ...delegation.invites];
    if (allGuests.every((guest) => reservedIds.has(guest.id))) {
      this.error.set(
        'Tous les invités enregistrés dans cette délégation disposent déjà d’une réservation.',
      );
      return;
    }
    const reference = booking.reservations[0];
    const period = this.bookingPeriod(booking.reservations);
    void this.router.navigate(['/reservations/nouvelle'], {
      queryParams: {
        delegation: booking.delegation.id,
        event: reference.evenement.id,
        residence: reference.chambre.pavillon.residence?.id ?? null,
        entree: period.from,
        sortie: period.to,
        exclude: [...reservedIds].join(','),
        host: reference.accueillant?.id ?? null,
        manager: reference.responsable?.id ?? null,
      },
    });
  }

  protected openEdit(reservation: Reservation): void {
    this.editing.set(reservation);
    this.error.set('');
    this.dialog.set('edit');
    this.editForm.reset({
      entree: reservation.dateEntree.slice(0, 10),
      sortie: reservation.dateSortie.slice(0, 10),
      roomId: reservation.chambre.id,
      hostId: reservation.accueillant?.id ?? null,
      managerId: reservation.responsable?.id ?? null,
      presence: reservation.presence ?? false,
    });
    const residenceId = reservation.chambre.pavillon.residence?.id;
    if (residenceId)
      this.loadOperationalData(
        residenceId,
        reservation.dateEntree.slice(0, 10),
        reservation.dateSortie.slice(0, 10),
        reservation.chambre,
      );
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected populateGuests(excludedIds: ReadonlySet<number> = new Set()): void {
    this.bookingRows.clear();
    const delegation = this.delegations().find(
      (item) => item.id === this.bookingForm.controls.delegationId.value,
    );
    const guests = delegation
      ? [...(delegation.chef ? [delegation.chef] : []), ...delegation.invites]
      : [];
    guests
      .filter((guest) => !excludedIds.has(guest.id))
      .forEach((guest) =>
        this.bookingRows.push(
          new FormGroup({
            guestId: new FormControl(guest.id, { nonNullable: true }),
            selected: new FormControl(true, { nonNullable: true }),
            roomId: new FormControl<number | null>(null),
            presence: new FormControl<boolean | null>(null),
          }),
        ),
      );
  }

  protected unreservedGuestCount(booking: DelegationBooking): number {
    const delegation = this.delegations().find((item) => item.id === booking.delegation.id);
    if (!delegation) return 0;
    const reserved = new Set(booking.reservations.map((item) => item.invite.id));
    return [...(delegation.chef ? [delegation.chef] : []), ...delegation.invites].filter(
      (guest) => !reserved.has(guest.id),
    ).length;
  }

  protected refreshAvailability(): void {
    const residenceId = this.bookingForm.controls.residenceId.value;
    const from = this.bookingForm.controls.entree.value;
    const to = this.bookingForm.controls.sortie.value;
    if (!residenceId || !from || !to || to < from) {
      this.availabilityChecked.set(false);
      this.error.set('La période de réservation est invalide.');
      return;
    }
    this.availabilityChecked.set(false);
    this.loadOperationalData(residenceId, from, to);
  }

  protected toggleAllGuests(selected: boolean): void {
    this.bookingRows.controls.forEach((row) => {
      row.controls.selected.setValue(selected);
      if (!selected) {
        row.controls.roomId.setValue(null);
        row.controls.presence.setValue(null);
      }
    });
  }

  protected refreshEditAvailability(): void {
    const reservation = this.editing();
    if (!reservation) return;
    const residenceId = reservation.chambre.pavillon.residence?.id;
    if (residenceId)
      this.loadOperationalData(
        residenceId,
        this.editForm.controls.entree.value,
        this.editForm.controls.sortie.value,
        reservation.chambre,
      );
  }

  protected guestById(id: number): Guest | null {
    for (const delegation of this.delegations()) {
      if (delegation.chef?.id === id) return delegation.chef;
      const guest = delegation.invites.find((item) => item.id === id);
      if (guest) return guest;
    }
    return null;
  }

  protected roomLabel(room: Room): string {
    return `${room.pavillon.libelle} · Chambre ${room.numero} (${room.nombrePlace - room.placeReservee} place${room.nombrePlace - room.placeReservee > 1 ? 's' : ''})`;
  }
  protected roomSelectedByAnother(roomId: number, rowIndex: number): boolean {
    return this.bookingRows.controls.some(
      (row, index) =>
        index !== rowIndex && row.controls.selected.value && row.controls.roomId.value === roomId,
    );
  }

  protected saveBatch(): void {
    if (this.bookingForm.invalid) return this.bookingForm.markAllAsTouched();
    const value = this.bookingForm.getRawValue();
    const selected = value.rows.filter((row) => row.selected);
    if (!selected.length) {
      this.error.set('Sélectionnez au moins un invité.');
      return;
    }
    if (value.sortie < value.entree) {
      this.error.set('La date de sortie doit suivre la date d’entrée.');
      return;
    }
    if (selected.some((row) => !row.roomId)) {
      this.error.set('Affectez une chambre à chaque invité sélectionné.');
      return;
    }
    const selectedRoomIds = selected.map((row) => Number(row.roomId));
    if (new Set(selectedRoomIds).size !== selectedRoomIds.length) {
      this.error.set(
        'Une chambre ne peut être affectée qu’à un seul invité dans cette réservation groupée.',
      );
      return;
    }
    const delegation = this.delegations().find((item) => item.id === value.delegationId) ?? null;
    const invites: ReservationGuestPayload[] = selected.map((row) => {
      const guest = this.guestById(row.guestId)!;
      return {
        prenom: guest.prenom,
        nom: guest.nom,
        telephone: guest.telephone,
        chambre: { id: Number(row.roomId) },
        accueillant: { id: Number(value.hostId) },
        responsable: { id: Number(value.managerId) },
        presence: row.presence,
      };
    });
    const payload: ReservationBatchPayload = {
      period: { entree: value.entree, sortie: value.sortie },
      evenement: { id: Number(value.eventId) },
      delegation,
      invites,
    };
    this.checkConflicts(
      selected.map((row) => row.guestId),
      value.entree,
      value.sortie,
      null,
      () =>
        this.persist(
          this.api.create(payload),
          `${invites.length} réservation${invites.length > 1 ? 's' : ''} créée${invites.length > 1 ? 's' : ''}.`,
        ),
    );
  }

  protected saveEdit(): void {
    const reservation = this.editing();
    if (!reservation || this.editForm.invalid) return this.editForm.markAllAsTouched();
    const value = this.editForm.getRawValue();
    if (value.sortie < value.entree) {
      this.error.set('La date de sortie doit suivre la date d’entrée.');
      return;
    }
    const payload: ReservationUpdatePayload = {
      id: reservation.id,
      dateEntree: value.entree,
      dateSortie: value.sortie,
      presence: value.presence,
      chambre: { id: Number(value.roomId) },
      accueillant: { id: Number(value.hostId) },
      responsable: { id: Number(value.managerId) },
    };
    this.checkConflicts([reservation.invite.id], value.entree, value.sortie, reservation.id, () =>
      this.persist(this.api.update(payload), 'Réservation mise à jour.'),
    );
  }

  protected deleteReservation(item: Reservation): void {
    if (!confirm(`Supprimer la réservation de ${item.invite.prenom} ${item.invite.nom} ?`)) return;
    this.api.delete(item.id).subscribe({
      next: () => {
        this.success.set('Réservation supprimée.');
        this.loadReservations();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  protected exportReservations(format: 'xlsx' | 'pdf', locale: 'fr' | 'ar' = 'fr'): void {
    const residence = this.filters().residence;
    if (residence === -1) {
      this.error.set('Sélectionnez une résidence avant l’export.');
      return;
    }
    this.exporting.set(true);
    this.error.set('');
    this.api
      .export(residence, this.filters(), format, locale)
      .pipe(finalize(() => this.exporting.set(false)))
      .subscribe({
        next: (response) => {
          const blob = response.body;
          if (!blob) return;
          const disposition = response.headers.get('content-disposition') ?? '';
          const filename =
            /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(disposition)?.[1] ??
            `reservations.${format}`;
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = decodeURIComponent(filename);
          anchor.click();
          URL.revokeObjectURL(url);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private loadOperationalData(
    residenceId: number,
    from: string,
    to: string,
    currentRoom?: Room,
  ): void {
    if (!from || !to || to < from) return;
    this.availabilityLoading.set(true);
    this.error.set('');
    forkJoin({
      rooms: this.api.availableRooms(residenceId, from, to),
      hosts: this.api.hosts(residenceId),
      managers: this.api.managers(residenceId),
    })
      .pipe(finalize(() => this.availabilityLoading.set(false)))
      .subscribe({
        next: ({ rooms, hosts, managers }) => {
          if (this.dialog() === 'batch') this.availabilityChecked.set(true);
          this.rooms.set(
            currentRoom && !rooms.some((room) => room.id === currentRoom.id)
              ? [currentRoom, ...rooms]
              : rooms,
          );
          this.hosts.set(hosts.content);
          this.managers.set(managers.content);
          this.selectDefaultOperationalTeam(hosts.content, managers.content);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private selectDefaultOperationalTeam(hosts: Host[], managers: RoomManager[]): void {
    const hostIds = new Set(hosts.map((host) => host.id));
    const managerIds = new Set(managers.map((manager) => manager.id));
    const defaultHostId = hosts[0]?.id ?? null;
    const defaultManagerId = managers[0]?.id ?? null;

    if (this.dialog() === 'batch') {
      const selectedHostId = this.bookingForm.controls.hostId.value;
      const selectedManagerId = this.bookingForm.controls.managerId.value;
      if (!selectedHostId || !hostIds.has(selectedHostId))
        this.bookingForm.controls.hostId.setValue(defaultHostId);
      if (!selectedManagerId || !managerIds.has(selectedManagerId))
        this.bookingForm.controls.managerId.setValue(defaultManagerId);
      return;
    }

    if (!this.editForm.controls.hostId.value || !hostIds.has(this.editForm.controls.hostId.value)) {
      this.editForm.controls.hostId.setValue(defaultHostId);
    }
    if (
      !this.editForm.controls.managerId.value ||
      !managerIds.has(this.editForm.controls.managerId.value)
    ) {
      this.editForm.controls.managerId.setValue(defaultManagerId);
    }
  }

  private openBatchForDelegation(delegation: Delegation): void {
    void this.router.navigate(['/reservations/nouvelle'], {
      queryParams: { delegation: delegation.id },
    });
  }

  private createGuestForm(): GuestForm {
    return new FormGroup({
      prenom: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(40)],
      }),
      nom: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(20)],
      }),
      telephone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(15)],
      }),
      adresse: new FormControl('', { nonNullable: true, validators: Validators.maxLength(90) }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.email, Validators.maxLength(90)],
      }),
    });
  }

  private toGuestPayload(guest: GuestPayload): GuestPayload {
    return {
      prenom: guest.prenom,
      nom: guest.nom,
      telephone: guest.telephone,
      adresse: guest.adresse || null,
      email: guest.email || null,
    };
  }

  private loadReservations(_page = 0): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .allReservations(this.filters())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.page.set(result);
          const selected = this.delegationBookings().find(
            (item) => item.delegation.id === this.selectedDelegationId(),
          );
          this.selectedDelegationId.set(
            selected?.delegation.id ?? this.delegationBookings()[0]?.delegation.id ?? null,
          );
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private persist(request: Observable<unknown>, message: string): void {
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.dialog.set(null);
        this.success.set(message);
        this.loadReservations(0);
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  private checkConflicts(
    guestIds: number[],
    from: string,
    to: string,
    exceptId: number | null,
    proceed: () => void,
  ): void {
    this.saving.set(true);
    this.error.set('');
    this.api.conflictCandidates(Number(from.slice(0, 4))).subscribe({
      next: (page) => {
        const conflicts = page.content.filter(
          (reservation) =>
            reservation.id !== exceptId &&
            guestIds.includes(reservation.invite.id) &&
            reservation.dateEntree.slice(0, 10) <= to &&
            reservation.dateSortie.slice(0, 10) >= from,
        );
        this.saving.set(false);
        if (conflicts.length) {
          const names = [
            ...new Set(conflicts.map((item) => `${item.invite.prenom} ${item.invite.nom}`)),
          ].join(', ');
          this.error.set(
            `Réservation impossible : ${names} possède déjà un séjour qui chevauche cette période.`,
          );
          return;
        }
        proceed();
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }
}

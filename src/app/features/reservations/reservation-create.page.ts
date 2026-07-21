import {
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  ViewChild,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import flatpickr from 'flatpickr';
import { Instance } from 'flatpickr/dist/types/instance';
import { CustomLocale } from 'flatpickr/dist/types/locale';
import { apiErrorMessage } from '../../core/api/api-error';
import { Residence, Room } from '../accommodation/accommodation.models';
import { Delegation, EventItem, Guest } from '../delegations/delegations.models';
import {
  DelegationPayload,
  DelegationsService,
  GuestPayload,
} from '../delegations/delegations.service';
import { Host, RoomManager } from '../reception/reception.models';
import { ReservationBatchPayload, ReservationGuestPayload } from './reservations.models';
import { ReservationsService } from './reservations.service';

const FRENCH_CALENDAR = {
  firstDayOfWeek: 1,
  rangeSeparator: ' au ',
  weekAbbreviation: 'Sem',
  scrollTitle: 'Défiler pour augmenter la valeur',
  toggleTitle: 'Cliquer pour basculer',
  time_24hr: true,
  weekdays: {
    shorthand: ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'],
    longhand: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  },
  months: {
    shorthand: [
      'janv',
      'févr',
      'mars',
      'avr',
      'mai',
      'juin',
      'juil',
      'août',
      'sept',
      'oct',
      'nov',
      'déc',
    ],
    longhand: [
      'janvier',
      'février',
      'mars',
      'avril',
      'mai',
      'juin',
      'juillet',
      'août',
      'septembre',
      'octobre',
      'novembre',
      'décembre',
    ],
  },
} satisfies CustomLocale;

type PageMode = 'booking' | 'delegation';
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
  selector: 'app-reservation-create-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reservation-create.page.html',
})
export class ReservationCreatePage implements OnInit, OnDestroy {
  private readonly api = inject(ReservationsService);
  private readonly delegationApi = inject(DelegationsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly mode = signal<PageMode>('booking');
  protected readonly residences = signal<Residence[]>([]);
  protected readonly events = signal<EventItem[]>([]);
  protected readonly delegations = signal<Delegation[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly hosts = signal<Host[]>([]);
  protected readonly managers = signal<RoomManager[]>([]);
  protected readonly loading = signal(true);
  protected readonly availabilityLoading = signal(false);
  protected readonly availabilityChecked = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly excludedGuestIds = signal<ReadonlySet<number>>(new Set());
  private datePicker?: Instance;

  @ViewChild('dateRangeInput')
  set dateRangeInput(input: ElementRef<HTMLInputElement> | undefined) {
    if (!input || this.datePicker) return;
    const from = this.bookingForm.controls.entree.value;
    const to = this.bookingForm.controls.sortie.value;
    this.datePicker = flatpickr(input.nativeElement, {
      mode: 'range',
      dateFormat: 'Y-m-d',
      altInput: true,
      altFormat: 'd/m/Y',
      locale: FRENCH_CALENDAR,
      defaultDate: from && to ? [from, to] : undefined,
      onChange: (dates) => {
        this.bookingForm.controls.entree.setValue(dates[0] ? this.localDate(dates[0]) : '');
        this.bookingForm.controls.sortie.setValue(dates[1] ? this.localDate(dates[1]) : '');
        this.availabilityChecked.set(false);
        if (dates.length === 2) this.refreshAvailability();
      },
    });
  }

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
  protected readonly delegationForm = new FormGroup({
    nom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nombre: new FormControl(1, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(50)],
    }),
    chef: this.createGuestForm(),
    invites: new FormArray<GuestForm>([]),
  });

  protected selectedGuestsCount = computed(
    () => this.bookingRows.controls.filter((row) => row.controls.selected.value).length,
  );

  protected get bookingRows(): FormArray<BookingRow> {
    return this.bookingForm.controls.rows;
  }

  protected get delegationInviteForms(): FormArray<GuestForm> {
    return this.delegationForm.controls.invites;
  }

  ngOnInit(): void {
    forkJoin({
      residences: this.api.residences(),
      events: this.api.events(),
      delegations: this.api.delegations(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ residences, events, delegations }) => {
          this.residences.set(residences);
          this.events.set(events);
          this.delegations.set(delegations.content);
          this.initializeBooking();
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  ngOnDestroy(): void {
    this.datePicker?.destroy();
  }

  protected showDelegationForm(): void {
    this.delegationInviteForms.clear();
    this.delegationForm.reset({
      nom: '',
      nombre: 1,
      chef: { prenom: '', nom: '', telephone: '', adresse: '', email: '' },
    });
    this.error.set('');
    this.success.set('');
    this.mode.set('delegation');
  }

  protected showBookingForm(): void {
    this.error.set('');
    this.mode.set('booking');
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
          this.excludedGuestIds.set(new Set());
          this.bookingForm.controls.delegationId.setValue(delegation.id);
          this.populateGuests();
          this.success.set('Délégation créée. Elle est déjà sélectionnée pour la réservation.');
          this.mode.set('booking');
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected populateGuests(): void {
    this.bookingRows.clear();
    const delegation = this.delegations().find(
      (item) => item.id === this.bookingForm.controls.delegationId.value,
    );
    const guests = delegation
      ? [...(delegation.chef ? [delegation.chef] : []), ...delegation.invites]
      : [];
    guests
      .filter((guest) => !this.excludedGuestIds().has(guest.id))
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

  protected changeDelegation(): void {
    this.excludedGuestIds.set(new Set());
    this.populateGuests();
    this.selectedGuestsCount = computed(
      () => this.bookingRows.controls.filter((row) => row.controls.selected.value).length,
    );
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
          this.rooms.set(rooms);
          this.hosts.set(hosts.content);
          this.managers.set(managers.content);
          this.availabilityChecked.set(true);
          this.selectDefaultOperationalTeam(hosts.content, managers.content);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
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

  protected guestById(id: number): Guest | null {
    for (const delegation of this.delegations()) {
      if (delegation.chef?.id === id) return delegation.chef;
      const guest = delegation.invites.find((item) => item.id === id);
      if (guest) return guest;
    }
    return null;
  }

  protected roomLabel(room: Room): string {
    const places = room.nombrePlace - room.placeReservee;
    return `${room.pavillon.libelle} · Chambre ${room.numero} (${places} place${places > 1 ? 's' : ''})`;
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
      this.error.set('Une chambre ne peut être affectée qu’à un seul invité.');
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
      () => this.persistReservation(payload),
    );
  }

  private initializeBooking(): void {
    const params = this.route.snapshot.queryParamMap;
    const today = new Date().toISOString().slice(0, 10);
    const excluded = new Set((params.get('exclude') ?? '').split(',').map(Number).filter(Boolean));
    this.excludedGuestIds.set(excluded);
    this.bookingForm.reset({
      entree: params.get('entree') ?? today,
      sortie: params.get('sortie') ?? today,
      eventId: this.numberParam('event') ?? this.events()[0]?.id ?? null,
      residenceId: this.numberParam('residence') ?? this.residences()[0]?.id ?? null,
      delegationId: this.numberParam('delegation') ?? this.delegations()[0]?.id ?? null,
      hostId: this.numberParam('host'),
      managerId: this.numberParam('manager'),
    });
    this.populateGuests();
    this.refreshAvailability();
  }

  private numberParam(name: string): number | null {
    const value = Number(this.route.snapshot.queryParamMap.get(name));
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  private localDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private selectDefaultOperationalTeam(hosts: Host[], managers: RoomManager[]): void {
    const hostIds = new Set(hosts.map((host) => host.id));
    const managerIds = new Set(managers.map((manager) => manager.id));
    const selectedHostId = this.bookingForm.controls.hostId.value;
    const selectedManagerId = this.bookingForm.controls.managerId.value;
    if (!selectedHostId || !hostIds.has(selectedHostId))
      this.bookingForm.controls.hostId.setValue(hosts[0]?.id ?? null);
    if (!selectedManagerId || !managerIds.has(selectedManagerId))
      this.bookingForm.controls.managerId.setValue(managers[0]?.id ?? null);
  }

  private persistReservation(payload: ReservationBatchPayload): void {
    this.saving.set(true);
    this.error.set('');
    this.api
      .create(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/reservations']),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private checkConflicts(guestIds: number[], from: string, to: string, proceed: () => void): void {
    this.saving.set(true);
    this.error.set('');
    this.api.conflictCandidates(Number(from.slice(0, 4))).subscribe({
      next: (page) => {
        const conflicts = page.content.filter(
          (reservation) =>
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
}

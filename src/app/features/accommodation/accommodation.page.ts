import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { Pavilion, Residence, Room, SpringPage } from './accommodation.models';
import { AccommodationService } from './accommodation.service';

type Dialog = 'residence' | 'pavilion' | 'room' | null;

@Component({
  selector: 'app-accommodation-page',
  imports: [ReactiveFormsModule],
  templateUrl: './accommodation.page.html',
})
export class AccommodationPage implements OnInit {
  protected readonly api = inject(AccommodationService);
  protected readonly residences = signal<Residence[]>([]);
  protected readonly selectedResidenceId = signal<number | null>(null);
  protected readonly selectedPavilionId = signal<number | null>(null);
  protected readonly roomsPage = signal<SpringPage<Room> | null>(null);
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly roomsLoading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly dialog = signal<Dialog>(null);
  protected readonly editingResidence = signal<Residence | null>(null);
  protected readonly editingPavilion = signal<Pavilion | null>(null);
  protected readonly editingRoom = signal<Room | null>(null);
  protected readonly duplicatedRoom = signal<Room | null>(null);
  protected readonly selectedImage = signal<File | null>(null);

  protected readonly filteredResidences = computed(() => {
    const term = this.search().trim().toLocaleLowerCase('fr');
    return term
      ? this.residences().filter((item) =>
          [item.libelle, item.adresse, item.telephoneResidence].some((value) =>
            value.toLocaleLowerCase('fr').includes(term),
          ),
        )
      : this.residences();
  });
  protected readonly selectedResidence = computed(
    () => this.residences().find((item) => item.id === this.selectedResidenceId()) ?? null,
  );
  protected readonly selectedPavilion = computed(
    () =>
      this.selectedResidence()?.pavillons.find((item) => item.id === this.selectedPavilionId()) ??
      null,
  );
  protected readonly totals = computed(() =>
    this.residences().reduce(
      (total, residence) => ({
        pavilions: total.pavilions + residence.pavillons.length,
        rooms:
          total.rooms +
          residence.pavillons.reduce((count, pavilion) => count + pavilion.chambres.length, 0),
        capacity:
          total.capacity +
          residence.pavillons.reduce(
            (count, pavilion) =>
              count + pavilion.chambres.reduce((places, room) => places + room.nombrePlace, 0),
            0,
          ),
      }),
      { pavilions: 0, rooms: 0, capacity: 0 },
    ),
  );

  protected readonly residenceForm = new FormGroup({
    libelle: new FormControl('', { nonNullable: true, validators: Validators.required }),
    adresse: new FormControl('', { nonNullable: true, validators: Validators.required }),
    telephoneResidence: new FormControl('', { nonNullable: true, validators: Validators.required }),
    prenom: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    nom: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    telephone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(30)],
    }),
    whatsapp: new FormControl<string | null>(null, Validators.maxLength(30)),
  });
  protected readonly pavilionForm = new FormGroup({
    libelle: new FormControl('', { nonNullable: true, validators: Validators.required }),
    niveau: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
  });
  protected readonly roomForm = new FormGroup({
    numero: new FormControl('', { nonNullable: true, validators: Validators.required }),
    niveau: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    nombrePlace: new FormControl(1, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
  });

  ngOnInit(): void {
    this.loadResidences();
  }

  protected selectResidence(residence: Residence): void {
    this.selectedResidenceId.set(residence.id);
    const pavilion = residence.pavillons[0] ?? null;
    this.selectedPavilionId.set(pavilion?.id ?? null);
    pavilion ? this.loadRooms(pavilion.id, 0) : this.roomsPage.set(null);
  }

  protected selectPavilion(pavilion: Pavilion): void {
    this.selectedPavilionId.set(pavilion.id);
    this.loadRooms(pavilion.id, 0);
  }

  protected openResidence(residence: Residence | null = null): void {
    this.editingResidence.set(residence);
    this.selectedImage.set(null);
    this.residenceForm.reset({
      libelle: residence?.libelle ?? '',
      adresse: residence?.adresse ?? '',
      telephoneResidence: residence?.telephoneResidence ?? '',
      prenom: residence?.responsable?.prenom ?? '',
      nom: residence?.responsable?.nom ?? '',
      telephone: residence?.responsable?.telephone ?? '',
      whatsapp: residence?.responsable?.whatsapp ?? null,
    });
    this.error.set('');
    this.dialog.set('residence');
  }

  protected openPavilion(pavilion: Pavilion | null = null): void {
    if (!this.selectedResidence()) return;
    this.editingPavilion.set(pavilion);
    this.pavilionForm.reset({ libelle: pavilion?.libelle ?? '', niveau: pavilion?.niveau ?? 0 });
    this.error.set('');
    this.dialog.set('pavilion');
  }

  protected openRoom(room: Room | null = null): void {
    if (!this.selectedPavilion()) return;
    this.editingRoom.set(room);
    this.duplicatedRoom.set(null);
    this.roomForm.reset({
      numero: room?.numero ?? '',
      niveau: room?.niveau ?? 0,
      nombrePlace: room?.nombrePlace ?? 1,
    });
    this.error.set('');
    this.dialog.set('room');
  }

  protected duplicateRoom(room: Room): void {
    if (!this.selectedPavilion()) return;
    this.editingRoom.set(null);
    this.duplicatedRoom.set(room);
    this.roomForm.reset({
      numero: this.nextRoomNumber(room.numero),
      niveau: room.niveau,
      nombrePlace: room.nombrePlace,
    });
    this.error.set('');
    this.dialog.set('room');
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected chooseImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedImage.set(input.files?.item(0) ?? null);
  }

  protected saveResidence(): void {
    if (this.residenceForm.invalid) return this.residenceForm.markAllAsTouched();
    const editing = this.editingResidence();
    const request = editing
      ? this.api.updateResidence(editing, this.residenceForm.getRawValue())
      : this.api.createResidence(this.residenceForm.getRawValue(), this.selectedImage());
    this.persist(request, editing?.id ?? null);
  }

  protected savePavilion(): void {
    if (this.pavilionForm.invalid) return this.pavilionForm.markAllAsTouched();
    const residence = this.selectedResidence();
    if (!residence) return;
    const editing = this.editingPavilion();
    const request = editing
      ? this.api.updatePavilion(editing.id, this.pavilionForm.getRawValue())
      : this.api.createPavilion(residence.id, this.pavilionForm.getRawValue());
    this.persist(request, residence.id, editing?.id ?? null);
  }

  protected saveRoom(): void {
    if (this.roomForm.invalid) return this.roomForm.markAllAsTouched();
    const residence = this.selectedResidence();
    const pavilion = this.selectedPavilion();
    if (!residence || !pavilion) return;
    const editing = this.editingRoom();
    const request = editing
      ? this.api.updateRoom(editing, pavilion.id, this.roomForm.getRawValue())
      : this.api.createRoom(pavilion.id, this.roomForm.getRawValue());
    this.saving.set(true);
    this.error.set('');
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.dialog.set(null);
        this.loadResidences(residence.id, pavilion.id);
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  protected previousPage(): void {
    const page = this.roomsPage();
    const pavilion = this.selectedPavilion();
    if (page && pavilion && !page.first) this.loadRooms(pavilion.id, page.number - 1);
  }

  protected nextPage(): void {
    const page = this.roomsPage();
    const pavilion = this.selectedPavilion();
    if (page && pavilion && !page.last) this.loadRooms(pavilion.id, page.number + 1);
  }

  private persist(
    request: Observable<Residence | Pavilion>,
    residenceId: number | null,
    pavilionId: number | null = null,
  ): void {
    this.saving.set(true);
    this.error.set('');
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (entity) => {
        this.dialog.set(null);
        const nextResidenceId =
          residenceId ?? ('pavillons' in entity ? entity.id : this.selectedResidenceId());
        const nextPavilionId = pavilionId ?? ('chambres' in entity ? entity.id : null);
        this.loadResidences(nextResidenceId, nextPavilionId);
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  private loadResidences(
    residenceId: number | null = this.selectedResidenceId(),
    pavilionId: number | null = this.selectedPavilionId(),
  ): void {
    this.loading.set(true);
    this.api
      .residences()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (residences) => {
          this.residences.set(residences);
          const residence =
            residences.find((item) => item.id === residenceId) ?? residences[0] ?? null;
          this.selectedResidenceId.set(residence?.id ?? null);
          const pavilion =
            residence?.pavillons.find((item) => item.id === pavilionId) ??
            residence?.pavillons[0] ??
            null;
          this.selectedPavilionId.set(pavilion?.id ?? null);
          pavilion ? this.loadRooms(pavilion.id, 0) : this.roomsPage.set(null);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private loadRooms(pavilionId: number, page: number): void {
    this.roomsLoading.set(true);
    this.api
      .rooms(pavilionId, page)
      .pipe(finalize(() => this.roomsLoading.set(false)))
      .subscribe({
        next: (result) => this.roomsPage.set(result),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private nextRoomNumber(sourceNumber: string): string {
    const existingNumbers = new Set(
      (this.selectedPavilion()?.chambres ?? []).map((room) =>
        room.numero.trim().toLocaleLowerCase('fr'),
      ),
    );
    const source = sourceNumber.trim();
    const numberedSuffix = /^(.*?)(\d+)$/.exec(source);
    const prefix = numberedSuffix?.[1] ?? `${source}-`;
    const initialNumber = numberedSuffix ? Number(numberedSuffix[2]) + 1 : 2;
    const width = numberedSuffix?.[2].length ?? 1;
    let next = initialNumber;
    let candidate = `${prefix}${String(next).padStart(width, '0')}`;

    while (existingNumbers.has(candidate.toLocaleLowerCase('fr'))) {
      next += 1;
      candidate = `${prefix}${String(next).padStart(width, '0')}`;
    }
    return candidate;
  }
}

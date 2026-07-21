import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { Residence, Room } from '../accommodation/accommodation.models';
import { Host, HostPage, RoomManager, RoomManagerPage } from './reception.models';
import { HostPayload, ReceptionService, RoomManagerPayload } from './reception.service';

type View = 'hosts' | 'managers';
type Dialog = 'host' | 'manager' | null;

@Component({
  selector: 'app-reception-page',
  imports: [ReactiveFormsModule],
  templateUrl: './reception.page.html',
})
export class ReceptionPage implements OnInit {
  private readonly api = inject(ReceptionService);
  protected readonly view = signal<View>('hosts');
  protected readonly dialog = signal<Dialog>(null);
  protected readonly hostsPage = signal<HostPage | null>(null);
  protected readonly managersPage = signal<RoomManagerPage | null>(null);
  protected readonly residences = signal<Residence[]>([]);
  protected readonly residenceFilter = signal<number | null>(null);
  protected readonly formResidenceId = signal<number | null>(null);
  protected readonly selectedRoomIds = signal<number[]>([]);
  protected readonly editingHost = signal<Host | null>(null);
  protected readonly editingManager = signal<RoomManager | null>(null);
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly formResidence = computed(() => {
    return this.residences().find((residence) => residence.id === this.formResidenceId()) ?? null;
  });
  protected readonly availableRooms = computed(
    () => this.formResidence()?.pavillons.flatMap((pavilion) => pavilion.chambres) ?? [],
  );
  protected readonly total = computed(() =>
    this.view() === 'hosts'
      ? (this.hostsPage()?.totalElements ?? 0)
      : (this.managersPage()?.totalElements ?? 0),
  );

  protected readonly hostForm = new FormGroup({
    prenom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    telephone: new FormControl('', { nonNullable: true, validators: Validators.required }),
    residenceId: new FormControl<number | null>(null, Validators.required),
  });
  protected readonly managerForm = new FormGroup({
    prenom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    telephone: new FormControl('', { nonNullable: true, validators: Validators.required }),
    residenceId: new FormControl<number | null>(null, Validators.required),
  });

  ngOnInit(): void {
    forkJoin({
      residences: this.api.residences(),
      hosts: this.api.hosts(0, null),
      managers: this.api.managers(0, null),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ residences, hosts, managers }) => {
          this.residences.set(residences);
          this.hostsPage.set(hosts);
          this.managersPage.set(managers);
        },
        error: (error) => {
          this.loading.set(false);
          this.error.set(apiErrorMessage(error));
        },
      });
  }

  protected switchView(view: View): void {
    this.view.set(view);
    this.search.set('');
    this.error.set('');
    this.success.set('');
    view === 'hosts' ? this.loadHosts() : this.loadManagers();
  }

  protected applySearch(): void {
    this.view() === 'hosts' ? this.loadHosts(0) : this.loadManagers(0);
  }

  protected changeFilter(event: Event): void {
    const value = Number((event.target as HTMLSelectElement).value);
    this.residenceFilter.set(value === -1 ? null : value);
    this.applySearch();
  }

  protected openHost(host: Host | null = null): void {
    this.editingHost.set(host);
    const residenceId =
      host?.residence.id ?? this.residenceFilter() ?? this.residences()[0]?.id ?? null;
    this.hostForm.reset({
      prenom: host?.utilisateur.prenom ?? '',
      nom: host?.utilisateur.nom ?? '',
      telephone: host?.utilisateur.telephone ?? '',
      residenceId,
    });
    this.formResidenceId.set(residenceId);
    this.error.set('');
    this.dialog.set('host');
  }

  protected openManager(manager: RoomManager | null = null): void {
    this.editingManager.set(manager);
    this.selectedRoomIds.set([]);
    const residenceId =
      manager?.residence.id ?? this.residenceFilter() ?? this.residences()[0]?.id ?? null;
    this.managerForm.reset({
      prenom: manager?.prenom ?? '',
      nom: manager?.nom ?? '',
      telephone: manager?.telephone ?? '',
      residenceId,
    });
    this.formResidenceId.set(residenceId);
    this.error.set('');
    this.dialog.set('manager');
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected changeFormResidence(event: Event): void {
    this.formResidenceId.set(Number((event.target as HTMLSelectElement).value));
    this.selectedRoomIds.set([]);
  }

  protected toggleRoom(room: Room, checked: boolean): void {
    const current = this.selectedRoomIds();
    this.selectedRoomIds.set(
      checked ? [...current, room.id] : current.filter((id) => id !== room.id),
    );
  }

  protected isRoomSelected(id: number): boolean {
    return this.selectedRoomIds().includes(id);
  }

  protected selectAllRooms(): void {
    const ids = this.availableRooms().map((room) => room.id);
    this.selectedRoomIds.set(this.selectedRoomIds().length === ids.length ? [] : ids);
  }

  protected saveHost(): void {
    if (this.hostForm.invalid) return this.hostForm.markAllAsTouched();
    const value = this.hostForm.getRawValue();
    const payload: HostPayload = {
      id: this.editingHost()?.id,
      utilisateur: { prenom: value.prenom, nom: value.nom, telephone: value.telephone },
      residence: { id: Number(value.residenceId) },
    };
    this.persist(
      this.api.saveHost(payload),
      this.editingHost() ? 'Accueillant mis à jour.' : 'Accueillant créé.',
      () => this.loadHosts(),
    );
  }

  protected saveManager(): void {
    if (this.managerForm.invalid) return this.managerForm.markAllAsTouched();
    const value = this.managerForm.getRawValue();
    const payload: RoomManagerPayload = {
      id: this.editingManager()?.id,
      prenom: value.prenom,
      nom: value.nom,
      telephone: value.telephone,
      residence: { id: Number(value.residenceId) },
      chambres: this.selectedRoomIds().map((id) => ({ id })),
    };
    this.persist(
      this.api.saveManager(payload),
      this.editingManager() ? 'Responsable mis à jour.' : 'Responsable créé.',
      () => this.loadManagers(),
    );
  }

  protected deleteHost(host: Host): void {
    if (
      !confirm(
        `Supprimer l’accueillant ${host.utilisateur.prenom} ${host.utilisateur.nom} et son compte utilisateur ?`,
      )
    )
      return;
    this.remove(this.api.deleteHost(host.id), 'Accueillant supprimé.', () => this.loadHosts());
  }

  protected deleteManager(manager: RoomManager): void {
    if (!confirm(`Supprimer le responsable ${manager.prenom} ${manager.nom} ?`)) return;
    this.remove(this.api.deleteManager(manager.id), 'Responsable supprimé.', () =>
      this.loadManagers(),
    );
  }

  protected previousPage(): void {
    const page = this.view() === 'hosts' ? this.hostsPage() : this.managersPage();
    if (page && !page.first)
      this.view() === 'hosts'
        ? this.loadHosts(page.number - 1)
        : this.loadManagers(page.number - 1);
  }

  protected nextPage(): void {
    const page = this.view() === 'hosts' ? this.hostsPage() : this.managersPage();
    if (page && !page.last)
      this.view() === 'hosts'
        ? this.loadHosts(page.number + 1)
        : this.loadManagers(page.number + 1);
  }

  private loadHosts(page = 0): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .hosts(page, this.residenceFilter(), this.search())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => this.hostsPage.set(result),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private loadManagers(page = 0): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .managers(page, this.residenceFilter(), this.search())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => this.managersPage.set(result),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private persist(request: Observable<unknown>, message: string, refresh: () => void): void {
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.dialog.set(null);
        this.success.set(message);
        refresh();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  private remove(request: Observable<unknown>, message: string, refresh: () => void): void {
    this.error.set('');
    request.subscribe({
      next: () => {
        this.success.set(message);
        refresh();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }
}

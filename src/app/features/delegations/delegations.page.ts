import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, forkJoin, Observable, of } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { Delegation, DelegationPage, Guest } from './delegations.models';
import { DelegationPayload, DelegationsService, GuestPayload } from './delegations.service';

type Dialog = 'delegation' | 'guest' | null;
type GuestForm = FormGroup<{
  prenom: FormControl<string>;
  nom: FormControl<string>;
  telephone: FormControl<string>;
  adresse: FormControl<string>;
  email: FormControl<string>;
}>;
type GuestFormValue = {
  prenom: string;
  nom: string;
  telephone: string;
  adresse: string;
  email: string;
};

@Component({
  selector: 'app-delegations-page',
  imports: [ReactiveFormsModule],
  templateUrl: './delegations.page.html',
})
export class DelegationsPage implements OnInit {
  private readonly api = inject(DelegationsService);
  private readonly route = inject(ActivatedRoute);
  protected readonly page = signal<DelegationPage | null>(null);
  protected readonly selectedDelegationId = signal<number | null>(null);
  protected readonly editingDelegation = signal<Delegation | null>(null);
  protected readonly editingGuest = signal<Guest | null>(null);
  protected readonly dialog = signal<Dialog>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly selectedDelegation = computed(
    () => this.page()?.content.find((item) => item.id === this.selectedDelegationId()) ?? null,
  );
  protected readonly remainingPlaces = computed(() => {
    const delegation = this.selectedDelegation();
    return delegation ? Math.max(0, delegation.nombre - this.registeredCount(delegation)) : 0;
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
  protected readonly guestForm = this.createGuestForm();

  protected get inviteForms(): FormArray<GuestForm> {
    return this.delegationForm.controls.invites;
  }

  ngOnInit(): void {
    const requestedId = Number(this.route.snapshot.queryParamMap.get('delegation'));
    forkJoin({
      page: this.api.delegations(0),
      requested: requestedId ? this.api.delegation(requestedId) : of(null),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ page, requested }) => {
          const content =
            requested && !page.content.some((item) => item.id === requested.id)
              ? [requested, ...page.content]
              : page.content;
          this.page.set({ ...page, content });
          this.selectedDelegationId.set(
            content.find((item) => item.id === requestedId)?.id ?? content[0]?.id ?? null,
          );
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected selectDelegation(item: Delegation): void {
    this.selectedDelegationId.set(item.id);
  }

  protected openDelegation(item: Delegation | null = null): void {
    this.editingDelegation.set(item);
    this.inviteForms.clear();
    this.delegationForm.reset({
      nom: item?.nom ?? '',
      nombre: item?.nombre ?? 1,
      chef: this.guestValue(item?.chef),
    });
    if (!item) this.addInvite();
    this.error.set('');
    this.dialog.set('delegation');
  }

  protected openGuest(guest: Guest | null = null): void {
    const delegation = this.selectedDelegation();
    if (!delegation) return;
    if (!guest && this.registeredCount(delegation) >= delegation.nombre) {
      this.error.set(
        `L’effectif annoncé de ${delegation.nombre} personne${delegation.nombre > 1 ? 's' : ''} est déjà atteint.`,
      );
      return;
    }
    this.editingGuest.set(guest);
    this.guestForm.reset(this.guestValue(guest));
    this.error.set('');
    this.dialog.set('guest');
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected addInvite(): void {
    const maximum = Math.max(0, this.delegationForm.controls.nombre.value - 1);
    if (this.inviteForms.length >= maximum) {
      this.error.set(
        'Le chef compte dans l’effectif annoncé. Augmentez l’effectif pour ajouter un invité.',
      );
      return;
    }
    this.error.set('');
    this.inviteForms.push(this.createGuestForm());
  }
  protected removeInvite(index: number): void {
    this.inviteForms.removeAt(index);
  }

  protected saveDelegation(): void {
    if (this.delegationForm.invalid) return this.delegationForm.markAllAsTouched();
    const value = this.delegationForm.getRawValue();
    const editing = this.editingDelegation();
    const registered = editing ? this.registeredCount(editing) : 1 + value.invites.length;
    if (registered > value.nombre) {
      this.error.set(
        `L’effectif annoncé doit être au moins égal aux ${registered} personnes enregistrées, chef compris.`,
      );
      return;
    }
    const payload: DelegationPayload = {
      id: editing?.id,
      nom: value.nom,
      nombre: value.nombre,
      chef: editing?.chef ? this.toGuestPayload(editing.chef) : this.toGuestPayload(value.chef),
      invites: editing
        ? editing.invites.map((guest) => this.toGuestPayload(guest))
        : value.invites.map((guest) => this.toGuestPayload(guest)),
    };
    const request = editing
      ? this.api.updateDelegation(payload)
      : this.api.createDelegation(payload);
    this.persist(request, editing ? 'Délégation mise à jour.' : 'Délégation créée.', () =>
      this.loadDelegations(undefined, editing?.id),
    );
  }

  protected saveGuest(): void {
    const delegation = this.selectedDelegation();
    if (!delegation || this.guestForm.invalid) return this.guestForm.markAllAsTouched();
    const editing = this.editingGuest();
    const payload = this.toGuestPayload(this.guestForm.getRawValue());
    this.persist(
      editing ? this.api.updateGuest(editing, payload) : this.api.addGuest(delegation.id, payload),
      editing ? 'Membre mis à jour.' : 'Invité ajouté.',
      () => this.loadDelegations(undefined, delegation.id),
    );
  }

  protected deleteDelegation(item: Delegation): void {
    if (!confirm(`Supprimer la délégation « ${item.nom} » et tous ses invités ?`)) return;
    this.remove(this.api.deleteDelegation(item.id), 'Délégation supprimée.', () =>
      this.loadDelegations(0),
    );
  }

  protected deleteGuest(guest: Guest): void {
    const delegation = this.selectedDelegation();
    if (!delegation || !confirm(`Supprimer l'invité ${guest.prenom} ${guest.nom} ?`)) return;
    this.remove(this.api.deleteGuest(guest.id), 'Invité supprimé.', () =>
      this.loadDelegations(undefined, delegation.id),
    );
  }

  protected previousPage(): void {
    const page = this.page();
    if (page && !page.first) this.loadDelegations(page.number - 1);
  }
  protected nextPage(): void {
    const page = this.page();
    if (page && !page.last) this.loadDelegations(page.number + 1);
  }
  protected guestInitials(guest: Guest | null): string {
    return guest ? `${guest.prenom.charAt(0)}${guest.nom.charAt(0)}` : '—';
  }
  protected registeredCount(delegation: Delegation): number {
    return delegation.invites.length + (delegation.chef ? 1 : 0);
  }
  protected canAddInitialGuest(): boolean {
    return this.inviteForms.length < Math.max(0, this.delegationForm.controls.nombre.value - 1);
  }
  protected minimumDelegationSize(): number {
    const editing = this.editingDelegation();
    return editing ? this.registeredCount(editing) : 1 + this.inviteForms.length;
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

  private guestValue(guest: Guest | null | undefined): GuestFormValue {
    return {
      prenom: guest?.prenom ?? '',
      nom: guest?.nom ?? '',
      telephone: guest?.telephone ?? '',
      adresse: guest?.adresse ?? '',
      email: guest?.email ?? '',
    };
  }

  private toGuestPayload(guest: GuestPayload | Guest): GuestPayload {
    return {
      prenom: guest.prenom,
      nom: guest.nom,
      telephone: guest.telephone,
      adresse: guest.adresse || null,
      email: guest.email || null,
    };
  }

  private loadDelegations(
    page = this.page()?.number ?? 0,
    selectedId: number | null = this.selectedDelegationId(),
  ): void {
    this.loading.set(true);
    this.api
      .delegations(page)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.page.set(result);
          this.selectedDelegationId.set(
            result.content.find((item) => item.id === selectedId)?.id ??
              result.content[0]?.id ??
              null,
          );
        },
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

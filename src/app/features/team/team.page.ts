import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, finalize, Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { User } from '../../core/models/user.model';
import { Residence } from '../accommodation/accommodation.models';
import {
  Assignment,
  AssignmentPage,
  DayOfWeek,
  Responsibility,
  Role,
  UserPage,
} from './team.models';
import { TeamService } from './team.service';

type View = 'users' | 'assignments';
type Dialog = 'user' | 'password' | 'assignment' | null;
type RotationSlotForm = FormGroup<{
  dayOfWeek: FormControl<DayOfWeek | null>;
  fromTime: FormControl<string>;
  toTime: FormControl<string>;
}>;

@Component({
  selector: 'app-team-page',
  imports: [ReactiveFormsModule],
  templateUrl: './team.page.html',
})
export class TeamPage implements OnInit {
  private readonly api = inject(TeamService);
  protected readonly view = signal<View>('users');
  protected readonly dialog = signal<Dialog>(null);
  protected readonly usersPage = signal<UserPage | null>(null);
  protected readonly assignmentsPage = signal<AssignmentPage | null>(null);
  protected readonly residences = signal<Residence[]>([]);
  protected readonly roles = signal<Role[]>([]);
  protected readonly selectedResidenceId = signal<number | null>(null);
  protected readonly selectedUser = signal<User | null>(null);
  protected readonly editingAssignment = signal<Assignment | null>(null);
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly responsibilities: { value: Responsibility; label: string }[] = [
    { value: 'RESPONSABLE_RESIDENCE', label: 'Responsable de résidence' },
    { value: 'ACCUEILLANT', label: 'Accueillant' },
    { value: 'RESPONSABLE_DELEGATION', label: 'Responsable de délégation' },
    { value: 'CHEF_CHAMBRE', label: 'Chef de chambre' },
  ];
  protected readonly days: { value: DayOfWeek; label: string }[] = [
    { value: 'MONDAY', label: 'Lundi' },
    { value: 'TUESDAY', label: 'Mardi' },
    { value: 'WEDNESDAY', label: 'Mercredi' },
    { value: 'THURSDAY', label: 'Jeudi' },
    { value: 'FRIDAY', label: 'Vendredi' },
    { value: 'SATURDAY', label: 'Samedi' },
    { value: 'SUNDAY', label: 'Dimanche' },
  ];
  protected readonly agents = computed(
    () => this.usersPage()?.content.filter((user) => user.accountType === 'KHIDMA_AGENT') ?? [],
  );
  protected readonly selectedResidence = computed(
    () => this.residences().find((item) => item.id === this.selectedResidenceId()) ?? null,
  );

  protected readonly userForm = new FormGroup({
    prenom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    nom: new FormControl('', { nonNullable: true, validators: Validators.required }),
    telephone: new FormControl('', { nonNullable: true, validators: Validators.required }),
    whatsapp: new FormControl('', { nonNullable: true }),
    password: new FormControl('', { nonNullable: true, validators: Validators.minLength(4) }),
    accountType: new FormControl<'ADMIN' | 'KHIDMA_AGENT'>('KHIDMA_AGENT', {
      nonNullable: true,
      validators: Validators.required,
    }),
  });
  protected readonly passwordForm = new FormGroup({
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(4)],
    }),
  });
  protected readonly assignmentForm = new FormGroup({
    agentId: new FormControl<number | null>(null, Validators.required),
    startDate: new FormControl('', { nonNullable: true }),
    endDate: new FormControl('', { nonNullable: true }),
    responsibilities: new FormControl<Responsibility[]>([], {
      nonNullable: true,
      validators: Validators.required,
    }),
    rotationSlots: new FormArray<RotationSlotForm>([]),
  });

  protected get rotationSlots(): FormArray<RotationSlotForm> {
    return this.assignmentForm.controls.rotationSlots;
  }

  ngOnInit(): void {
    forkJoin({ roles: this.api.roles(), residences: this.api.residences() }).subscribe({
      next: ({ roles, residences }) => {
        this.roles.set(roles);
        this.residences.set(residences);
        this.selectedResidenceId.set(residences[0]?.id ?? null);
        this.loadUsers();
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
    view === 'users' ? this.loadUsers() : this.loadAssignments();
  }

  protected applySearch(): void {
    this.view() === 'users' ? this.loadUsers(0) : this.loadAssignments(0);
  }

  protected selectResidence(event: Event): void {
    this.selectedResidenceId.set(Number((event.target as HTMLSelectElement).value));
    this.loadAssignments(0);
  }

  protected openUser(): void {
    this.userForm.reset({
      prenom: '',
      nom: '',
      telephone: '',
      whatsapp: '',
      password: '',
      accountType: 'KHIDMA_AGENT',
    });
    this.error.set('');
    this.dialog.set('user');
  }

  protected openPassword(user: User): void {
    this.selectedUser.set(user);
    this.passwordForm.reset({ password: '' });
    this.error.set('');
    this.dialog.set('password');
  }

  protected openAssignment(assignment: Assignment | null = null): void {
    this.editingAssignment.set(assignment);
    this.rotationSlots.clear();
    for (const slot of assignment?.rotationSlots ?? [])
      this.addSlot(slot.dayOfWeek, slot.fromTime, slot.toTime);
    this.assignmentForm.reset({
      agentId: assignment?.agent.id ?? null,
      startDate: assignment?.startDate ?? '',
      endDate: assignment?.endDate ?? '',
      responsibilities: assignment?.responsibilities ?? [],
    });
    this.error.set('');
    this.dialog.set('assignment');
  }

  protected closeDialog(): void {
    if (!this.saving()) this.dialog.set(null);
  }

  protected toggleResponsibility(value: Responsibility, checked: boolean): void {
    const current = this.assignmentForm.controls.responsibilities.value;
    this.assignmentForm.controls.responsibilities.setValue(
      checked ? [...current, value] : current.filter((item) => item !== value),
    );
    this.assignmentForm.controls.responsibilities.markAsTouched();
  }

  protected hasResponsibility(value: Responsibility): boolean {
    return this.assignmentForm.controls.responsibilities.value.includes(value);
  }

  protected addSlot(
    dayOfWeek: DayOfWeek | null = null,
    fromTime = '08:00',
    toTime = '16:00',
  ): void {
    this.rotationSlots.push(
      new FormGroup({
        dayOfWeek: new FormControl<DayOfWeek | null>(dayOfWeek),
        fromTime: new FormControl(fromTime, { nonNullable: true, validators: Validators.required }),
        toTime: new FormControl(toTime, { nonNullable: true, validators: Validators.required }),
      }),
    );
  }

  protected removeSlot(index: number): void {
    this.rotationSlots.removeAt(index);
  }

  protected saveUser(): void {
    if (this.userForm.invalid) return this.userForm.markAllAsTouched();
    const value = this.userForm.getRawValue();
    this.persist(
      this.api.createUser({
        ...value,
        whatsapp: value.whatsapp || null,
        password: value.password || null,
      }),
      'Utilisateur créé.',
      () => this.loadUsers(0),
    );
  }

  protected savePassword(): void {
    const user = this.selectedUser();
    if (!user || this.passwordForm.invalid) return this.passwordForm.markAllAsTouched();
    this.persist(
      this.api.changePassword(user.id, this.passwordForm.getRawValue().password),
      'Mot de passe mis à jour.',
    );
  }

  protected toggleUser(user: User): void {
    this.error.set('');
    this.api.toggleUser(user.id).subscribe({
      next: (updated) => {
        const page = this.usersPage();
        if (page)
          this.usersPage.set({
            ...page,
            content: page.content.map((item) => (item.id === updated.id ? updated : item)),
          });
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  protected saveAssignment(): void {
    const residenceId = this.selectedResidenceId();
    if (
      !residenceId ||
      this.assignmentForm.invalid ||
      this.assignmentForm.controls.responsibilities.value.length === 0
    ) {
      return this.assignmentForm.markAllAsTouched();
    }
    const value = this.assignmentForm.getRawValue();
    const payload = {
      agentId: Number(value.agentId),
      residenceId,
      responsibilities: value.responsibilities,
      startDate: value.startDate || null,
      endDate: value.endDate || null,
      rotationSlots: value.rotationSlots.map((slot) => ({
        dayOfWeek: slot.dayOfWeek,
        fromTime: slot.fromTime,
        toTime: slot.toTime,
      })),
    };
    const editing = this.editingAssignment();
    const request = editing
      ? this.api.updateAssignment(editing.id, payload)
      : this.api.createAssignment(payload);
    this.persist(request, editing ? 'Affectation mise à jour.' : 'Affectation créée.', () =>
      this.loadAssignments(),
    );
  }

  protected deleteAssignment(assignment: Assignment): void {
    if (!confirm(`Supprimer l’assignation de ${assignment.agent.prenom} ${assignment.agent.nom} ?`))
      return;
    this.api.deleteAssignment(assignment.id).subscribe({
      next: () => {
        this.success.set('Affectation supprimée.');
        this.loadAssignments();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }

  protected previousPage(): void {
    const page = this.view() === 'users' ? this.usersPage() : this.assignmentsPage();
    if (page && !page.first)
      this.view() === 'users'
        ? this.loadUsers(page.number - 1)
        : this.loadAssignments(page.number - 1);
  }

  protected nextPage(): void {
    const page = this.view() === 'users' ? this.usersPage() : this.assignmentsPage();
    if (page && !page.last)
      this.view() === 'users'
        ? this.loadUsers(page.number + 1)
        : this.loadAssignments(page.number + 1);
  }

  protected responsibilityLabel(value: Responsibility): string {
    return this.responsibilities.find((item) => item.value === value)?.label ?? value;
  }
  protected dayLabel(value: DayOfWeek | null): string {
    return this.days.find((item) => item.value === value)?.label ?? 'Tous les jours';
  }

  private loadUsers(page = 0): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .users(page, this.search())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => this.usersPage.set(result),
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private loadAssignments(page = 0): void {
    const residenceId = this.selectedResidenceId();
    if (!residenceId) {
      this.assignmentsPage.set(null);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      assignments: this.api.assignments(residenceId, page, this.search()),
      agents: this.api.users(0, '', 'KHIDMA_AGENT', 100),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ assignments, agents }) => {
          this.assignmentsPage.set(assignments);
          this.usersPage.set(agents);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private persist(request: Observable<unknown>, message: string, refresh?: () => void): void {
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.dialog.set(null);
        this.success.set(message);
        refresh?.();
      },
      error: (error) => this.error.set(apiErrorMessage(error)),
    });
  }
}

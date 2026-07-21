import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { User } from '../../core/models/user.model';

@Component({
  selector: 'app-account-page',
  imports: [ReactiveFormsModule],
  templateUrl: './account.page.html',
  styleUrl: './account.page.scss',
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
  protected readonly profileLoading = signal(false);
  protected readonly profileSaving = signal(false);
  protected readonly passwordSaving = signal(false);
  protected readonly profileSuccess = signal('');
  protected readonly passwordSuccess = signal('');
  protected readonly error = signal('');
  protected readonly profileForm = new FormGroup({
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
  protected readonly passwordForm = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    newPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)],
    }),
    confirmation: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    const user = this.auth.user();
    if (user) {
      this.fillProfileForm(user);
    } else {
      this.profileLoading.set(true);
      this.auth
        .loadAccount()
        .pipe(finalize(() => this.profileLoading.set(false)))
        .subscribe({
          next: (account) => this.fillProfileForm(account),
          error: (error) => this.error.set(apiErrorMessage(error)),
        });
    }
  }

  protected saveProfile(): void {
    this.profileSuccess.set('');
    this.passwordSuccess.set('');
    this.error.set('');
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.profileSaving.set(true);
    this.auth
      .updateOwnProfile(this.profileForm.getRawValue())
      .pipe(finalize(() => this.profileSaving.set(false)))
      .subscribe({
        next: ({ user }) => {
          this.fillProfileForm(user);
          this.profileSuccess.set('Vos informations personnelles ont été mises à jour.');
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  protected resetProfile(): void {
    const user = this.auth.user();
    if (user) this.fillProfileForm(user);
    this.profileSuccess.set('');
    this.error.set('');
  }

  protected changePassword(): void {
    this.profileSuccess.set('');
    this.passwordSuccess.set('');
    this.error.set('');
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const value = this.passwordForm.getRawValue();
    if (value.newPassword !== value.confirmation) {
      this.error.set('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    this.passwordSaving.set(true);
    this.auth
      .changeOwnPassword(value.currentPassword, value.newPassword)
      .pipe(finalize(() => this.passwordSaving.set(false)))
      .subscribe({
        next: () => {
          this.passwordForm.reset();
          this.passwordSuccess.set('Votre mot de passe a été mis à jour.');
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }

  private fillProfileForm(user: User): void {
    this.profileForm.reset({
      prenom: user.prenom,
      nom: user.nom,
      telephone: user.telephone,
      whatsapp: user.whatsapp,
    });
  }
}

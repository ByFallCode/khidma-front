import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { SeasonService } from '../core/season/season.service';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell {
  protected readonly auth = inject(AuthService);
  protected readonly season = inject(SeasonService);
  protected readonly menuOpen = signal(false);
  protected readonly seasonLabel = computed(
    () => this.season.current()?.libelle ?? 'Moukhadimatoul Khidma',
  );
  protected readonly seasonDated = computed(() => Boolean(this.season.current()?.dateDebut));
  protected readonly navItems: NavigationItem[] = [
    { label: 'Accueil', route: '/tableau-de-bord', icon: '🏠' },
    { label: 'Résidences', route: '/hebergements', icon: '🛏️' },
    { label: 'Utilisateurs', route: '/equipes', icon: '👥' },
    { label: 'Accueillants', route: '/accueil', icon: '🤝' },
    { label: 'Délégations', route: '/delegations', icon: '🚌' },
    { label: 'Événements', route: '/evenements', icon: '🗓️' },
    { label: 'Réservations', route: '/reservations', icon: '📅' },
    { label: 'Mon profil', route: '/mon-compte', icon: '👤' },
  ];

  constructor() {
    this.season.load();
    if (!this.auth.user()) {
      this.auth.loadAccount().subscribe({ error: () => undefined });
    }
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}

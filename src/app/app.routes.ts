import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'connexion',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
    title: 'Connexion · Moukhadimatoul Khidma',
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: 'tableau-de-bord',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
        title: 'Tableau de bord · Moukhadimatoul Khidma',
      },
      {
        path: 'mon-compte',
        loadComponent: () => import('./features/account/account.page').then((m) => m.AccountPage),
        title: 'Mon compte · Moukhadimatoul Khidma',
      },
      {
        path: 'hebergements',
        loadComponent: () =>
          import('./features/accommodation/accommodation.page').then((m) => m.AccommodationPage),
        title: 'Résidences et chambres · Moukhadimatoul Khidma',
      },
      {
        path: 'equipes',
        loadComponent: () => import('./features/team/team.page').then((m) => m.TeamPage),
        title: 'Utilisateurs et assignments · Moukhadimatoul Khidma',
      },
      {
        path: 'accueil',
        loadComponent: () =>
          import('./features/reception/reception.page').then((m) => m.ReceptionPage),
        title: 'Accueillants et responsables · Moukhadimatoul Khidma',
      },
      {
        path: 'delegations',
        loadComponent: () =>
          import('./features/delegations/delegations.page').then((m) => m.DelegationsPage),
        title: 'Délégations · Moukhadimatoul Khidma',
      },
      {
        path: 'evenements',
        loadComponent: () => import('./features/events/events.page').then((m) => m.EventsPage),
        title: 'Événements · Moukhadimatoul Khidma',
      },
      {
        path: 'reservations/nouvelle',
        loadComponent: () =>
          import('./features/reservations/reservation-create.page').then(
            (m) => m.ReservationCreatePage,
          ),
        title: 'Nouvelle réservation · Moukhadimatoul Khidma',
      },
      {
        path: 'reservations',
        loadComponent: () =>
          import('./features/reservations/reservations.page').then((m) => m.ReservationsPage),
        title: 'Réservations · Moukhadimatoul Khidma',
      },
      { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
    ],
  },
  { path: '**', redirectTo: '' },
];

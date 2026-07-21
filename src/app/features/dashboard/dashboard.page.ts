import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin, map } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { SeasonService } from '../../core/season/season.service';
import { Residence } from '../accommodation/accommodation.models';
import { Reservation } from '../reservations/reservations.models';
import { AvailableRoomStats, TotalStats } from './dashboard.models';
import { DashboardService } from './dashboard.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink],
  templateUrl: './dashboard.page.html',
})
export class DashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly season = inject(SeasonService);
  private readonly api = inject(DashboardService);
  protected readonly residences = signal<Residence[]>([]);
  protected readonly stats = signal<TotalStats>({
    pavillons: 0,
    chambres: 0,
    delegations: 0,
    reservations: 0,
  });
  protected readonly availability = signal<AvailableRoomStats[]>([]);
  protected readonly recentReservations = signal<Reservation[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly availableRoomTotal = computed(() =>
    this.availability().reduce((total, item) => total + item.chambres, 0),
  );
  protected readonly maxAvailable = computed(() =>
    Math.max(1, ...this.availability().map((item) => item.chambres)),
  );
  protected readonly seasonLabel = computed(
    () => this.season.current()?.libelle ?? 'Saison opérationnelle',
  );
  protected readonly modules = [
    {
      number: '01',
      title: 'Résidences',
      text: 'Pavillons, chambres et capacités',
      route: '/hebergements',
    },
    { number: '02', title: 'Équipes', text: 'Agents, assignments et rotations', route: '/equipes' },
    { number: '03', title: 'Accueil', text: 'Accueillants et responsables', route: '/accueil' },
    { number: '04', title: 'Délégations', text: 'Invités et événements', route: '/delegations' },
    {
      number: '05',
      title: 'Réservations',
      text: 'Séjours, places et présences',
      route: '/reservations',
    },
  ];

  ngOnInit(): void {
    this.season.load();
    this.api.residences().subscribe({
      next: (residences) => {
        this.residences.set(residences);
        residences.length ? this.loadDashboard(residences) : this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(error));
      },
    });
  }

  private loadDashboard(residences: Residence[]): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      totals: forkJoin(residences.map((residence) => this.api.totals(residence.id))),
      availability: forkJoin(
        residences.map((residence) =>
          this.api.availableRooms(residence.id).pipe(
            map((items) =>
              items.map((item) => ({
                ...item,
                pavillon: `${residence.libelle} · ${item.pavillon}`,
              })),
            ),
          ),
        ),
      ),
      reservations: this.api.recentReservations(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ totals, availability, reservations }) => {
          this.stats.set(
            totals.reduce<TotalStats>(
              (result, item) => ({
                pavillons: result.pavillons + item.pavillons,
                chambres: result.chambres + item.chambres,
                delegations: result.delegations + item.delegations,
                reservations: result.reservations + item.reservations,
              }),
              { pavillons: 0, chambres: 0, delegations: 0, reservations: 0 },
            ),
          );
          this.availability.set(availability.flat());
          this.recentReservations.set(reservations.content);
        },
        error: (error) => this.error.set(apiErrorMessage(error)),
      });
  }
}

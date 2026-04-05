import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="card">
      <h1>Tableau de bord bancaire</h1>
      <p class="muted">Accedez a vos comptes, historique et virements securises.</p>
      <div class="row-actions">
        <a class="btn-secondary" routerLink="/accounts" style="padding: 0.55rem 0.9rem; border-radius: 10px;">Mes comptes</a>
      </div>
    </section>
  `
})
export class DashboardComponent {}

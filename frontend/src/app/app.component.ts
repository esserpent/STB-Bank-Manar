import { Component, OnInit } from '@angular/core';
import { NgIf } from '@angular/common';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, NgIf],
  template: `
    <header class="topbar">
      <a routerLink="/dashboard" class="brand">
        <img src="assets/img1.png" alt="STB Bank">
      </a>
      <nav class="nav">
        <a routerLink="/admin" *ngIf="auth.isAdmin()">Admin</a>
        <button *ngIf="auth.isLoggedIn()" (click)="auth.logout()">Deconnexion</button>
      </nav>
    </header>
    <main class="page">
      <router-outlet></router-outlet>
    </main>
  `
})
export class AppComponent implements OnInit {
  constructor(public auth: AuthService) {}

  ngOnInit(): void {
    this.auth.ensureProfileLoaded().subscribe();
  }
}

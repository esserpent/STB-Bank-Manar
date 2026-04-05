import { Component, OnInit } from '@angular/core';
import { NgFor, NgIf, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RouterLink } from '@angular/router';
import { Transaction, TransactionService } from '../../services/transaction.service';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [NgFor, NgIf, DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <section class="card">
      <div class="row-actions">
        <a routerLink="/accounts" class="btn-secondary" style="padding: 0.55rem 0.9rem; border-radius: 10px;">Retourner</a>
      </div>
    </section>

    <section class="card">
      <h2>Virement</h2>
      <form [formGroup]="form" (ngSubmit)="transfer()" class="form-grid">
        <input type="email" formControlName="toEmail" placeholder="Email destinataire" />
        <input type="number" step="0.001" formControlName="amountDt" placeholder="Montant (DT)" />
        <input type="text" formControlName="label" placeholder="Libelle" />
        <button type="submit">Executer</button>
      </form>
      <form
        *ngIf="awaitingVerification"
        [formGroup]="verificationForm"
        (ngSubmit)="confirmTransfer()"
        class="form-grid"
        style="margin-top: 0.8rem;">
        <input type="text" formControlName="code" maxlength="6" placeholder="Code de verification (6 chiffres)" />
        <button type="submit">Confirmer le virement</button>
      </form>
      <p *ngIf="message">{{ message }}</p>
    </section>

    <section class="card">
      <h2>Historique</h2>
      <div *ngFor="let tx of transactions" class="row">
        <div>{{ tx.label }} - {{ formatDt(tx.amountCents) }}</div>
        <small>{{ tx.executedAt | date: 'short' }}</small>
      </div>
    </section>
  `
})
export class TransactionsComponent implements OnInit {
  accountId = 0;
  transactions: Transaction[] = [];
  message = '';
  form!: FormGroup;
  verificationForm!: FormGroup;
  awaitingVerification = false;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly fb: FormBuilder,
    private readonly transactionService: TransactionService
  ) {}

  ngOnInit(): void {
    this.accountId = Number(this.route.snapshot.paramMap.get('accountId') ?? 0);
    this.form = this.fb.nonNullable.group({
      toEmail: ['', [Validators.required, Validators.email]],
      amountDt: [0, [Validators.required, Validators.min(0.001)]],
      label: ['Virement', [Validators.required, Validators.minLength(2)]]
    });
    this.verificationForm = this.fb.nonNullable.group({
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    });
    this.loadHistory();
  }

  loadHistory(): void {
    this.transactionService.getHistory(this.accountId).subscribe((items) => (this.transactions = items));
  }

  transfer(): void {
    if (this.form.invalid) {
      this.message = 'Veuillez saisir un email valide et un montant valide.';
      return;
    }

    const { toEmail, amountDt, label } = this.form.getRawValue();
    const amountCents = Math.round(Number(amountDt) * 1000);
    const payload = {
      fromAccountId: this.accountId,
      toEmail,
      amountCents,
      label
    };

    this.transactionService.transfer(payload).subscribe({
      next: () => {
        this.awaitingVerification = true;
        this.message = 'Code de verification envoye par email. Entrez le code pour finaliser le virement.';
      },
      error: (err) => (this.message = err?.error?.message || 'Echec de l envoi du code de verification.')
    });
  }

  confirmTransfer(): void {
    if (this.verificationForm.invalid) {
      this.message = 'Veuillez saisir un code de verification valide.';
      return;
    }

    const { code } = this.verificationForm.getRawValue();
    this.transactionService.confirmTransfer({ code }).subscribe({
      next: () => {
        this.awaitingVerification = false;
        this.message = 'Virement execute avec succes. Un email de recu a ete envoye.';
        this.verificationForm.reset();
        this.form.patchValue({ amountDt: 0, label: 'Virement' });
        this.loadHistory();
      },
      error: (err) => (this.message = err?.error?.message || 'Echec de confirmation du virement.')
    });
  }

  formatDt(amountCents: number): string {
    return `${(amountCents / 1000).toFixed(3)} DT`;
  }
}

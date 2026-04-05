import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RECAPTCHA_SITE_KEY } from '../../services/api.config';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf, RouterLink],
  template: `
    <section class="card" style="max-width: 460px; margin: 2rem auto;">
      <div *ngIf="!showVerificationStep">
        <div *ngIf="!showForgotStep">
        <h2>Connexion</h2>
        <form [formGroup]="form" (ngSubmit)="submit()" class="form-grid">
          <input formControlName="email" type="email" placeholder="Email" />
          <input formControlName="password" type="password" placeholder="Mot de passe" />
          <div #recaptchaContainer style="min-height: 78px;"></div>
          <button type="submit">Se connecter</button>
        </form>
        <p style="margin: 0.6rem 0 0.9rem 0;">
          <a routerLink="/face-login" class="muted">se connecter avec face id</a>
          <span class="muted"> · </span>
          <a (click)="openForgotPassword()" class="muted" style="cursor:pointer;">mot de passe oublié ?</a>
        </p>
        <p *ngIf="error" class="message-error">{{ error }}</p>
        <p class="muted">Nouveau client? Contactez l'administrateur pour creer un compte.</p>
        </div>

        <div *ngIf="showForgotStep">
          <h2>Mot de passe oublié</h2>
          <p class="muted">Entrez votre email pour recevoir un code, puis saisissez le nouveau mot de passe.</p>

          <form *ngIf="!forgotCodeSent" [formGroup]="forgotForm" (ngSubmit)="requestResetCode()" class="form-grid">
            <input formControlName="email" type="email" placeholder="Email" />
            <button type="submit">Envoyer le code</button>
            <button type="button" (click)="closeForgotPassword()">Annuler</button>
          </form>

          <form *ngIf="forgotCodeSent" [formGroup]="resetPasswordForm" (ngSubmit)="submitResetPassword()" class="form-grid">
            <input formControlName="code" type="text" placeholder="Code (6 chiffres)" maxlength="6" />
            <input formControlName="newPassword" type="password" placeholder="Nouveau mot de passe" />
            <button type="submit">Réinitialiser</button>
            <button type="button" (click)="closeForgotPassword()">Annuler</button>
          </form>

          <p *ngIf="info" class="message-success">{{ info }}</p>
          <p *ngIf="error" class="message-error">{{ error }}</p>
        </div>
      </div>

      <div *ngIf="showVerificationStep">
        <h2>Vérification</h2>
        <p class="muted" style="text-align: center; margin: 1rem 0;">
          Un code de vérification a été envoyé à:<br/>
          <strong>{{ pendingEmail }}</strong>
        </p>
        <p *ngIf="info" class="message-success">{{ info }}</p>
        <form [formGroup]="verificationForm" (ngSubmit)="submitVerification()" class="form-grid">
          <input formControlName="code" type="text" placeholder="Code (6 chiffres)" maxlength="6" />
          <button type="submit">Vérifier</button>
          <button type="button" (click)="cancel()">Annuler</button>
        </form>
        <p *ngIf="error" class="message-error">{{ error }}</p>
      </div>
    </section>
  `
})
export class LoginComponent implements OnInit, AfterViewInit, OnDestroy {
  error = '';
  form!: FormGroup;
  info = '';
  verificationForm!: FormGroup;
  forgotForm!: FormGroup;
  resetPasswordForm!: FormGroup;
  pendingEmail: string = '';
  showVerificationStep = false;
  showForgotStep = false;
  forgotCodeSent = false;
  forgotEmail = '';
  recaptchaSiteKey = RECAPTCHA_SITE_KEY;
  recaptchaToken = '';
  @ViewChild('recaptchaContainer') recaptchaContainer?: ElementRef<HTMLDivElement>;
  private recaptchaWidgetId: number | null = null;
  private recaptchaRenderTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router
  ) {
    this.form = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
    });

    this.verificationForm = this.fb.nonNullable.group({
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
    });

    this.forgotForm = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
    });

    this.resetPasswordForm = this.fb.nonNullable.group({
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
    });
  }

  ngOnInit(): void {
    this.ensureRecaptchaScript();
  }

  ngAfterViewInit(): void {
    this.tryRenderRecaptcha();
  }

  ngOnDestroy(): void {
    if (this.recaptchaRenderTimer) {
      clearTimeout(this.recaptchaRenderTimer);
      this.recaptchaRenderTimer = null;
    }
  }

  private ensureRecaptchaScript(): void {
    if (document.getElementById('google-recaptcha-script')) {
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-recaptcha-script';
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }

  private tryRenderRecaptcha(): void {
    const grecaptcha = (window as any).grecaptcha;
    if (!this.recaptchaContainer || !grecaptcha?.render) {
      this.recaptchaRenderTimer = setTimeout(() => this.tryRenderRecaptcha(), 200);
      return;
    }

    if (this.recaptchaWidgetId !== null) {
      return;
    }

    this.recaptchaWidgetId = grecaptcha.render(this.recaptchaContainer.nativeElement, {
      sitekey: this.recaptchaSiteKey,
      callback: (token: string) => {
        this.recaptchaToken = token;
      },
      'expired-callback': () => {
        this.recaptchaToken = '';
      },
    });
  }

  submit(): void {
    if (this.form.invalid) {
      this.error = 'Veuillez saisir un email valide et un mot de passe.';
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password, this.recaptchaToken || '').subscribe({
      next: (res) => {
        this.error = '';
        this.info = '';
        this.showVerificationStep = true;
        this.pendingEmail = res.email ?? email;
        this.form.reset();
      },
      error: (err) => {
        const backendMessage = err?.error?.message;
        if (backendMessage) {
          this.error = backendMessage;
        } else if (err?.status === 0) {
          this.error = 'Connexion au serveur impossible.';
        } else if ((err?.status ?? 0) >= 500) {
          this.error = 'Erreur serveur pendant la connexion.';
        } else {
          this.error = 'Echec de la connexion.';
        }
        this.recaptchaToken = '';
        if ((window as any).grecaptcha && this.recaptchaWidgetId !== null) {
          (window as any).grecaptcha.reset(this.recaptchaWidgetId);
        }
      }
    });
  }

  submitVerification(): void {
    if (this.verificationForm.invalid) {
      this.error = 'Veuillez saisir un code à 6 chiffres.';
      return;
    }

    const { code } = this.verificationForm.getRawValue();
    this.auth.verifyCode(this.pendingEmail, code).subscribe({
      next: (user) => {
        this.error = '';
        this.verificationForm.reset();
        this.router.navigate([user.roles.includes('ROLE_ADMIN') ? '/admin' : '/accounts']);
      },
      error: (err) => (this.error = err?.error?.message || 'Code de vérification invalide.')
    });
  }

  cancel(): void {
    this.showVerificationStep = false;
    this.pendingEmail = '';
    this.error = '';
    this.info = '';
    this.verificationForm.reset();
    this.form.reset();
    this.recaptchaToken = '';
    if ((window as any).grecaptcha && this.recaptchaWidgetId !== null) {
      (window as any).grecaptcha.reset(this.recaptchaWidgetId);
    }
  }

  openForgotPassword(): void {
    this.error = '';
    this.info = '';
    this.showForgotStep = true;
    this.forgotCodeSent = false;
    this.forgotEmail = '';
    this.forgotForm.reset();
    this.resetPasswordForm.reset();
  }

  closeForgotPassword(): void {
    this.showForgotStep = false;
    this.forgotCodeSent = false;
    this.forgotEmail = '';
    this.error = '';
    this.info = '';
    this.forgotForm.reset();
    this.resetPasswordForm.reset();
  }

  requestResetCode(): void {
    if (this.forgotForm.invalid) {
      this.error = 'Veuillez saisir un email valide.';
      return;
    }

    const { email } = this.forgotForm.getRawValue();
    this.auth.forgotPassword(email).subscribe({
      next: (res) => {
        this.error = '';
        this.info = res.message;
        this.forgotCodeSent = true;
        this.forgotEmail = email;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Impossible d\'envoyer le code de reinitialisation.';
      }
    });
  }

  submitResetPassword(): void {
    if (this.resetPasswordForm.invalid) {
      this.error = 'Veuillez saisir un code valide et un nouveau mot de passe (8 caracteres min).';
      return;
    }

    const { code, newPassword } = this.resetPasswordForm.getRawValue();
    this.auth.resetPassword(this.forgotEmail, code, newPassword).subscribe({
      next: (res) => {
        this.error = '';
        this.info = res.message;
        this.closeForgotPassword();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Reinitialisation impossible.';
      }
    });
  }
}

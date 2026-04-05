import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-face-login',
  standalone: true,
  imports: [ReactiveFormsModule, NgIf, RouterLink],
  template: `
    <section class="card" style="max-width: 520px; margin: 2rem auto;">
      <h2>Connexion Face ID</h2>
      <p class="muted">Saisissez votre email puis appuyez sur Connecter pour ouvrir la caméra et vous connecter.</p>

      <form [formGroup]="form" (ngSubmit)="connectWithFace()" class="form-grid">
        <input formControlName="email" type="email" placeholder="Email" />
        <button type="submit" [disabled]="busy">{{ busy ? 'Connexion...' : 'Connecter' }}</button>
      </form>

      <div
        style="margin-top: 0.8rem; border: 1px solid #d7e5de; border-radius: 10px; overflow: hidden; background: #eff7f4;"
        [style.display]="cameraActive ? 'block' : 'none'">
        <video #videoEl autoplay playsinline muted style="display:block; width:100%; max-height: 320px; object-fit: cover;"></video>
      </div>

      <p *ngIf="error" class="message-error" style="margin-top:0.7rem;">{{ error }}</p>
      <p *ngIf="info" class="message-success" style="margin-top:0.7rem;">{{ info }}</p>

      <p style="margin-top: 0.9rem;"><a routerLink="/login" class="muted">retour login</a></p>
    </section>
  `,
})
export class FaceLoginComponent implements OnDestroy {
  @ViewChild('videoEl') videoEl?: ElementRef<HTMLVideoElement>;

  form: FormGroup;
  error = '';
  info = '';
  busy = false;
  cameraActive = false;
  private stream: MediaStream | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router
  ) {
    this.form = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
    });
  }

  async connectWithFace(): Promise<void> {
    this.error = '';
    this.info = '';

    if (this.form.invalid) {
      this.error = 'Veuillez saisir un email valide.';
      return;
    }

    this.busy = true;

    try {
      if (!this.stream) {
        await this.startCamera();
        this.info = 'Caméra ouverte. Regardez la caméra...';
        await this.delay(1000);
      }

      const faceImageBase64 = this.captureFrame();
      if (!faceImageBase64) {
        throw new Error('Capture camera impossible.');
      }

      const faceSignature = await this.computeDHashFromDataUrl(faceImageBase64);
      const faceSignatureAlt = await this.computeDHashFromDataUrl(faceImageBase64, true);

      const { email } = this.form.getRawValue();
      this.auth.loginWithFaceId(
        email,
        faceImageBase64,
        faceSignature ?? undefined,
        faceSignatureAlt ?? undefined
      ).subscribe({
        next: (user) => {
          this.stopCamera();
          this.busy = false;
          this.router.navigate([user.roles.includes('ROLE_ADMIN') ? '/admin' : '/accounts']);
        },
        error: (err) => {
          this.busy = false;
          this.error = err?.error?.message || 'Connexion Face ID impossible.';
        },
      });
    } catch (e: unknown) {
      this.busy = false;
      this.error = e instanceof Error ? e.message : 'Erreur camera.';
    }
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  private async startCamera(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    this.cameraActive = true;

    const video = this.videoEl?.nativeElement;
    if (!video) {
      throw new Error('Lecteur vidéo indisponible.');
    }

    video.srcObject = this.stream;

    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        resolve();
      };

      const onError = () => {
        video.removeEventListener('error', onError);
        reject(new Error('Impossible de charger le flux camera.'));
      };

      video.addEventListener('loadedmetadata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
    });

    await video.play();
    await this.delay(300);
  }

  private stopCamera(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.cameraActive = false;
  }

  private captureFrame(): string | null {
    const video = this.videoEl?.nativeElement;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private computeDHashFromDataUrl(dataUrl: string, mirrorHorizontal = false): Promise<string | null> {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 9;
        canvas.height = 8;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        if (mirrorHorizontal) {
          ctx.translate(9, 0);
          ctx.scale(-1, 1);
        }

        ctx.drawImage(image, 0, 0, 9, 8);

        const pixels = ctx.getImageData(0, 0, 9, 8).data;
        let bits = '';

        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const leftIndex = (y * 9 + x) * 4;
            const rightIndex = (y * 9 + x + 1) * 4;

            const leftGray = pixels[leftIndex] + pixels[leftIndex + 1] + pixels[leftIndex + 2];
            const rightGray = pixels[rightIndex] + pixels[rightIndex + 1] + pixels[rightIndex + 2];

            bits += leftGray > rightGray ? '1' : '0';
          }
        }

        resolve(bits.length === 64 ? bits : null);
      };

      image.onerror = () => resolve(null);
      image.src = dataUrl;
    });
  }
}

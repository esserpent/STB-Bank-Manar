import { Component, OnInit } from '@angular/core';
import { NgFor, NgIf, DatePipe } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Account, AccountService } from '../../services/account.service';
import { Transaction, TransactionService } from '../../services/transaction.service';
import { AuthService, UserProfile } from '../../services/auth.service';
import { API_BASE_URL } from '../../services/api.config';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [NgFor, NgIf, DatePipe, ReactiveFormsModule],
  template: `
    <section class="card">
      <div class="user-header">
        <div class="user-info">
          <h2>{{ user?.email || 'Mon compte' }}</h2>
        </div>
        <div class="user-photo" *ngIf="hasProfilePhoto()">
          <img
            [src]="getProfilePhotoUrl(user?.profilePhotoPath)"
            (error)="handleProfileImageError($event, user?.profilePhotoPath)"
            alt="Photo profil"
            style="width:80px;height:80px;border-radius:50%;object-fit:cover;border:2px solid #0f766e;" />
        </div>
      </div>

        <div class="transfer-section" *ngIf="user">
          <h3>Photo de profil et Face ID</h3>
          <p class="muted" *ngIf="!hasProfilePhoto()">Ajoutez votre photo pour activer la connexion Face ID. Avec Face ID, aucun code de verification n'est demande.</p>
          <p class="muted" *ngIf="hasProfilePhoto()">Photo de profil configuree pour la connexion Face ID.</p>

          <div *ngIf="!hasProfilePhoto()" class="photo-input-section">
            <div class="photo-tabs">
              <button
                type="button"
                [class.active]="photoMode === 'upload'"
                (click)="switchPhotoMode('upload')"
                class="tab-button">
                📁 Telecharger
              </button>
              <button
                type="button"
                [class.active]="photoMode === 'camera'"
                (click)="switchPhotoMode('camera')"
                class="tab-button">
                📷 Appareil photo
              </button>
            </div>

            <form class="form-grid" (ngSubmit)="saveFaceId()" *ngIf="photoMode === 'upload'">
              <input type="file" accept="image/*" (change)="onProfileImageSelected($event)" />
              <button type="submit">Enregistrer photo Face ID</button>
            </form>

            <div *ngIf="photoMode === 'camera'" class="camera-section">
              <div *ngIf="!cameraImageBase64" class="camera-container">
                <video
                  #videoElement
                  autoplay
                  playsinline
                  style="width: 100%; max-width: 400px; border-radius: 8px; background: #000;">
                </video>
                <button
                  type="button"
                  (click)="takePhoto()"
                  class="form-grid"
                  style="margin-top: 1rem;">
                  📸 Prendre une photo
                </button>
              </div>

              <div *ngIf="cameraImageBase64" class="photo-preview">
                <img
                  [src]="cameraImageBase64"
                  alt="Preview"
                  style="width: 100%; max-width: 400px; border-radius: 8px;">
                <div class="button-group" style="margin-top: 1rem; display: flex; gap: 0.75rem;">
                  <button
                    type="button"
                    (click)="retakePhoto()"
                    class="btn-secondary"
                    style="flex: 1;">
                    🔄 Reprendre
                  </button>
                  <button
                    type="button"
                    (click)="saveFaceIdFromCamera()"
                    style="flex: 1; background: #002ab3; color: white; padding: 0.75rem; border: none; border-radius: 4px; cursor: pointer;">
                    ✅ Enregistrer
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button type="button" class="btn-secondary" *ngIf="user.faceIdEnabled" (click)="disableFaceId()">Desactiver Face ID</button>
          <p *ngIf="profileMessage" [class.message-success]="profileOk" [class.message-error]="!profileOk">{{ profileMessage }}</p>
        </div>
      
      <div *ngIf="account" class="account-details">
        <div class="account-header">
          <h3>Compte Bancaire</h3>
          <div class="account-info">
            <p><strong>Type de compte:</strong> {{ account.typeLabel }}</p>
            <p><strong>IBAN:</strong> {{ account.iban }}</p>
            <p><strong>Solde actuel:</strong> 
              <span class="balance">{{ (account.balanceCents / 1000).toFixed(3) }} DT</span>
            </p>
          </div>
        </div>

        <div class="transfer-section">
          <h3>Faire un virement</h3>
          <div *ngIf="account.type === 'savings'" class="info-box">
            <p><strong>⚠️ Compte épargne:</strong> Les virements ne sont pas autorisés sur ce compte. Seuls les comptes courants permettent les virements.</p>
          </div>
          <form 
            [formGroup]="transferForm" 
            (ngSubmit)="transfer()" 
            class="form-grid">
            <input type="email" formControlName="toEmail" placeholder="Email destinataire" [disabled]="account.type === 'savings'" />
            <input type="number" step="0.001" formControlName="amountDt" placeholder="Montant (DT)" [disabled]="account.type === 'savings'" />
            <input type="text" formControlName="label" placeholder="Libelle" [disabled]="account.type === 'savings'" />
            <button type="submit" [disabled]="account.type === 'savings'">Executer</button>
          </form>
          <form
            *ngIf="awaitingTransferVerification"
            [formGroup]="transferVerificationForm"
            (ngSubmit)="confirmTransfer()"
            class="form-grid"
            style="margin-top: 0.8rem;">
            <input type="text" formControlName="code" maxlength="6" placeholder="Code de verification (6 chiffres)" />
            <button type="submit">Confirmer le virement</button>
          </form>
          <p *ngIf="transferMessage" [class.message-success]="transferOk" [class.message-error]="!transferOk">
            {{ transferMessage }}
          </p>
        </div>

        <div class="transactions-section">
          <h3>Historique des virements</h3>
          <div *ngIf="transactions.length === 0" class="empty-state">
            <p>Aucun virement enregistré</p>
          </div>
          <table *ngIf="transactions.length > 0" class="transactions-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>De/Vers</th>
                <th>Montant</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let tx of transactions" [class.income]="tx.toAccountId === account.id">
                <td>{{ tx.executedAt | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>
                  <span class="tag" [class.in]="tx.toAccountId === account.id" [class.out]="tx.fromAccountId === account.id">
                    {{ tx.toAccountId === account.id ? 'Reçu' : 'Envoyé' }}
                  </span>
                </td>
                <td>
                  <span *ngIf="tx.fromAccountId === account.id">Vers compte #{{ tx.toAccountId }}</span>
                  <span *ngIf="tx.toAccountId === account.id">De compte #{{ tx.fromAccountId }}</span>
                </td>
                <td [class.income]="tx.toAccountId === account.id" class="amount">
                  <span *ngIf="tx.toAccountId === account.id">+{{ (tx.amountCents / 1000).toFixed(3) }} DT</span>
                  <span *ngIf="tx.fromAccountId === account.id">-{{ (tx.amountCents / 1000).toFixed(3) }} DT</span>
                </td>
                <td>{{ tx.label }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <style>
      .user-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.5rem;
        gap: 1rem;
      }

      .user-info {
        flex: 1;
      }

      .user-info h2 {
        margin: 0;
        color: #1e3a8a;
      }

      .user-photo {
        flex-shrink: 0;
      }

      .account-details {
        margin-top: 1.5rem;
      }

      .account-header {
        background: #f5f5f5;
        padding: 1.5rem;
        border-radius: 8px;
        margin-bottom: 2rem;
      }

      .account-header h3 {
        margin: 0 0 1rem 0;
        font-size: 1.1rem;
      }

      .account-info p {
        margin: 0.5rem 0;
        display: flex;
        justify-content: space-between;
      }

      .balance {
        font-size: 1.3rem;
        font-weight: bold;
        color: #2ecc71;
      }

      .transactions-section h3 {
        margin: 2rem 0 1rem 0;
        font-size: 1.1rem;
      }
      .info-box {
        background: #fff3cd;
        border: 1px solid #ffc107;
        border-radius: 4px;
        padding: 1rem;
        margin-bottom: 1rem;
        color: #856404;
      }

      .info-box p {
        margin: 0;
      }

      .form-grid {
        display: grid;
        gap: 0.75rem;
        margin-bottom: 1rem;
      }

      .form-grid input,
      .form-grid button {
        padding: 0.75rem;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 1rem;
      }

      .form-grid button {
        background: #002ab3;
        color: white;
        cursor: pointer;
      }

      .form-grid button:disabled {
        background: #ccc;
        cursor: not-allowed;
      }

      .message-success {
        color: #2ecc71;
        padding: 0.5rem;
        background: #d4edda;
        border: 1px solid #c3e6cb;
        border-radius: 4px;
      }

      .message-error {
        color: #e74c3c;
        padding: 0.5rem;
        background: #f8d7da;
        border: 1px solid #f5c6cb;
        border-radius: 4px;
      }
      .empty-state {
        text-align: center;
        padding: 2rem;
        color: #999;
      }

      .transactions-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 1rem;
      }

      .transactions-table thead {
        background: #f5f5f5;
        font-weight: bold;
      }

      .transactions-table th {
        padding: 0.75rem;
        text-align: left;
        border-bottom: 2px solid #ddd;
      }

      .transactions-table td {
        padding: 0.75rem;
        border-bottom: 1px solid #eee;
      }

      .transactions-table tr:hover {
        background: #f9f9f9;
      }

      .tag {
        display: inline-block;
        padding: 0.25rem 0.75rem;
        border-radius: 4px;
        font-size: 0.85rem;
        font-weight: bold;
      }

      .tag.in {
        background: #d4edda;
        color: #155724;
      }

      .tag.out {
        background: #f8d7da;
        color: #721c24;
      }

      .amount {
        font-weight: bold;
      }

      .amount.income {
        color: #2ecc71;
      }

      .photo-input-section {
        margin: 1rem 0;
      }

      .photo-tabs {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 1rem;
        border-bottom: 2px solid #ddd;
      }

      .tab-button {
        padding: 0.75rem 1rem;
        border: none;
        background: transparent;
        cursor: pointer;
        font-size: 1rem;
        color: #666;
        border-bottom: 3px solid transparent;
        transition: all 0.3s ease;
      }

      .tab-button.active {
        color: #0f766e;
        border-bottom-color: #0f766e;
        font-weight: bold;
      }

      .tab-button:hover {
        color: #0f766e;
      }

      .camera-section {
        margin: 1rem 0;
      }

      .camera-container {
        text-align: center;
      }

      .photo-preview {
        text-align: center;
      }

      .button-group {
        display: flex;
        gap: 0.75rem;
      }

      .btn-secondary {
        padding: 0.75rem;
        border: 1px solid #ddd;
        border-radius: 4px;
        background: #f5f5f5;
        color: #333;
        cursor: pointer;
        font-size: 1rem;
        transition: all 0.3s ease;
      }

      .btn-secondary:hover {
        background: #e0e0e0;
      }
    </style>
  `
})
export class AccountsComponent implements OnInit {
  user: UserProfile | null = null;
  account: Account | null = null;
  transactions: Transaction[] = [];
  transferForm!: FormGroup;
  transferVerificationForm!: FormGroup;
  transferMessage = '';
  transferOk = true;
  awaitingTransferVerification = false;
  faceImageBase64: string | null = null;
  profileMessage = '';
  profileOk = true;
  apiOrigin = '';
  fallbackApiOrigin = '';
  photoMode: 'upload' | 'camera' = 'upload';
  cameraImageBase64: string | null = null;
  videoStream: MediaStream | null = null;

  constructor(
    private readonly accountService: AccountService,
    private readonly transactionService: TransactionService,
    private readonly authService: AuthService,
    private readonly fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.transferForm = this.fb.nonNullable.group({
      toEmail: ['', [Validators.required, Validators.email]],
      amountDt: [0, [Validators.required, Validators.min(0.001)]],
      label: ['Virement', [Validators.required, Validators.minLength(2)]],
    });

    this.transferVerificationForm = this.fb.nonNullable.group({
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    });

    // Get current user
    this.user = this.authService.getCurrentUser();
    this.apiOrigin = API_BASE_URL.replace(/\/api$/, '');
    this.fallbackApiOrigin = this.apiOrigin.includes('8002')
      ? this.apiOrigin.replace('8002', '8001')
      : this.apiOrigin.replace('8001', '8002');

    this.authService.ensureProfileLoaded().subscribe((u) => {
      if (u) {
        this.user = u;
        this.refreshFaceSignatureIfNeeded();
      }
    });

    this.refreshFaceSignatureIfNeeded();

    // Get first account (user has only one)
    this.accountService.getAccounts().subscribe((accounts) => {
      if (accounts.length > 0) {
        this.account = accounts[0];
        
        // Get transactions for this account
        this.transactionService.getHistory(this.account.id).subscribe((txs) => {
          this.transactions = txs.sort((a, b) => 
            new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime()
          );
        });
      }
    });
  }

  onProfileImageSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    this.faceImageBase64 = null;

    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) {
        this.profileOk = false;
        this.profileMessage = 'Lecture de la photo impossible.';
        return;
      }

      this.compressImage(result)
        .then((compressed) => {
          this.faceImageBase64 = compressed;
          this.profileOk = true;
          this.profileMessage = 'Photo prete pour enregistrement.';
        })
        .catch(() => {
          this.profileOk = false;
          this.profileMessage = 'Compression de la photo impossible.';
        });
    };
    reader.readAsDataURL(file);
  }

  saveFaceId(): void {
    console.log('saveFaceId() called');
    
    if (this.hasProfilePhoto()) {
      this.profileOk = false;
      this.profileMessage = 'Une photo de profil existe deja. Vous ne pouvez pas en ajouter une autre.';
      console.warn('saveFaceId: Photo existe déjà');
      return;
    }

    if (!this.faceImageBase64) {
      this.profileOk = false;
      this.profileMessage = 'Choisissez une photo avant de sauvegarder.';
      console.warn('saveFaceId: Pas de photo sélectionnée');
      return;
    }

    console.log('saveFaceId: Photo sélectionnée, taille base64:', this.faceImageBase64.length);

    this.computeDHashFromDataUrl(this.faceImageBase64).then((faceSignature) => {
      this.authService.saveFaceId(this.faceImageBase64 as string, faceSignature ?? undefined).subscribe({
        next: (res) => {
          console.log('saveFaceId: Succes', res);
          this.profileOk = true;
          this.profileMessage = res.message;
          const current = this.user;
          if (current) {
            this.user = {
              ...current,
              profilePhotoPath: res.profilePhotoPath ?? current.profilePhotoPath ?? null,
              profilePhotoData: res.profilePhotoData ?? current.profilePhotoData ?? null,
              faceIdEnabled: res.faceIdEnabled,
            };
            localStorage.setItem('stb_user', JSON.stringify(this.user));
          }

          this.authService.fetchProfile().subscribe({
            next: (u) => {
              console.log('saveFaceId: Profil rafraichi', u);
              this.user = u;
            },
            error: () => {
              // Keep local optimistic state when profile refresh fails.
            },
          });
        },
        error: (err) => {
          console.error('saveFaceId: Erreur', err);
          this.profileOk = false;
          this.profileMessage = err?.error?.message || 'Impossible d\'enregistrer Face ID.';
        },
      });
    });
  }

  disableFaceId(): void {
    this.authService.disableFaceId().subscribe({
      next: () => {
        this.profileOk = true;
        this.profileMessage = 'Face ID desactive.';
        if (this.user) {
          this.user = {
            ...this.user,
            faceIdEnabled: false,
          };
          localStorage.setItem('stb_user', JSON.stringify(this.user));
        }

        this.authService.fetchProfile().subscribe({
          next: (u) => {
            this.user = u;
          },
          error: () => {
            // Keep local optimistic state when profile refresh fails.
          },
        });
      },
      error: (err) => {
        this.profileOk = false;
        this.profileMessage = err?.error?.message || 'Impossible de desactiver Face ID.';
      },
    });
  }

  hasProfilePhoto(): boolean {
    return Boolean(
      (this.user?.profilePhotoData && this.user.profilePhotoData.trim() !== '') ||
      (this.user?.profilePhotoPath && this.user.profilePhotoPath.trim() !== '')
    );
  }

  getProfilePhotoUrl(path: string | null | undefined): string {
    if (this.user?.profilePhotoData && this.user.profilePhotoData.trim() !== '') {
      return this.user.profilePhotoData;
    }

    if (!path) {
      return '';
    }

    if (/^https?:\/\//.test(path)) {
      return path;
    }

    return `${this.apiOrigin}${path}`;
  }

  handleProfileImageError(event: Event, path: string | null | undefined): void {
    const img = event.target as HTMLImageElement;
    if (!path || img.dataset['fallbackApplied'] === '1') {
      return;
    }

    img.dataset['fallbackApplied'] = '1';
    img.src = `${this.fallbackApiOrigin}${path}`;
  }

  private compressImage(dataUrl: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponible'));
          return;
        }

        ctx.drawImage(image, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed);
      };
      image.onerror = () => reject(new Error('Image invalide'));
      image.src = dataUrl;
    });
  }

  switchPhotoMode(mode: 'upload' | 'camera'): void {
    this.photoMode = mode;
    this.cameraImageBase64 = null;
    this.faceImageBase64 = null;
    this.profileMessage = '';

    if (mode === 'camera') {
      setTimeout(() => this.initCamera(), 100);
    } else if (this.videoStream) {
      this.stopCamera();
    }
  }

  private initCamera(): void {
    const video = document.querySelector('video') as HTMLVideoElement;
    if (!video) {
      console.warn('Élément vidéo non trouvé');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        this.videoStream = stream;
        video.srcObject = stream;
        console.log('Caméra initialisée');
      })
      .catch((err) => {
        console.error('Erreur accès caméra:', err);
        this.profileOk = false;
        this.profileMessage = 'Impossible d\'accéder à la caméra. Vérifiez les permissions.';
      });
  }

  private stopCamera(): void {
    if (this.videoStream) {
      this.videoStream.getTracks().forEach((track) => track.stop());
      this.videoStream = null;
    }
  }

  takePhoto(): void {
    const video = document.querySelector('video') as HTMLVideoElement;
    if (!video) {
      console.warn('Élément vidéo non trouvé');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.profileOk = false;
      this.profileMessage = 'Canvas indisponible';
      return;
    }

    ctx.drawImage(video, 0, 0);
    this.cameraImageBase64 = canvas.toDataURL('image/jpeg', 0.82);
    console.log('Photo prise et compressée');
  }

  retakePhoto(): void {
    this.cameraImageBase64 = null;
    this.profileMessage = '';
    console.log('Photo supprimée, prêt à reprendre');
  }

  saveFaceIdFromCamera(): void {
    console.log('saveFaceIdFromCamera() called');

    if (this.hasProfilePhoto()) {
      this.profileOk = false;
      this.profileMessage = 'Une photo de profil existe déjà. Vous ne pouvez pas en ajouter une autre.';
      console.warn('saveFaceIdFromCamera: Photo existe déjà');
      return;
    }

    if (!this.cameraImageBase64) {
      this.profileOk = false;
      this.profileMessage = 'Prenez une photo avant de sauvegarder.';
      console.warn('saveFaceIdFromCamera: Pas de photo prise');
      return;
    }

    console.log('saveFaceIdFromCamera: Photo prise, taille base64:', this.cameraImageBase64.length);

    this.computeDHashFromDataUrl(this.cameraImageBase64).then((faceSignature) => {
      this.authService.saveFaceId(this.cameraImageBase64 as string, faceSignature ?? undefined).subscribe({
        next: (res) => {
          console.log('saveFaceIdFromCamera: Succes', res);
          this.profileOk = true;
          this.profileMessage = res.message;
          this.stopCamera();

          const current = this.user;
          if (current) {
            this.user = {
              ...current,
              profilePhotoPath: res.profilePhotoPath ?? current.profilePhotoPath ?? null,
              profilePhotoData: res.profilePhotoData ?? current.profilePhotoData ?? null,
              faceIdEnabled: res.faceIdEnabled,
            };
            localStorage.setItem('stb_user', JSON.stringify(this.user));
          }

          this.authService.fetchProfile().subscribe({
            next: (u) => {
              console.log('saveFaceIdFromCamera: Profil rafraichi', u);
              this.user = u;
            },
            error: () => {
              // Keep local optimistic state when profile refresh fails.
            },
          });
        },
        error: (err) => {
          console.error('saveFaceIdFromCamera: Erreur', err);
          this.profileOk = false;
          this.profileMessage = err?.error?.message || 'Impossible d\'enregistrer Face ID.';
        },
      });
    });
  }

  private computeDHashFromDataUrl(dataUrl: string): Promise<string | null> {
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

  private refreshFaceSignatureIfNeeded(): void {
    if (!this.user?.faceIdEnabled || !this.user.profilePhotoData) {
      return;
    }

    this.computeDHashFromDataUrl(this.user.profilePhotoData).then((signature) => {
      if (!signature) {
        return;
      }

      this.authService.saveFaceId('', signature).subscribe({
        next: () => {
          // Silent migration for legacy accounts.
        },
        error: () => {
          // Ignore migration errors; normal flows continue.
        },
      });
    });
  }

  transfer(): void {
    if (!this.account) {
      this.transferMessage = 'Compte indisponible.';
      this.transferOk = false;

      return;
    }

    if (this.transferForm.invalid) {
      this.transferMessage = 'Veuillez saisir un email valide et un montant valide.';
      this.transferOk = false;

      return;
    }

    const { toEmail, amountDt, label } = this.transferForm.getRawValue();
    const amountCents = Math.round(Number(amountDt) * 1000);
    const sourceAccountId = this.account.id;

    this.transactionService
      .transfer({
        fromAccountId: sourceAccountId,
        toEmail,
        amountCents,
        label,
      })
      .subscribe({
        next: () => {
          this.awaitingTransferVerification = true;
          this.transferMessage = 'Code de verification envoye par email. Entrez le code pour finaliser le virement.';
          this.transferOk = true;
        },
        error: (err) => {
          this.transferMessage = err?.error?.message || 'Echec de l envoi du code de verification.';
          this.transferOk = false;
        },
      });
  }

  confirmTransfer(): void {
    if (this.transferVerificationForm.invalid) {
      this.transferMessage = 'Veuillez saisir un code de verification valide.';
      this.transferOk = false;
      return;
    }

    const { code } = this.transferVerificationForm.getRawValue();

    this.transactionService.confirmTransfer({ code }).subscribe({
      next: () => {
        this.transferMessage = 'Virement execute avec succes. Un email de recu a ete envoye.';
        this.transferOk = true;
        this.awaitingTransferVerification = false;
        this.transferVerificationForm.reset();
        this.transferForm.patchValue({ amountDt: 0, label: 'Virement' });

        this.accountService.getAccounts().subscribe((accounts) => {
          if (accounts.length > 0) {
            this.account = accounts[0];
          }
        });

        if (this.account) {
          const sourceAccountId = this.account.id;
          this.transactionService.getHistory(sourceAccountId).subscribe((txs) => {
            this.transactions = txs.sort((a, b) =>
              new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime()
            );
          });
        }
      },
      error: (err) => {
        this.transferMessage = err?.error?.message || 'Echec de confirmation du virement.';
        this.transferOk = false;
      },
    });
  }
}

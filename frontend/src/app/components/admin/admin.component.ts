import { Component, OnDestroy, OnInit } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService, UserProfile } from '../../services/auth.service';
import { API_BASE_URL } from '../../services/api.config';

interface AdminUser {
  id: number;
  email: string;
  roles: string[];
  isBanned: boolean;
  accountsCount?: number;
  totalBalanceCents?: number;
}

type AccountType = 'checking' | 'savings';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [NgFor, NgIf, ReactiveFormsModule],
  template: `
    <section class="card">
      <h2>Panneau Administrateur</h2>

      <div class="card" style="margin-bottom: 1rem;">
        <h3>Mon Face ID</h3>
        <p class="muted" *ngIf="!hasProfilePhoto()">Ajoutez votre photo pour activer la connexion Face ID.</p>
        <p class="muted" *ngIf="hasProfilePhoto()">Photo de profil configuree pour la connexion Face ID.</p>

        <div *ngIf="hasProfilePhoto()" style="margin: 0.75rem 0 1rem 0; display:flex; align-items:center; gap:0.9rem;">
          <img
            [src]="getProfilePhotoUrl(currentUser?.profilePhotoPath)"
            alt="Photo admin"
            style="width:78px; height:78px; border-radius:50%; object-fit:cover; border:2px solid #0f766e;"
          />
          <div class="muted">Cette photo est utilisee comme photo de profil (PDP) et Face ID.</div>
        </div>

        <div *ngIf="hasProfilePhoto()" style="margin-bottom: 0.75rem; display:flex; gap:0.5rem;">
          <button type="button" class="btn-secondary" (click)="startPhotoChange()" *ngIf="!forcePhotoEdit">Changer la photo</button>
          <button type="button" class="btn-secondary" (click)="cancelPhotoChange()" *ngIf="forcePhotoEdit">Annuler</button>
        </div>

        <div *ngIf="!hasProfilePhoto() || forcePhotoEdit">
          <div style="display:flex; gap:0.5rem; margin-bottom: 1rem; border-bottom: 2px solid #ddd;">
            <button type="button" [class.btn-secondary]="photoMode !== 'upload'" (click)="switchPhotoMode('upload')">📁 Telecharger</button>
            <button type="button" [class.btn-secondary]="photoMode !== 'camera'" (click)="switchPhotoMode('camera')">📷 Appareil photo</button>
          </div>

          <form class="form-grid" (ngSubmit)="saveFaceId()" *ngIf="photoMode === 'upload'">
            <input type="file" accept="image/*" (change)="onProfileImageSelected($event)" />
            <button type="submit">Enregistrer photo Face ID</button>
          </form>

          <div *ngIf="photoMode === 'camera'">
            <div *ngIf="!cameraImageBase64">
              <video autoplay playsinline style="width:100%; max-width:400px; border-radius:8px; background:#000;"></video>
              <button type="button" (click)="takePhoto()" style="margin-top: 1rem; width:100%;">📸 Prendre une photo</button>
            </div>

            <div *ngIf="cameraImageBase64">
              <img [src]="cameraImageBase64" alt="Preview" style="width:100%; max-width:400px; border-radius:8px;" />
              <div style="margin-top:1rem; display:flex; gap:0.75rem;">
                <button type="button" class="btn-secondary" style="flex:1;" (click)="retakePhoto()">Reprendre</button>
                <button type="button" style="flex:1;" (click)="saveFaceIdFromCamera()">Enregistrer</button>
              </div>
            </div>
          </div>
        </div>

        <button type="button" class="btn-secondary" *ngIf="currentUser?.faceIdEnabled" (click)="disableFaceId()">Desactiver Face ID</button>
        <p *ngIf="profileMessage" [class.message-success]="profileOk" [class.message-error]="!profileOk">{{ profileMessage }}</p>
      </div>
      
      <div>
        <h3>Creer un nouvel utilisateur</h3>
        <form [formGroup]="form" (ngSubmit)="createUser()" class="form-grid">
          <input formControlName="email" type="email" placeholder="Email" />
          <input formControlName="password" type="password" placeholder="Mot de passe" />
          <select formControlName="role">
            <option value="ROLE_USER">Client</option>
            <option value="ROLE_ADMIN">Administrateur</option>
          </select>
          <select formControlName="accountType" *ngIf="form.get('role')?.value === 'ROLE_USER'">
            <option value="checking">Compte courant</option>
            <option value="savings">Compte epargne</option>
          </select>
          <button type="submit">Creer</button>
        </form>
        <p *ngIf="message" [class.message-success]="messageType === 'success'" [class.message-error]="messageType === 'error'">
          {{ message }}
        </p>
      </div>

      <div>
        <h3>Utilisateurs existants</h3>
        <button type="button" class="btn-secondary" (click)="loadUsers()">Rafraichir</button>

        <div *ngFor="let user of users" class="row">
          <div *ngIf="editingUserId !== user.id" class="form-grid">
            <div><strong>{{ user.email }}</strong></div>
            <div>
              <span class="badge" [class.badge-admin]="user.roles.includes('ROLE_ADMIN')" [class.badge-client]="!user.roles.includes('ROLE_ADMIN')">
                {{ user.roles.includes('ROLE_ADMIN') ? 'Administrateur' : 'Client' }}
              </span>
              <span class="badge badge-ban" *ngIf="user.isBanned">Banni</span>
              <div *ngIf="!user.roles.includes('ROLE_ADMIN')" style="margin-top: 0.4rem; font-size: 0.92rem; color: #374151;">
                Solde client: <strong>{{ formatDt(user.totalBalanceCents ?? 0) }}</strong>
              </div>
            </div>
            <div class="row-actions">
              <button type="button" (click)="startEdit(user)">Modifier</button>
              <button
                type="button"
                class="btn-secondary"
                *ngIf="!user.roles.includes('ROLE_ADMIN')"
                (click)="startBalanceEdit(user)">
                Modifier solde
              </button>
              <button type="button" class="btn-warning" *ngIf="!user.roles.includes('ROLE_ADMIN') && !user.isBanned" (click)="banUser(user.id)">Bannir</button>
              <button type="button" class="btn-secondary" *ngIf="!user.roles.includes('ROLE_ADMIN') && user.isBanned" (click)="unbanUser(user.id)">Debannir</button>
              <button type="button" class="btn-danger" (click)="deleteUser(user.id)">Supprimer</button>
            </div>
          </div>

          <form
            *ngIf="editingBalanceUserId === user.id"
            [formGroup]="balanceForm"
            (ngSubmit)="saveBalance(user.id)"
            class="form-grid"
            style="margin-top: 0.5rem;">
            <input formControlName="balanceDt" type="number" step="0.001" placeholder="Nouveau solde (DT)" />
            <div class="row-actions">
              <button type="submit">Enregistrer solde</button>
              <button type="button" class="btn-secondary" (click)="cancelBalanceEdit()">Annuler</button>
            </div>
          </form>

          <form *ngIf="editingUserId === user.id" [formGroup]="editForm" (ngSubmit)="saveEdit(user.id)" class="form-grid">
            <input formControlName="email" type="email" placeholder="Email" />
            <input formControlName="password" type="password" placeholder="Nouveau mot de passe (optionnel)" />
            <select formControlName="role">
              <option value="ROLE_USER">Client</option>
              <option value="ROLE_ADMIN">Administrateur</option>
            </select>
            <div class="row-actions">
              <button type="submit">Enregistrer</button>
              <button type="button" class="btn-secondary" (click)="cancelEdit()">Annuler</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  `
})
export class AdminComponent implements OnInit, OnDestroy {
  private readonly apiOrigin = API_BASE_URL.replace(/\/api$/, '');
  form!: FormGroup;
  editForm!: FormGroup;
  balanceForm!: FormGroup;
  users: AdminUser[] = [];
  editingUserId: number | null = null;
  editingBalanceUserId: number | null = null;
  message = '';
  messageType: 'success' | 'error' = 'success';
  currentUser: UserProfile | null = null;
  faceImageBase64: string | null = null;
  cameraImageBase64: string | null = null;
  photoMode: 'upload' | 'camera' = 'upload';
  forcePhotoEdit = false;
  profileMessage = '';
  profileOk = true;
  private videoStream: MediaStream | null = null;

  constructor(
    private readonly fb: FormBuilder,
    private readonly http: HttpClient,
    private readonly authService: AuthService
  ) {
    this.form = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(5)]],
      role: ['ROLE_USER', [Validators.required]],
      accountType: ['checking' as AccountType, [Validators.required]]
    });

    this.editForm = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: [''],
      role: ['ROLE_USER', [Validators.required]]
    });

    this.balanceForm = this.fb.nonNullable.group({
      balanceDt: [0, [Validators.required, Validators.min(0)]],
    });

    this.loadUsers();
  }

  ngOnInit(): void {
    this.currentUser = this.authService.getCurrentUser();
    this.authService.ensureProfileLoaded().subscribe((u) => {
      if (u) {
        this.currentUser = u;
      }
    });
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  hasProfilePhoto(): boolean {
    return Boolean(
      (this.currentUser?.profilePhotoData && this.currentUser.profilePhotoData.trim() !== '') ||
      (this.currentUser?.profilePhotoPath && this.currentUser.profilePhotoPath.trim() !== '')
    );
  }

  getProfilePhotoUrl(path: string | null | undefined): string {
    if (this.currentUser?.profilePhotoData && this.currentUser.profilePhotoData.trim() !== '') {
      return this.currentUser.profilePhotoData;
    }

    if (!path) {
      return '';
    }

    if (/^https?:\/\//.test(path)) {
      return path;
    }

    return `${this.apiOrigin}${path}`;
  }

  switchPhotoMode(mode: 'upload' | 'camera'): void {
    this.photoMode = mode;
    this.cameraImageBase64 = null;
    this.faceImageBase64 = null;
    this.profileMessage = '';

    if (mode === 'camera') {
      setTimeout(() => this.initCamera(), 100);
    } else {
      this.stopCamera();
    }
  }

  startPhotoChange(): void {
    this.forcePhotoEdit = true;
    this.profileMessage = '';
    this.switchPhotoMode('upload');
  }

  cancelPhotoChange(): void {
    this.forcePhotoEdit = false;
    this.cameraImageBase64 = null;
    this.faceImageBase64 = null;
    this.profileMessage = '';
    this.stopCamera();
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

      this.faceImageBase64 = result;
      this.profileOk = true;
      this.profileMessage = 'Photo prete pour enregistrement.';
    };
    reader.readAsDataURL(file);
  }

  saveFaceId(): void {
    if (!this.faceImageBase64) {
      this.profileOk = false;
      this.profileMessage = 'Choisissez une photo avant de sauvegarder.';
      return;
    }

    this.computeDHashFromDataUrl(this.faceImageBase64).then((faceSignature) => {
      this.authService.saveFaceId(this.faceImageBase64 as string, faceSignature ?? undefined).subscribe({
        next: (res) => {
          this.profileOk = true;
          this.profileMessage = res.message;
          this.forcePhotoEdit = false;
          this.authService.fetchProfile().subscribe((u) => {
            this.currentUser = u;
          });
        },
        error: (err) => {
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
        if (this.currentUser) {
          this.currentUser = { ...this.currentUser, faceIdEnabled: false };
        }
      },
      error: (err) => {
        this.profileOk = false;
        this.profileMessage = err?.error?.message || 'Impossible de desactiver Face ID.';
      },
    });
  }

  private initCamera(): void {
    const video = document.querySelector('video') as HTMLVideoElement;
    if (!video) {
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        this.videoStream = stream;
        video.srcObject = stream;
      })
      .catch(() => {
        this.profileOk = false;
        this.profileMessage = 'Impossible d\'acceder a la camera.';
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
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.drawImage(video, 0, 0);
    this.cameraImageBase64 = canvas.toDataURL('image/jpeg', 0.82);
  }

  retakePhoto(): void {
    this.cameraImageBase64 = null;
    this.profileMessage = '';
  }

  saveFaceIdFromCamera(): void {
    if (!this.cameraImageBase64) {
      this.profileOk = false;
      this.profileMessage = 'Prenez une photo avant de sauvegarder.';
      return;
    }

    this.computeDHashFromDataUrl(this.cameraImageBase64).then((faceSignature) => {
      this.authService.saveFaceId(this.cameraImageBase64 as string, faceSignature ?? undefined).subscribe({
        next: (res) => {
          this.profileOk = true;
          this.profileMessage = res.message;
          this.forcePhotoEdit = false;
          this.stopCamera();
          this.authService.fetchProfile().subscribe((u) => {
            this.currentUser = u;
          });
        },
        error: (err) => {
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

  createUser(): void {
    if (this.form.invalid) {
      this.message = 'Veuillez remplir tous les champs correctement.';
      this.messageType = 'error';
      return;
    }

    const { email, password, role, accountType } = this.form.getRawValue();
    this.http.post<AdminUser>(`${API_BASE_URL}/admin/users`, { email, password, roles: [role], accountType }).subscribe({
      next: () => {
        this.message = `Compte cree: ${email}`;
        this.messageType = 'success';
        this.form.reset();
        this.form.patchValue({ role: 'ROLE_USER', accountType: 'checking' });
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors de la cr�ation du compte.';
        this.messageType = 'error';
      }
    });
  }

  loadUsers(): void {
    this.http.get<AdminUser[]>(`${API_BASE_URL}/admin/users`).subscribe({
      next: (users) => {
        this.users = users;
      },
      error: () => {
        this.message = 'Impossible de charger les utilisateurs.';
        this.messageType = 'error';
      }
    });
  }

  startEdit(user: AdminUser): void {
    this.editingUserId = user.id;
    this.editForm.patchValue({
      email: user.email,
      password: '',
      role: user.roles.includes('ROLE_ADMIN') ? 'ROLE_ADMIN' : 'ROLE_USER'
    });
  }

  cancelEdit(): void {
    this.editingUserId = null;
  }

  saveEdit(userId: number): void {
    if (this.editForm.invalid) {
      this.message = 'Formulaire de modification invalide.';
      this.messageType = 'error';
      return;
    }

    const { email, password, role } = this.editForm.getRawValue();
    const payload: { email: string; roles: string[]; password?: string } = {
      email,
      roles: [role]
    };

    if (password?.trim()) {
      payload.password = password;
    }

    this.http.put<AdminUser>(`${API_BASE_URL}/admin/users/${userId}`, payload).subscribe({
      next: () => {
        this.message = 'Utilisateur modifie avec succes.';
        this.messageType = 'success';
        this.editingUserId = null;
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors de la modification.';
        this.messageType = 'error';
      }
    });
  }

  deleteUser(userId: number): void {
    this.http.delete<{ message: string }>(`${API_BASE_URL}/admin/users/${userId}`).subscribe({
      next: () => {
        this.message = 'Utilisateur supprime.';
        this.messageType = 'success';
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors de la suppression.';
        this.messageType = 'error';
      }
    });
  }

  banUser(userId: number): void {
    this.http.patch<{ message: string }>(`${API_BASE_URL}/admin/users/${userId}/ban`, { isBanned: true }).subscribe({
      next: () => {
        this.message = 'Utilisateur banni.';
        this.messageType = 'success';
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors du bannissement.';
        this.messageType = 'error';
      }
    });
  }

  unbanUser(userId: number): void {
    this.http.patch<{ message: string }>(`${API_BASE_URL}/admin/users/${userId}/ban`, { isBanned: false }).subscribe({
      next: () => {
        this.message = 'Utilisateur debanni.';
        this.messageType = 'success';
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors du debannissement.';
        this.messageType = 'error';
      }
    });
  }

  formatDt(amountCents: number): string {
    return `${(amountCents / 1000).toFixed(3)} DT`;
  }

  startBalanceEdit(user: AdminUser): void {
    this.editingBalanceUserId = user.id;
    this.balanceForm.patchValue({
      balanceDt: Number(((user.totalBalanceCents ?? 0) / 1000).toFixed(3)),
    });
  }

  cancelBalanceEdit(): void {
    this.editingBalanceUserId = null;
    this.balanceForm.reset();
  }

  saveBalance(userId: number): void {
    if (this.balanceForm.invalid) {
      this.message = 'Montant de solde invalide.';
      this.messageType = 'error';
      return;
    }

    const { balanceDt } = this.balanceForm.getRawValue();
    const balanceCents = Math.round(Number(balanceDt) * 1000);

    this.http.patch<{ message: string }>(`${API_BASE_URL}/admin/users/${userId}/balance`, { balanceCents }).subscribe({
      next: () => {
        this.message = 'Solde client modifie avec succes.';
        this.messageType = 'success';
        this.editingBalanceUserId = null;
        this.loadUsers();
      },
      error: (err) => {
        this.message = err.error?.message || 'Erreur lors de la modification du solde.';
        this.messageType = 'error';
      }
    });
  }
}

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { API_BASE_URL } from './api.config';
import { catchError, map, Observable, of, switchMap, tap, throwError } from 'rxjs';

export interface UserProfile {
  id: number;
  email: string;
  roles: string[];
  isBanned?: boolean;
  profilePhotoPath?: string | null;
  profilePhotoData?: string | null;
  faceIdEnabled?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userStorageKey = 'stb_user';
  private readonly fallbackApiBaseUrl = API_BASE_URL.includes('8080')
    ? API_BASE_URL.replace('8080', '8081')
    : API_BASE_URL;

  constructor(private readonly http: HttpClient, private readonly router: Router) {}

  login(email: string, password: string, recaptchaToken: string): Observable<{ message?: string; email?: string; token?: string }> {
    return this.http.post<{ message?: string; email?: string; token?: string }>(`${API_BASE_URL}/login`, {
      email,
      password,
      recaptchaToken,
    });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API_BASE_URL}/forgot-password`, { email });
  }

  resetPassword(email: string, code: string, newPassword: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API_BASE_URL}/reset-password`, {
      email,
      code,
      newPassword,
    });
  }

  loginWithFaceId(email: string, faceImageBase64: string, faceSignature?: string, faceSignatureAlt?: string): Observable<UserProfile> {
    return this.http
      .post<{ token: string }>(`${API_BASE_URL}/face-login`, { email, faceImageBase64, faceSignature, faceSignatureAlt })
      .pipe(
        tap((res) => localStorage.setItem('stb_token', res.token)),
        switchMap(() => this.fetchProfile())
      );
  }

  verifyCode(email: string, code: string): Observable<UserProfile> {
    return this.http
      .post<{ token: string }>(`${API_BASE_URL}/verify-code`, { email, code })
      .pipe(
        tap((res) => localStorage.setItem('stb_token', res.token)),
        switchMap(() => this.fetchProfile())
      );
  }

  saveFaceId(imageBase64: string, faceSignature?: string): Observable<{ message: string; profilePhotoPath?: string | null; profilePhotoData?: string | null; faceIdEnabled: boolean }> {
    return this.http
      .post<{ message: string; profilePhotoPath?: string | null; profilePhotoData?: string | null; faceIdEnabled: boolean }>(`${API_BASE_URL}/me/face-id`, {
        imageBase64,
        faceSignature,
      })
      .pipe(
        catchError(() =>
          this.http.post<{ message: string; profilePhotoPath?: string | null; profilePhotoData?: string | null; faceIdEnabled: boolean }>(
            `${this.fallbackApiBaseUrl}/me/face-id`,
            { imageBase64, faceSignature }
          )
        ),
        catchError((err) => throwError(() => err))
      );
  }

  disableFaceId(): Observable<{ message: string }> {
    return this.http
      .delete<{ message: string }>(`${API_BASE_URL}/me/face-id`)
      .pipe(
        catchError(() => this.http.delete<{ message: string }>(`${this.fallbackApiBaseUrl}/me/face-id`)),
        catchError((err) => throwError(() => err))
      );
  }

  register(email: string, password: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API_BASE_URL}/register`, { email, password });
  }

  logout(): void {
    localStorage.removeItem('stb_token');
    localStorage.removeItem(this.userStorageKey);
    this.router.navigate(['/login']);
  }

  isLoggedIn(): boolean {
    return Boolean(localStorage.getItem('stb_token'));
  }

  fetchProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${API_BASE_URL}/me`).pipe(
      tap((user) => localStorage.setItem(this.userStorageKey, JSON.stringify(user)))
    );
  }

  getCurrentUser(): UserProfile | null {
    const raw = localStorage.getItem(this.userStorageKey);
    if (!raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      localStorage.removeItem(this.userStorageKey);
      return null;
    }
  }

  isAdmin(): boolean {
    return this.getCurrentUser()?.roles.includes('ROLE_ADMIN') ?? false;
  }

  isClient(): boolean {
    return !this.isAdmin() && this.isLoggedIn();
  }

  ensureProfileLoaded(): Observable<UserProfile | null> {
    const existing = this.getCurrentUser();
    if (existing) {
      return of(existing);
    }

    if (!this.isLoggedIn()) {
      return of(null);
    }

    return this.fetchProfile().pipe(
      map((user) => user as UserProfile | null)
    );
  }
}

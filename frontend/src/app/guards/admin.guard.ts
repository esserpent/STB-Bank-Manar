import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { map } from 'rxjs';

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    router.navigate(['/login']);
    return false;
  }

  if (auth.isAdmin()) {
    return true;
  }

  return auth.ensureProfileLoaded().pipe(
    map((user) => {
      if (user?.roles.includes('ROLE_ADMIN')) {
        return true;
      }

      router.navigate(['/accounts']);
      return false;
    })
  );
};

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { CompanyContextService } from '@services/company-context.service';
import { AuthService } from '@services/auth.service';
import { map, of } from 'rxjs';

/**
 * @description Guard funcional que asegura que el usuario pertenezca a al menos una clínica antes de entrar al módulo clínico.
 */
export const hasCompanyGuard: CanActivateFn = () => {
  const router = inject(Router);
  const companyContext = inject(CompanyContextService);
  const authService = inject(AuthService);

  const currentUser = authService.currentUser();
  if (!currentUser?.usr_uuid) {
    return router.createUrlTree(['/auth/login']);
  }

  // Si ya tiene una clínica activa y roles válidos en memoria, permitir acceso
  const activeCompany = companyContext.activeCompany();
  const userRoles = companyContext.userRoles();
  if (activeCompany && userRoles.length > 0) {
    return true;
  }

  // Si no hay clínicas o el contexto no está sincronizado, verificar contra la API
  return companyContext.loadUserCompanies(currentUser.usr_uuid).pipe(
    map((companies) => {
      if (companies && companies.length > 0) {
        return true;
      }
      return router.createUrlTree(['/admin/user/company-onboarding']);
    })
  );
};

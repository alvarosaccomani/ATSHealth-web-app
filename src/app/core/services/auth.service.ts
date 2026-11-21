import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthData, AuthSingleResult, AuthUser, ConfirmAccountPayload, ForgotPasswordPayload, LoginCredentials, RegisterPayload, ResetPasswordPayload, SSOVerifyPayload } from '@interfaces/auth';
import { SingleResult } from '@interfaces/common';
import { CompanyContextService } from '@services/company-context.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly companyContextService = inject(CompanyContextService);

  private readonly _token = signal<string | null>(this.getStoredToken());
  private readonly _currentUser = signal<AuthUser | null>(this.getStoredUser());
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly token = this._token.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token()));

  constructor() {
    // Si ya hay usuario recuperado de sesión al iniciar la app, cargar sus empresas
    const user = this._currentUser();
    if (user?.usr_uuid) {
      this.companyContextService.loadUserCompanies(user.usr_uuid).subscribe();
    }
  }

  /**
   * @description Realiza el inicio de sesión contra el endpoint /login de la API.
   *
   * @param credentials Datos de acceso del usuario (nick/email y password).
   * @returns Observable con el resultado del inicio de sesión.
   */
  login(credentials: LoginCredentials): Observable<AuthSingleResult> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders().set('content-type', 'application/json');
    const body = {
      usr_user: credentials.usr_user.trim(),
      usr_password: credentials.usr_password,
      gettoken: credentials.gettoken ?? true,
    };

    return this.http
      .post<AuthSingleResult>(`${environment.apiUrl}login`, body, { headers })
      .pipe(
        tap({
          next: (res) => {
            this.isLoading.set(false);
            if (res && res.success && res.data) {
              // Limpiar estado residual de empresas de sesiones anteriores
              this.companyContextService.clear();

              const data = res.data;
              const extractedToken = typeof data === 'string' ? data : data.token;

              if (extractedToken) {
                this.setToken(extractedToken);
                const userFromToken = this.decodeUserFromToken(extractedToken);
                const resolvedUser = data.user || userFromToken;
                if (resolvedUser) {
                  this.setUser(resolvedUser);
                  if (resolvedUser.usr_uuid) {
                    this.companyContextService.loadUserCompanies(resolvedUser.usr_uuid).subscribe();
                  }
                }
              } else if (data.user) {
                this.setUser(data.user);
                if (data.user.usr_uuid) {
                  this.companyContextService.loadUserCompanies(data.user.usr_uuid).subscribe();
                }
              }
            }
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.error?.error ||
              err?.message ||
              'No se pudo conectar con el servicio de autenticación.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Realiza el autoregistro público de un nuevo usuario en la plataforma.
   *
   * @param payload Datos del nuevo usuario a registrar.
   * @returns Observable con la respuesta del registro.
   */
  register(payload: RegisterPayload): Observable<SingleResult<AuthUser>> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders().set('content-type', 'application/json');

    return this.http
      .post<SingleResult<AuthUser>>(`${environment.apiUrl}register`, payload, { headers })
      .pipe(
        tap({
          next: () => {
            this.isLoading.set(false);
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.error?.error ||
              err?.message ||
              'No se pudo completar el registro del usuario.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Confirma la cuenta de usuario mediante el token recibido por correo electrónico.
   *
   * @param token Token de confirmación de cuenta.
   * @returns Observable con el resultado de la confirmación.
   */
  confirmAccount(token: string): Observable<any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.post<any>(
      `${environment.apiUrl}confirm-account`,
      { token },
      { headers }
    );
  }

  /**
   * @description Solicita el restablecimiento de contraseña vía correo electrónico.
   *
   * @param payload Objeto con el email del usuario.
   * @returns Observable con el resultado del envío.
   */
  forgotPassword(payload: ForgotPasswordPayload): Observable<any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.post<any>(
      `${environment.apiUrl}forgot-password`,
      payload,
      { headers }
    );
  }

  /**
   * @description Restablece la contraseña de usuario con el token de recuperación.
   *
   * @param payload Objeto con el token y la nueva contraseña.
   * @returns Observable con el resultado del restablecimiento.
   */
  resetPassword(payload: ResetPasswordPayload): Observable<any> {
    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http.post<any>(
      `${environment.apiUrl}reset-password`,
      payload,
      { headers }
    );
  }

  /**
   * @description Verifica el token emitido por el Kernel Central SSO y establece la sesión local.
   *
   * @param ssoToken Token JWT emitido por Central.
   * @returns Observable con el resultado de la autenticación local.
   */
  verifySSO(ssoToken: string): Observable<AuthSingleResult> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders().set('content-type', 'application/json');
    return this.http
      .post<AuthSingleResult>(
        `${environment.apiUrl}auth/sso/verify`,
        { sso_token: ssoToken },
        { headers }
      )
      .pipe(
        tap({
          next: (res) => {
            this.isLoading.set(false);
            if (res && res.success && res.data) {
              this.companyContextService.clear();

              const data = res.data;
              const extractedToken = typeof data === 'string' ? data : data.token;
              if (extractedToken) {
                this.setToken(extractedToken);
                const userFromToken = this.decodeUserFromToken(extractedToken);
                const resolvedUser = data.user || userFromToken;
                if (resolvedUser) {
                  this.setUser(resolvedUser);
                  if (resolvedUser.usr_uuid) {
                    this.companyContextService.loadUserCompanies(resolvedUser.usr_uuid).subscribe();
                  }
                }
              } else if (data.user) {
                this.setUser(data.user);
                if (data.user.usr_uuid) {
                  this.companyContextService.loadUserCompanies(data.user.usr_uuid).subscribe();
                }
              }
            }
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.error?.error ||
              err?.message ||
              'No se pudo verificar la sesión con el Kernel Central SSO.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Cierra la sesión activa y elimina los datos almacenados localmente.
   */
  logout(): void {
    this._token.set(null);
    this._currentUser.set(null);
    this.errorMessage.set(null);
    this.companyContextService.clear();
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('ats_health_token');
      localStorage.removeItem('ats_health_user');
    }
  }

  /**
   * @description Actualiza el estado reactivo del usuario en memoria y en localStorage.
   */
  updateCurrentUserState(updatedUser: AuthUser): void {
    this.setUser(updatedUser);
  }

  private setToken(token: string): void {
    this._token.set(token);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ats_health_token', token);
    }
  }

  private setUser(user: AuthUser): void {
    this._currentUser.set(user);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ats_health_user', JSON.stringify(user));
    }
  }

  private getStoredToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem('ats_health_token');
  }

  private getStoredUser(): AuthUser | null {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem('ats_health_user');
    if (raw) {
      try {
        return JSON.parse(raw) as AuthUser;
      } catch {
        // Fallback a decodificar del token
      }
    }
    const token = this.getStoredToken();
    if (token) {
      return this.decodeUserFromToken(token);
    }
    return null;
  }

  /**
   * @description Decodifica de forma segura los datos del usuario a partir del JWT.
   */
  private decodeUserFromToken(token: string): AuthUser | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const decoded = JSON.parse(jsonPayload);
      if (!decoded || (!decoded.sub && !decoded.usr_uuid)) return null;

      return {
        usr_uuid: decoded.sub || decoded.usr_uuid,
        usr_name: decoded.usr_name || '',
        usr_surname: decoded.usr_surname || '',
        usr_email: decoded.usr_email || '',
        usr_nick: decoded.usr_nick || '',
        usr_image: decoded.usr_image || null,
      };
    } catch {
      return null;
    }
  }
}

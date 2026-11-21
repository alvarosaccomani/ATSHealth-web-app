import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { ToastService } from '@services/toast.service';

@Component({
  selector: 'app-sso-callback',
  standalone: true,
  imports: [],
  templateUrl: './sso-callback.component.html',
  styleUrl: './sso-callback.component.scss',
})
export class SsoCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly isVerifying = signal<boolean>(true);
  readonly isSuccess = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly userName = signal<string>('');

  ngOnInit(): void {
    this.processSSOCallback();
  }

  processSSOCallback(): void {
    const rawToken =
      this.route.snapshot.queryParamMap.get('sso_token') ||
      this.route.snapshot.queryParamMap.get('token');

    if (!rawToken || rawToken.trim() === '') {
      this.isVerifying.set(false);
      this.isSuccess.set(false);
      this.errorMessage.set(
        'No se recibió el token de inicio de sesión federado (sso_token) en los parámetros de la URL.'
      );
      return;
    }

    this.isVerifying.set(true);
    this.errorMessage.set(null);

    this.authService.verifySSO(rawToken.trim()).subscribe({
      next: (res) => {
        this.isVerifying.set(false);
        this.isSuccess.set(true);
        const name = this.authService.currentUser()?.usr_name || 'Colega';
        this.userName.set(name);
        this.toast.success(`¡Bienvenido, ${name}! Sesión SSO iniciada.`);

        // Redirección suave al panel administrativo
        setTimeout(() => {
          this.goToAdmin();
        }, 1200);
      },
      error: (err) => {
        this.isVerifying.set(false);
        this.isSuccess.set(false);
        const msg =
          err?.error?.message ||
          err?.error?.error ||
          err?.message ||
          'El token SSO provisto es inválido o ha caducado en el Kernel Central.';
        this.errorMessage.set(msg);
      },
    });
  }

  goToAdmin(): void {
    this.router.navigate(['/admin']);
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}

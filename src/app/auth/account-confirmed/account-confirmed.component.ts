import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { ToastService } from '@services/toast.service';

@Component({
  selector: 'app-account-confirmed',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './account-confirmed.component.html',
  styleUrl: './account-confirmed.component.scss',
})
export class AccountConfirmedComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly token = signal<string | null>(
    this.route.snapshot.paramMap.get('usr_ConfirmationToken')
  );

  readonly isVerifying = signal<boolean>(true);
  readonly isConfirmed = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.verifyToken();
  }

  verifyToken(): void {
    const rawToken = this.token();
    if (!rawToken || rawToken.trim() === '') {
      this.isVerifying.set(false);
      this.isConfirmed.set(false);
      this.errorMessage.set('No se proporcionó un enlace de confirmación válido en la URL.');
      return;
    }

    this.isVerifying.set(true);
    this.errorMessage.set(null);

    this.authService.confirmAccount(rawToken.trim()).subscribe({
      next: () => {
        this.isVerifying.set(false);
        this.isConfirmed.set(true);
        this.toast.success('¡Cuenta activada exitosamente!');
      },
      error: (err) => {
        this.isVerifying.set(false);
        this.isConfirmed.set(false);
        const msg =
          err?.error?.message ||
          err?.error?.error ||
          err?.message ||
          'El enlace de activación es inválido o ha expirado.';
        this.errorMessage.set(msg);
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}

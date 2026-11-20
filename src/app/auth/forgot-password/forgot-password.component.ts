import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { ToastService } from '@services/toast.service';
import { ForgotPasswordPayload } from '@interfaces/auth';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isSuccess = signal<boolean>(false);
  readonly sentEmail = signal<string>('');

  readonly forgotForm = this.fb.group({
    usr_email: ['', [Validators.required, Validators.email]],
  });

  submitForgot(): void {
    if (this.forgotForm.invalid) {
      this.forgotForm.markAllAsTouched();
      this.errorMessage.set('Por favor, ingresá un correo electrónico válido.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const email = this.forgotForm.value.usr_email!.trim().toLowerCase();
    const payload: ForgotPasswordPayload = { usr_email: email };

    this.authService.forgotPassword(payload).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.sentEmail.set(email);
        this.isSuccess.set(true);
        this.toast.success('¡Enlace de recuperación enviado!');
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg =
          err?.error?.message ||
          err?.error?.error ||
          err?.message ||
          'No se pudo procesar la solicitud de recuperación.';
        this.errorMessage.set(msg);
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}

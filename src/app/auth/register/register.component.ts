import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { ToastService } from '@services/toast.service';
import { RegisterPayload } from '@interfaces/auth';

/**
 * @description Validador personalizado para asegurar que las contraseñas coincidan.
 */
export const passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.get('usr_password');
  const confirmPassword = control.get('confirm_password');

  if (!password || !confirmPassword) return null;

  if (confirmPassword.errors && !confirmPassword.errors['passwordMismatch']) {
    return null;
  }

  if (password.value !== confirmPassword.value) {
    confirmPassword.setErrors({ passwordMismatch: true });
    return { passwordMismatch: true };
  } else {
    confirmPassword.setErrors(null);
    return null;
  }
};

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss',
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isSuccess = signal<boolean>(false);
  readonly showPassword = signal<boolean>(false);
  readonly showConfirmPassword = signal<boolean>(false);
  readonly showProfessionalFields = signal<boolean>(false);

  readonly registerForm = this.fb.group(
    {
      usr_name: ['', [Validators.required, Validators.minLength(2)]],
      usr_surname: ['', [Validators.required, Validators.minLength(2)]],
      usr_nick: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.pattern(/^[a-zA-Z0-9._-]+$/),
        ],
      ],
      usr_email: ['', [Validators.required, Validators.email]],
      usr_password: ['', [Validators.required, Validators.minLength(6)]],
      confirm_password: ['', [Validators.required]],
      usr_license_mn: [''],
      usr_license_mp: [''],
      usr_specialty: [''],
      usr_phone: [''],
    },
    { validators: passwordMatchValidator }
  );

  togglePasswordVisibility(): void {
    this.showPassword.update((val) => !val);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update((val) => !val);
  }

  toggleProfessionalFields(): void {
    this.showProfessionalFields.update((val) => !val);
  }

  submitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      this.errorMessage.set('Por favor, completá los campos obligatorios y verificá que las contraseñas coincidan.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const val = this.registerForm.value;
    const payload: RegisterPayload = {
      usr_name: val.usr_name!.trim(),
      usr_surname: val.usr_surname!.trim(),
      usr_nick: val.usr_nick!.trim().toLowerCase(),
      usr_email: val.usr_email!.trim().toLowerCase(),
      usr_password: val.usr_password!,
      usr_license_mn: val.usr_license_mn?.trim() || null,
      usr_license_mp: val.usr_license_mp?.trim() || null,
      usr_specialty: val.usr_specialty?.trim() || null,
      usr_phone: val.usr_phone?.trim() || null,
    };

    this.authService.register(payload).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.toast.success('¡Registro completado! Te enviamos un email de confirmación.');
        this.router.navigate(['/auth/account-created', payload.usr_email]);
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg =
          err?.error?.message ||
          err?.error?.error ||
          err?.message ||
          'No se pudo completar el registro. Verificá si el usuario o email ya existen.';
        this.errorMessage.set(msg);
        this.toast.error(msg);
      },
    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}

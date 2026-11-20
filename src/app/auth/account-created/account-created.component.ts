import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-account-created',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './account-created.component.html',
  styleUrl: './account-created.component.scss',
})
export class AccountCreatedComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly email = signal<string>(
    this.route.snapshot.paramMap.get('usr_email') || 'tu correo registrado'
  );

  readonly emailProvider = computed(() => {
    const raw = this.email().toLowerCase();
    if (raw.endsWith('@gmail.com')) {
      return { name: 'Gmail', url: 'https://mail.google.com' };
    }
    if (raw.endsWith('@outlook.com') || raw.endsWith('@hotmail.com') || raw.endsWith('@live.com')) {
      return { name: 'Outlook', url: 'https://outlook.live.com' };
    }
    if (raw.endsWith('@yahoo.com') || raw.endsWith('@yahoo.com.ar')) {
      return { name: 'Yahoo Mail', url: 'https://mail.yahoo.com' };
    }
    return null;
  });

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}

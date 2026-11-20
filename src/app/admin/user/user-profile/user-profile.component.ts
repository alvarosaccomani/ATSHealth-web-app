import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '@services/auth.service';
import { UsersService } from '@services/users.service';
import { UserMetadataService } from '@services/user-metadata.service';
import { CompanyContextService } from '@services/company-context.service';
import { ToastService } from '@services/toast.service';
import { AuthUser, UpdateUserProfilePayload } from '@interfaces/auth';

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './user-profile.component.html',
  styleUrl: './user-profile.component.scss',
})
export class UserProfileComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly userMetadataService = inject(UserMetadataService);
  readonly companyContext = inject(CompanyContextService);
  private readonly toast = inject(ToastService);

  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly user = signal<AuthUser | null>(null);

  profileForm: FormGroup = this.fb.group({
    usr_name: ['', [Validators.required, Validators.minLength(2)]],
    usr_surname: ['', [Validators.required, Validators.minLength(2)]],
    usr_nick: ['', [Validators.required, Validators.minLength(3)]],
    usr_email: [{ value: '', disabled: true }, [Validators.required, Validators.email]],
    usr_license_mn: [''],
    usr_license_mp: [''],
    usr_specialty: [''],
    usr_phone: [''],
    usr_bio: [''],
    usr_image: [''],
  });

  ngOnInit(): void {
    this.loadUserProfile();
  }

  loadUserProfile(): void {
    const current = this.authService.currentUser();
    if (!current?.usr_uuid) {
      this.toast.error('No se pudo identificar al usuario activo.');
      return;
    }

    this.user.set(current);
    this.populateForm(current);

    // Intentar refrescar desde la API para traer datos completos si el backend los expone
    this.isLoading.set(true);
    this.usersService.getUserById(current.usr_uuid).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const remoteUser = res?.data || current;
        this.user.set(remoteUser);
        this.populateForm(remoteUser);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });

    // Cargar metadatos desde la tabla usrmd_usermetadata
    this.userMetadataService.getUserMetadata(current.usr_uuid).subscribe({
      next: (meta) => {
        if (meta && Object.keys(meta).length > 0) {
          const mn = meta[UserMetadataService.KEY_LICENSE_MN];
          const mp = meta[UserMetadataService.KEY_LICENSE_MP];
          const spec = meta[UserMetadataService.KEY_SPECIALTY];
          const phone = meta[UserMetadataService.KEY_PHONE];

          this.profileForm.patchValue({
            usr_license_mn: mn ?? this.profileForm.get('usr_license_mn')?.value,
            usr_license_mp: mp ?? this.profileForm.get('usr_license_mp')?.value,
            usr_specialty: spec ?? this.profileForm.get('usr_specialty')?.value,
            usr_phone: phone ?? this.profileForm.get('usr_phone')?.value,
          });
        }
      },
    });
  }

  private populateForm(u: AuthUser): void {
    let mn = u.usr_license_mn || '';
    let mp = u.usr_license_mp || '';

    // Si aún no están desagregadas pero existe usr_license previa, parsear automáticamente
    if (!mn && !mp && u.usr_license) {
      const licenseStr = u.usr_license;
      const mnMatch = licenseStr.match(/MN[:\s]*([^\s|]+)/i);
      const mpMatch = licenseStr.match(/MP[:\s]*([^\s|]+)/i);
      if (mnMatch) mn = mnMatch[1];
      if (mpMatch) mp = mpMatch[1];

      if (!mnMatch && !mpMatch) {
        mn = licenseStr;
      }
    }

    this.profileForm.patchValue({
      usr_name: u.usr_name || '',
      usr_surname: u.usr_surname || '',
      usr_email: u.usr_email || '',
      usr_nick: u.usr_nick || '',
      usr_license_mn: mn,
      usr_license_mp: mp,
      usr_specialty: u.usr_specialty || '',
      usr_phone: u.usr_phone || '',
      usr_bio: u.usr_bio || '',
      usr_image: u.usr_image || '',
    });
  }

  getFormattedLicense(): string {
    const mn = this.profileForm.get('usr_license_mn')?.value?.trim();
    const mp = this.profileForm.get('usr_license_mp')?.value?.trim();
    if (mn && mp) return `MN ${mn} • MP ${mp}`;
    if (mn) return `MN ${mn}`;
    if (mp) return `MP ${mp}`;
    return 'Sin matrícula registrada';
  }

  onSubmit(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      this.toast.warning('Por favor, completá los campos obligatorios.');
      return;
    }

    const current = this.user();
    if (!current?.usr_uuid) return;

    this.isSaving.set(true);

    const formVal = this.profileForm.getRawValue();
    const nick = (formVal.usr_nick || current.usr_nick || current.usr_email?.split('@')[0] || formVal.usr_name).trim();
    const email = (formVal.usr_email || current.usr_email || '').trim();
    const mn = formVal.usr_license_mn?.trim() || null;
    const mp = formVal.usr_license_mp?.trim() || null;

    // Componer usr_license consolidado para máxima compatibilidad con informes legales
    let consolidatedLicense: string | null = null;
    if (mn && mp) {
      consolidatedLicense = `MN ${mn} | MP ${mp}`;
    } else if (mn) {
      consolidatedLicense = `MN ${mn}`;
    } else if (mp) {
      consolidatedLicense = `MP ${mp}`;
    }

    const payload: UpdateUserProfilePayload = {
      usr_name: formVal.usr_name.trim(),
      usr_surname: formVal.usr_surname.trim(),
      usr_nick: nick,
      usr_email: email,
      usr_license: consolidatedLicense,
      usr_license_mn: mn,
      usr_license_mp: mp,
      usr_specialty: formVal.usr_specialty?.trim() || null,
      usr_phone: formVal.usr_phone?.trim() || null,
      usr_bio: formVal.usr_bio?.trim() || null,
      usr_image: formVal.usr_image?.trim() || null,
    };

    // 1. Guardar metadatos modulares en usrmd_usermetadata
    const metadataToSave: Record<string, string | null> = {
      [UserMetadataService.KEY_LICENSE_MN]: mn,
      [UserMetadataService.KEY_LICENSE_MP]: mp,
      [UserMetadataService.KEY_SPECIALTY]: formVal.usr_specialty?.trim() || null,
      [UserMetadataService.KEY_PHONE]: formVal.usr_phone?.trim() || null,
    };
    this.userMetadataService.saveUserMetadata(current.usr_uuid, metadataToSave).subscribe({
      error: () => {
        // En caso de que el backend de metadatos aún no esté deployado, no bloquea el guardado del usuario base
      },
    });

    // 2. Guardar datos principales en usr_users
    this.usersService.updateUser(current.usr_uuid, payload).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        const updated: AuthUser = res?.data
          ? { ...current, ...res.data }
          : { ...current, ...payload };

        this.user.set(updated);
        this.authService.updateCurrentUserState(updated);
        this.toast.success('¡Perfil profesional actualizado con éxito!');
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.error || err?.error?.message || err?.message || 'No se pudo actualizar el usuario.';
        this.toast.error(msg);
      },
    });
  }
}

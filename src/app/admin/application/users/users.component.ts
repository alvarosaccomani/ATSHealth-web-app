import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { UsersService } from '@services/users.service';
import { UserMetadataService } from '@services/user-metadata.service';
import { UserRolesCompanyService } from '@services/user-roles-company.service';
import { CompanyService } from '@services/company.service';
import { RolesService } from '@services/roles.service';
import { ToastService } from '@services/toast.service';
import { AuthUser, CreateUserPayload, UpdateUserProfilePayload } from '@interfaces/auth';
import { UserRolCompanyInterface } from '@interfaces/user-rol-company';
import { CompanyEntity } from '@interfaces/company';
import { RolEntity } from '@interfaces/rol';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly usersService = inject(UsersService);
  private readonly userMetadataService = inject(UserMetadataService);
  private readonly userRolesCompanyService = inject(UserRolesCompanyService);
  private readonly companyService = inject(CompanyService);
  private readonly rolesService = inject(RolesService);
  private readonly toast = inject(ToastService);

  // Estados reactivos principales
  readonly users = signal<AuthUser[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly filterQuery = signal<string>('');

  // Modales
  readonly isAddModalOpen = signal<boolean>(false);
  readonly isEditModalOpen = signal<boolean>(false);
  readonly isDetailModalOpen = signal<boolean>(false);
  readonly isDeleteModalOpen = signal<boolean>(false);

  // Selecciones activas
  readonly selectedUser = signal<AuthUser | null>(null);
  readonly selectedUserMetadata = signal<Record<string, string | null>>({});
  readonly selectedUserCompanies = signal<UserRolCompanyInterface[]>([]);
  readonly isLoadingDetails = signal<boolean>(false);
  readonly userToDelete = signal<AuthUser | null>(null);

  // Catálogos para membresía en modal de detalle
  readonly availableCompanies = signal<CompanyEntity[]>([]);
  readonly availableRoles = signal<RolEntity[]>([]);
  readonly isAddingMembership = signal<boolean>(false);

  // Formularios reactivos
  addUserForm: FormGroup = this.fb.group({
    usr_name: ['', [Validators.required, Validators.minLength(2)]],
    usr_surname: ['', [Validators.required, Validators.minLength(2)]],
    usr_nick: ['', [Validators.required, Validators.minLength(3)]],
    usr_email: ['', [Validators.required, Validators.email]],
    usr_password: ['', [Validators.required, Validators.minLength(6)]],
    usr_license_mn: [''],
    usr_license_mp: [''],
    usr_specialty: [''],
    usr_phone: [''],
  });

  editUserForm: FormGroup = this.fb.group({
    usr_name: ['', [Validators.required, Validators.minLength(2)]],
    usr_surname: ['', [Validators.required, Validators.minLength(2)]],
    usr_nick: ['', [Validators.required, Validators.minLength(3)]],
    usr_email: ['', [Validators.required, Validators.email]],
    usr_password: ['', [Validators.minLength(6)]],
    usr_license_mn: [''],
    usr_license_mp: [''],
    usr_specialty: [''],
    usr_phone: [''],
    usr_bio: [''],
  });

  addMembershipForm: FormGroup = this.fb.group({
    cmp_uuid: ['', [Validators.required]],
    rol_uuid: ['', [Validators.required]],
  });

  // Lista computada filtrada
  readonly filteredUsers = computed(() => {
    const q = this.filterQuery().trim().toLowerCase();
    const list = this.users();
    if (!q) return list;

    return list.filter((u) => {
      const full = `${u.usr_name || ''} ${u.usr_surname || ''}`.toLowerCase();
      const nick = (u.usr_nick || '').toLowerCase();
      const email = (u.usr_email || '').toLowerCase();
      const lic = (u.usr_license || '').toLowerCase();
      const spec = (u.usr_specialty || '').toLowerCase();
      return (
        full.includes(q) ||
        nick.includes(q) ||
        email.includes(q) ||
        lic.includes(q) ||
        spec.includes(q)
      );
    });
  });

  // Computado de empresas aún no asignadas al usuario seleccionado
  readonly unassignedCompanies = computed(() => {
    const assigned = new Set(this.selectedUserCompanies().map((c) => c.cmp_uuid));
    return this.availableCompanies().filter((cmp) => !assigned.has(cmp.cmp_uuid));
  });

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.isLoading.set(true);
    this.usersService.getUsers('', 1, 300).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const list: AuthUser[] = res?.data || (Array.isArray(res) ? res : []);
        this.users.set(list);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('No se pudo cargar la lista de usuarios globales.');
      },
    });
  }

  // --- ALTA DE USUARIO ---
  openAddModal(): void {
    this.addUserForm.reset();
    this.isAddModalOpen.set(true);
  }

  closeAddModal(): void {
    this.isAddModalOpen.set(false);
    this.addUserForm.reset();
  }

  submitAddUser(): void {
    if (this.addUserForm.invalid) {
      this.addUserForm.markAllAsTouched();
      this.toast.warning('Completá los campos obligatorios del usuario.');
      return;
    }

    this.isSaving.set(true);
    const formVal = this.addUserForm.getRawValue();

    const mn = formVal.usr_license_mn?.trim() || null;
    const mp = formVal.usr_license_mp?.trim() || null;
    let license: string | null = null;
    if (mn && mp) license = `MN ${mn} | MP ${mp}`;
    else if (mn) license = `MN ${mn}`;
    else if (mp) license = `MP ${mp}`;

    const payload: CreateUserPayload = {
      usr_name: formVal.usr_name.trim(),
      usr_surname: formVal.usr_surname.trim(),
      usr_nick: formVal.usr_nick.trim(),
      usr_email: formVal.usr_email.trim(),
      usr_password: formVal.usr_password,
      usr_license: license,
      usr_license_mn: mn,
      usr_license_mp: mp,
      usr_specialty: formVal.usr_specialty?.trim() || null,
      usr_phone: formVal.usr_phone?.trim() || null,
    };

    this.usersService.createUser(payload).subscribe({
      next: (res) => {
        const created = res?.data;
        const newUuid = created?.usr_uuid;

        if (newUuid && (mn || mp || payload.usr_specialty || payload.usr_phone)) {
          const metaMap: Record<string, string | null> = {
            [UserMetadataService.KEY_LICENSE_MN]: mn,
            [UserMetadataService.KEY_LICENSE_MP]: mp,
            [UserMetadataService.KEY_SPECIALTY]: payload.usr_specialty || null,
            [UserMetadataService.KEY_PHONE]: payload.usr_phone || null,
          };
          this.userMetadataService.saveUserMetadata(newUuid, metaMap).subscribe();
        }

        this.isSaving.set(false);
        this.closeAddModal();
        this.toast.success(`Usuario @${payload.usr_nick} creado exitosamente.`);
        this.loadUsers();
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.error || err?.error?.message || 'No se pudo crear el usuario.';
        this.toast.error(msg);
      },
    });
  }

  // --- EDICIÓN DE USUARIO ---
  openEditModal(user: AuthUser): void {
    this.selectedUser.set(user);
    this.editUserForm.reset({
      usr_name: user.usr_name || '',
      usr_surname: user.usr_surname || '',
      usr_nick: user.usr_nick || '',
      usr_email: user.usr_email || '',
      usr_password: '',
      usr_license_mn: user.usr_license_mn || '',
      usr_license_mp: user.usr_license_mp || '',
      usr_specialty: user.usr_specialty || '',
      usr_phone: user.usr_phone || '',
      usr_bio: user.usr_bio || '',
    });

    this.userMetadataService.getUserMetadata(user.usr_uuid).subscribe({
      next: (meta) => {
        if (meta && Object.keys(meta).length > 0) {
          const mn = meta[UserMetadataService.KEY_LICENSE_MN];
          const mp = meta[UserMetadataService.KEY_LICENSE_MP];
          const spec = meta[UserMetadataService.KEY_SPECIALTY];
          const phone = meta[UserMetadataService.KEY_PHONE];

          this.editUserForm.patchValue({
            usr_license_mn: mn ?? this.editUserForm.get('usr_license_mn')?.value,
            usr_license_mp: mp ?? this.editUserForm.get('usr_license_mp')?.value,
            usr_specialty: spec ?? this.editUserForm.get('usr_specialty')?.value,
            usr_phone: phone ?? this.editUserForm.get('usr_phone')?.value,
          });
        }
      },
    });

    this.isEditModalOpen.set(true);
  }

  closeEditModal(): void {
    this.isEditModalOpen.set(false);
    this.selectedUser.set(null);
    this.editUserForm.reset();
  }

  submitEditUser(): void {
    if (this.editUserForm.invalid) {
      this.editUserForm.markAllAsTouched();
      this.toast.warning('Completá los campos obligatorios del usuario.');
      return;
    }

    const current = this.selectedUser();
    if (!current?.usr_uuid) return;

    this.isSaving.set(true);
    const formVal = this.editUserForm.getRawValue();

    const mn = formVal.usr_license_mn?.trim() || null;
    const mp = formVal.usr_license_mp?.trim() || null;
    let license: string | null = null;
    if (mn && mp) license = `MN ${mn} | MP ${mp}`;
    else if (mn) license = `MN ${mn}`;
    else if (mp) license = `MP ${mp}`;

    const payload: UpdateUserProfilePayload = {
      usr_name: formVal.usr_name.trim(),
      usr_surname: formVal.usr_surname.trim(),
      usr_nick: formVal.usr_nick.trim(),
      usr_email: formVal.usr_email.trim(),
      usr_license: license,
      usr_license_mn: mn,
      usr_license_mp: mp,
      usr_specialty: formVal.usr_specialty?.trim() || null,
      usr_phone: formVal.usr_phone?.trim() || null,
      usr_bio: formVal.usr_bio?.trim() || null,
    };

    if (formVal.usr_password?.trim()) {
      payload.usr_password = formVal.usr_password.trim();
    }

    const metaMap: Record<string, string | null> = {
      [UserMetadataService.KEY_LICENSE_MN]: mn,
      [UserMetadataService.KEY_LICENSE_MP]: mp,
      [UserMetadataService.KEY_SPECIALTY]: payload.usr_specialty || null,
      [UserMetadataService.KEY_PHONE]: payload.usr_phone || null,
    };
    this.userMetadataService.saveUserMetadata(current.usr_uuid, metaMap).subscribe();

    this.usersService.updateUser(current.usr_uuid, payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeEditModal();
        this.toast.success(`Usuario @${payload.usr_nick} actualizado con éxito.`);
        this.loadUsers();
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.error || err?.error?.message || 'No se pudo actualizar el usuario.';
        this.toast.error(msg);
      },
    });
  }

  // --- DETALLES Y MEMBRESÍAS ---
  openDetailModal(user: AuthUser): void {
    this.selectedUser.set(user);
    this.isLoadingDetails.set(true);
    this.isDetailModalOpen.set(true);
    this.selectedUserMetadata.set({});
    this.selectedUserCompanies.set([]);
    this.isAddingMembership.set(false);

    // Cargar metadatos
    this.userMetadataService.getUserMetadata(user.usr_uuid).subscribe({
      next: (meta) => {
        this.selectedUserMetadata.set(meta || {});
      },
    });

    // Cargar clínicas asignadas
    this.loadUserCompanies(user.usr_uuid);

    // Cargar catálogo de clínicas para selector
    this.companyService.getCompanies().subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.availableCompanies.set(list);
        if (list.length > 0) {
          this.addMembershipForm.get('cmp_uuid')?.setValue(list[0].cmp_uuid);
        }
      },
    });

    // Cargar catálogo de roles
    this.rolesService.getRoles().subscribe({
      next: (res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        this.availableRoles.set(list);
        if (list.length > 0) {
          this.addMembershipForm.get('rol_uuid')?.setValue(list[0].rol_uuid);
        }
      },
    });
  }

  loadUserCompanies(usr_uuid: string): void {
    this.isLoadingDetails.set(true);
    this.userRolesCompanyService.getUserRolesCompanyByUser(usr_uuid).subscribe({
      next: (res) => {
        this.isLoadingDetails.set(false);
        const list: UserRolCompanyInterface[] = res?.data || (Array.isArray(res) ? res : []);
        this.selectedUserCompanies.set(list);
      },
      error: () => {
        this.isLoadingDetails.set(false);
      },
    });
  }

  closeDetailModal(): void {
    this.isDetailModalOpen.set(false);
    this.selectedUser.set(null);
    this.selectedUserMetadata.set({});
    this.selectedUserCompanies.set([]);
    this.isAddingMembership.set(false);
  }

  toggleAddMembership(): void {
    const nextState = !this.isAddingMembership();
    this.isAddingMembership.set(nextState);
    if (nextState) {
      const unassigned = this.unassignedCompanies();
      const firstCmpUuid = unassigned.length > 0 ? unassigned[0].cmp_uuid : '';
      const roles = this.availableRoles();
      const firstRolUuid = roles.length > 0 ? roles[0].rol_uuid : '';

      this.addMembershipForm.reset({
        cmp_uuid: firstCmpUuid,
        rol_uuid: firstRolUuid,
      });
    }
  }

  // --- OPERACIONES DE MEMBRESÍA EN FICHA DEL USUARIO ---
  submitAddMembership(): void {
    const user = this.selectedUser();
    if (!user?.usr_uuid) return;

    if (this.addMembershipForm.invalid) {
      this.addMembershipForm.markAllAsTouched();
      return;
    }

    const { cmp_uuid, rol_uuid } = this.addMembershipForm.value;

    this.userRolesCompanyService.saveUserRolCompany({
      cmp_uuid,
      usr_uuid: user.usr_uuid,
      rol_uuid,
    }).subscribe({
      next: () => {
        this.toast.success('Usuario vinculado a la clínica con éxito.');
        this.isAddingMembership.set(false);
        this.loadUserCompanies(user.usr_uuid);
      },
      error: (err) => {
        const msg = err?.error?.message || err?.error?.error || 'No se pudo vincular a la clínica.';
        this.toast.error(msg);
      },
    });
  }

  updateMembershipRole(membership: UserRolCompanyInterface, new_rol_uuid: string): void {
    if (!new_rol_uuid || new_rol_uuid === membership.rol_uuid) return;

    this.userRolesCompanyService.changeMemberRole(
      membership.cmp_uuid,
      membership.usr_uuid,
      membership.rol_uuid,
      new_rol_uuid
    ).subscribe({
      next: () => {
        this.toast.success('Rol en la clínica actualizado con éxito.');
        if (this.selectedUser()) {
          this.loadUserCompanies(this.selectedUser()!.usr_uuid);
        }
      },
      error: (err) => {
        const msg = err?.error?.message || 'Error al actualizar el rol en la clínica.';
        this.toast.error(msg);
      },
    });
  }

  removeMembership(membership: UserRolCompanyInterface): void {
    const cmpName = membership.cmp?.cmp_name || 'esta clínica';
    const confirmDelete = confirm(`¿Desvincular al usuario de "${cmpName}"?`);
    if (!confirmDelete) return;

    this.userRolesCompanyService.deleteUserRolCompany(
      membership.cmp_uuid,
      membership.usr_uuid,
      membership.rol_uuid
    ).subscribe({
      next: () => {
        this.toast.success(`Membresía en "${cmpName}" revocada con éxito.`);
        if (this.selectedUser()) {
          this.loadUserCompanies(this.selectedUser()!.usr_uuid);
        }
      },
      error: (err) => {
        const msg = err?.error?.message || 'Error al desvincular de la clínica.';
        this.toast.error(msg);
      },
    });
  }

  // --- BAJA DE USUARIO ---
  confirmDelete(user: AuthUser): void {
    this.userToDelete.set(user);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.isDeleteModalOpen.set(false);
    this.userToDelete.set(null);
  }

  executeDelete(): void {
    const u = this.userToDelete();
    if (!u?.usr_uuid) return;

    this.isSaving.set(true);
    this.usersService.deleteUser(u.usr_uuid).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeDeleteModal();
        this.toast.success(`Usuario @${u.usr_nick} eliminado del sistema.`);
        this.loadUsers();
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.error || err?.error?.message || 'No se pudo eliminar el usuario.';
        this.toast.error(msg);
      },
    });
  }

  getUserInitials(u: AuthUser): string {
    const n = (u.usr_name || '').charAt(0);
    const s = (u.usr_surname || '').charAt(0);
    return (n + s).toUpperCase() || (u.usr_nick || 'U').charAt(0).toUpperCase();
  }
}

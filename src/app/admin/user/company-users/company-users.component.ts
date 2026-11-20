import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { CompanyContextService } from '@services/company-context.service';
import { UserRolesCompanyService } from '@services/user-roles-company.service';
import { UsersService } from '@services/users.service';
import { RolesService } from '@services/roles.service';
import { ToastService } from '@services/toast.service';
import { UserRolCompanyInterface, UserSummaryEntity, RolEntity } from '@interfaces/user-rol-company';
import { CreateUserPayload } from '@interfaces/auth';

@Component({
  selector: 'app-company-users',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './company-users.component.html',
  styleUrl: './company-users.component.scss',
})
export class CompanyUsersComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly companyContext = inject(CompanyContextService);
  private readonly userRolesCompanyService = inject(UserRolesCompanyService);
  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly toast = inject(ToastService);

  readonly members = signal<UserRolCompanyInterface[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);

  // Modales
  readonly isAddModalOpen = signal<boolean>(false);
  readonly isEditRoleModalOpen = signal<boolean>(false);
  readonly isDeleteModalOpen = signal<boolean>(false);

  // Modo en modal de alta: 'search' para vincular existente, 'create' para alta directa
  readonly addMode = signal<'search' | 'create'>('search');

  // Elementos activos para modales
  readonly memberToEditRole = signal<UserRolCompanyInterface | null>(null);
  readonly memberToDelete = signal<UserRolCompanyInterface | null>(null);

  // Lista dinámica de roles cargados desde la base de datos
  readonly availableRoles = signal<RolEntity[]>([]);
  readonly isLoadingRoles = signal<boolean>(false);

  // Estados reactivos para la búsqueda predictiva de usuarios
  readonly searchResults = signal<UserSummaryEntity[]>([]);
  readonly selectedUser = signal<UserSummaryEntity | null>(null);
  readonly isSearching = signal<boolean>(false);
  readonly hasSearched = signal<boolean>(false);

  // Formularios reactivos
  addMemberForm: FormGroup = this.fb.group({
    search_query: [''],
    rol_uuid: ['', [Validators.required]],
    // Campos para creación rápida si addMode === 'create'
    usr_name: [''],
    usr_surname: [''],
    usr_nick: [''],
    usr_email: [''],
    usr_password: [''],
    usr_specialty: [''],
  });

  editRoleForm: FormGroup = this.fb.group({
    new_rol_uuid: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadMembers();
    this.loadRoles();
    this.setupSearchWatcher();
  }

  loadRoles(): void {
    this.isLoadingRoles.set(true);
    this.rolesService.getRoles().subscribe({
      next: (res) => {
        this.isLoadingRoles.set(false);
        const roles: RolEntity[] = res?.data || [];
        this.availableRoles.set(roles);

        if (roles.length > 0) {
          const adminRole = roles.find((r) => r.rol_name.toLowerCase() === 'admin');
          const defaultUuid = adminRole ? adminRole.rol_uuid : roles[0].rol_uuid;
          this.addMemberForm.get('rol_uuid')?.setValue(defaultUuid);
        }
      },
      error: () => {
        this.isLoadingRoles.set(false);
        const fallback = [
          { rol_uuid: '1e1eda23-9c30-4bca-8785-d802ad96c1c3', rol_name: 'admin' },
          { rol_uuid: 'a4f57dd9-4461-42ba-bbe3-7870f383b9ed', rol_name: 'sysadmin' },
        ];
        this.availableRoles.set(fallback);
        this.addMemberForm.get('rol_uuid')?.setValue(fallback[0].rol_uuid);
      },
    });
  }

  loadMembers(): void {
    const activeCmp = this.companyContext.activeCompany();
    if (!activeCmp?.cmp_uuid) return;

    this.isLoading.set(true);
    this.userRolesCompanyService.getUserRolesCompany(activeCmp.cmp_uuid).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.members.set(res.data || []);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('No se pudieron recuperar los miembros de la clínica.');
      },
    });
  }

  private setupSearchWatcher(): void {
    this.addMemberForm.get('search_query')?.valueChanges
      .pipe(
        debounceTime(350),
        distinctUntilChanged()
      )
      .subscribe((query: string) => {
        const term = query?.trim();
        if (!term || term.length < 2) {
          this.searchResults.set([]);
          this.hasSearched.set(false);
          this.isSearching.set(false);
          return;
        }

        if (this.selectedUser()) {
          return;
        }

        this.isSearching.set(true);
        this.usersService.getUsers(term, 1, 10).subscribe({
          next: (res) => {
            this.isSearching.set(false);
            this.hasSearched.set(true);
            const list: UserSummaryEntity[] = res?.data || [];
            
            const currentMemberUuids = new Set(this.members().map((m) => m.usr_uuid));
            const filtered = list.filter((u) => !currentMemberUuids.has(u.usr_uuid));
            this.searchResults.set(filtered);
          },
          error: () => {
            this.isSearching.set(false);
            this.hasSearched.set(true);
            this.searchResults.set([]);
          },
        });
      });
  }

  selectUser(user: UserSummaryEntity): void {
    this.selectedUser.set(user);
    this.searchResults.set([]);
    this.addMemberForm.get('search_query')?.setValue(`${user.usr_name} ${user.usr_surname || ''} (${user.usr_email})`, { emitEvent: false });
  }

  clearSelectedUser(): void {
    this.selectedUser.set(null);
    this.searchResults.set([]);
    this.hasSearched.set(false);
    this.addMemberForm.get('search_query')?.setValue('');
  }

  openAddModal(): void {
    this.clearSelectedUser();
    this.addMode.set('search');
    const defaultRolUuid = this.availableRoles().length > 0 ? this.availableRoles()[0].rol_uuid : '';
    this.addMemberForm.reset({
      search_query: '',
      rol_uuid: defaultRolUuid,
      usr_name: '',
      usr_surname: '',
      usr_nick: '',
      usr_email: '',
      usr_password: '',
      usr_specialty: '',
    });
    this.isAddModalOpen.set(true);
  }

  closeAddModal(): void {
    this.isAddModalOpen.set(false);
    this.clearSelectedUser();
  }

  submitAddMember(): void {
    const activeCmp = this.companyContext.activeCompany();
    if (!activeCmp?.cmp_uuid) {
      this.toast.error('No hay una clínica activa seleccionada.');
      return;
    }

    const formVal = this.addMemberForm.value;

    if (this.addMode() === 'search') {
      const user = this.selectedUser();
      if (!user) {
        this.toast.warning('Buscá y seleccioná un profesional registrado para vincularlo.');
        return;
      }

      this.isSubmitting.set(true);
      const payload = {
        cmp_uuid: activeCmp.cmp_uuid,
        usr_uuid: user.usr_uuid,
        rol_uuid: formVal.rol_uuid,
      };

      this.userRolesCompanyService.saveUserRolCompany(payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.success(`¡${user.usr_name} ${user.usr_surname || ''} incorporado al equipo con éxito!`);
          this.closeAddModal();
          this.loadMembers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err?.error?.message || err?.error?.error || 'No se pudo vincular al usuario a la clínica.';
          this.toast.error(msg);
        },
      });
    } else {
      // Modo alta directa
      if (!formVal.usr_name || !formVal.usr_surname || !formVal.usr_nick || !formVal.usr_email || !formVal.usr_password) {
        this.toast.warning('Completá los campos obligatorios del nuevo profesional.');
        return;
      }

      this.isSubmitting.set(true);
      const newPayload: CreateUserPayload = {
        usr_name: formVal.usr_name.trim(),
        usr_surname: formVal.usr_surname.trim(),
        usr_nick: formVal.usr_nick.trim(),
        usr_email: formVal.usr_email.trim(),
        usr_password: formVal.usr_password,
        usr_specialty: formVal.usr_specialty?.trim() || null,
      };

      this.usersService.createUser(newPayload).subscribe({
        next: (userRes) => {
          const createdUser = userRes?.data;
          if (!createdUser?.usr_uuid) {
            this.isSubmitting.set(false);
            this.toast.error('No se pudo obtener el identificador del nuevo usuario.');
            return;
          }

          // Vincular inmediatamente a la clínica activa
          this.userRolesCompanyService.saveUserRolCompany({
            cmp_uuid: activeCmp.cmp_uuid,
            usr_uuid: createdUser.usr_uuid,
            rol_uuid: formVal.rol_uuid,
          }).subscribe({
            next: () => {
              this.isSubmitting.set(false);
              this.toast.success(`¡Profesional @${createdUser.usr_nick} creado y vinculado a la clínica!`);
              this.closeAddModal();
              this.loadMembers();
            },
            error: (err) => {
              this.isSubmitting.set(false);
              this.toast.error('Usuario creado pero hubo un error al vincularlo a la clínica.');
              this.loadMembers();
            },
          });
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err?.error?.error || err?.error?.message || 'Error al crear el profesional.';
          this.toast.error(msg);
        },
      });
    }
  }

  // --- CAMBIO DE ROL ---
  openEditRoleModal(member: UserRolCompanyInterface): void {
    this.memberToEditRole.set(member);
    this.editRoleForm.reset({
      new_rol_uuid: member.rol_uuid,
    });
    this.isEditRoleModalOpen.set(true);
  }

  closeEditRoleModal(): void {
    this.isEditRoleModalOpen.set(false);
    this.memberToEditRole.set(null);
    this.editRoleForm.reset();
  }

  submitChangeRole(): void {
    const member = this.memberToEditRole();
    if (!member) return;

    const newRolUuid = this.editRoleForm.get('new_rol_uuid')?.value;
    if (!newRolUuid) return;

    if (newRolUuid === member.rol_uuid) {
      this.closeEditRoleModal();
      return;
    }

    this.isSubmitting.set(true);
    this.userRolesCompanyService
      .changeMemberRole(member.cmp_uuid, member.usr_uuid, member.rol_uuid, newRolUuid)
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.closeEditRoleModal();
          this.toast.success('Rol del miembro actualizado con éxito.');
          this.loadMembers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err?.error?.message || 'No se pudo actualizar el rol.';
          this.toast.error(msg);
        },
      });
  }

  // --- DESVINCULACIÓN DE MIEMBRO ---
  confirmRemoveMember(member: UserRolCompanyInterface): void {
    this.memberToDelete.set(member);
    this.isDeleteModalOpen.set(true);
  }

  closeDeleteModal(): void {
    this.isDeleteModalOpen.set(false);
    this.memberToDelete.set(null);
  }

  executeRemoveMember(): void {
    const member = this.memberToDelete();
    if (!member) return;

    this.isSubmitting.set(true);
    this.userRolesCompanyService
      .deleteUserRolCompany(member.cmp_uuid, member.usr_uuid, member.rol_uuid)
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.closeDeleteModal();
          this.toast.success('Miembro desvinculado de la clínica.');
          this.loadMembers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const msg = err?.error?.message || err?.error?.error || 'Error al desvincular al miembro.';
          this.toast.error(msg);
        },
      });
  }
}

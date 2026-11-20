import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RolesService } from '@services/roles.service';
import { RolesPermissionsService } from '@services/roles-permissions.service';
import { ToastService } from '@services/toast.service';
import { RolEntity } from '@interfaces/rol';
import { PermissionEntity } from '@interfaces/permission';

interface ModuleGroup {
  id: string;
  name: string;
  description: string;
  permissions: PermissionEntity[];
}

@Component({
  selector: 'app-roles-matrix',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './roles-matrix.component.html',
  styleUrl: './roles-matrix.component.scss',
})
export class RolesMatrixComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly rolesService = inject(RolesService);
  private readonly rolesPermissionsService = inject(RolesPermissionsService);
  private readonly toast = inject(ToastService);

  // Estados principales
  readonly roles = signal<RolEntity[]>([]);
  readonly permissions = signal<PermissionEntity[]>([]);
  readonly selectedRol = signal<RolEntity | null>(null);

  // Permisos activos para el rol seleccionado (IDs de per_uuid)
  readonly activePermissionIds = signal<Set<string>>(new Set());
  readonly initialPermissionIds = signal<Set<string>>(new Set());

  // Estados de carga
  readonly isLoading = signal<boolean>(false);
  readonly isLoadingAssignments = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);

  // Búsqueda y filtrado
  readonly searchQuery = signal<string>('');

  // Modales de administración de rol
  readonly isRoleModalOpen = signal<boolean>(false);
  readonly isDeleteRoleModalOpen = signal<boolean>(false);
  readonly editingRol = signal<RolEntity | null>(null);
  readonly roleToDelete = signal<RolEntity | null>(null);

  roleForm: FormGroup = this.fb.group({
    rol_name: ['', [Validators.required, Validators.minLength(3)]],
  });

  // Computado: Detectar cambios sin guardar
  readonly hasUnsavedChanges = computed(() => {
    const current = this.activePermissionIds();
    const initial = this.initialPermissionIds();
    if (current.size !== initial.size) return true;
    for (const id of current) {
      if (!initial.has(id)) return true;
    }
    return false;
  });

  // Computado: Permisos agrupados por módulo y filtrados
  readonly groupedModules = computed<ModuleGroup[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const all = this.permissions();

    const filtered = query
      ? all.filter((p) => {
          const slug = (p.per_slug || '').toLowerCase();
          const desc = (p.per_description || '').toLowerCase();
          const mod = (p.remo?.remo_name || '').toLowerCase();
          return slug.includes(query) || desc.includes(query) || mod.includes(query);
        })
      : all;

    const map = new Map<string, ModuleGroup>();

    for (const p of filtered) {
      const modId = p.remo_uuid || p.remo?.remo_uuid || 'general';
      const modName = p.remo?.remo_name || 'General / Transversal';
      const modDesc = p.remo?.remo_description || 'Permisos base del sistema y navegación general.';

      if (!map.has(modId)) {
        map.set(modId, {
          id: modId,
          name: modName,
          description: modDesc,
          permissions: [],
        });
      }
      map.get(modId)!.permissions.push(p);
    }

    // Ordenar módulos alfabéticamente
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  });

  // Total de permisos activos computado
  readonly totalActiveCount = computed(() => this.activePermissionIds().size);

  ngOnInit(): void {
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.isLoading.set(true);
    this.rolesService.getRoles('', 1, 100).subscribe({
      next: (rolesRes) => {
        const rolesList: RolEntity[] = rolesRes?.data || (Array.isArray(rolesRes) ? rolesRes : []);
        this.roles.set(rolesList);

        // Cargar el catálogo completo de permisos
        this.rolesPermissionsService.getPermissions('', 1, 500).subscribe({
          next: (permRes) => {
            this.isLoading.set(false);
            const permList: PermissionEntity[] = permRes?.data || (Array.isArray(permRes) ? permRes : []);
            this.permissions.set(permList);

            // Seleccionar por defecto el primer rol si existe
            if (rolesList.length > 0) {
              this.selectRol(rolesList[0]);
            }
          },
          error: () => {
            this.isLoading.set(false);
            this.toast.error('No se pudo cargar el catálogo de permisos.');
          },
        });
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('No se pudo cargar la lista de roles.');
      },
    });
  }

  selectRol(rol: RolEntity): void {
    if (this.hasUnsavedChanges()) {
      const confirmLeave = confirm(
        `Tenés cambios sin guardar en el rol "${this.selectedRol()?.rol_name}". ¿Deseás descartarlos y cambiar de rol?`
      );
      if (!confirmLeave) return;
    }

    this.selectedRol.set(rol);
    this.isLoadingAssignments.set(true);

    this.rolesPermissionsService.getPermissionsByRol(rol.rol_uuid).subscribe({
      next: (res) => {
        this.isLoadingAssignments.set(false);
        const assigned = res?.data || [];
        const ids = new Set<string>();
        for (const item of assigned) {
          if (item.per_uuid) ids.add(item.per_uuid);
        }
        this.activePermissionIds.set(new Set(ids));
        this.initialPermissionIds.set(new Set(ids));
      },
      error: () => {
        this.isLoadingAssignments.set(false);
        this.activePermissionIds.set(new Set());
        this.initialPermissionIds.set(new Set());
      },
    });
  }

  // --- TOGGLES DE PERMISOS ---
  isPermissionActive(per_uuid: string): boolean {
    return this.activePermissionIds().has(per_uuid);
  }

  togglePermission(per_uuid: string): void {
    const next = new Set(this.activePermissionIds());
    if (next.has(per_uuid)) {
      next.delete(per_uuid);
    } else {
      next.add(per_uuid);
    }
    this.activePermissionIds.set(next);
  }

  isModuleFullySelected(mod: ModuleGroup): boolean {
    if (mod.permissions.length === 0) return false;
    const current = this.activePermissionIds();
    return mod.permissions.every((p) => current.has(p.per_uuid));
  }

  isModulePartiallySelected(mod: ModuleGroup): boolean {
    const current = this.activePermissionIds();
    const selectedCount = mod.permissions.filter((p) => current.has(p.per_uuid)).length;
    return selectedCount > 0 && selectedCount < mod.permissions.length;
  }

  toggleModule(mod: ModuleGroup): void {
    const next = new Set(this.activePermissionIds());
    const allSelected = this.isModuleFullySelected(mod);

    for (const p of mod.permissions) {
      if (allSelected) {
        next.delete(p.per_uuid);
      } else {
        next.add(p.per_uuid);
      }
    }
    this.activePermissionIds.set(next);
  }

  selectAll(): void {
    const all = this.permissions();
    const next = new Set<string>();
    for (const p of all) next.add(p.per_uuid);
    this.activePermissionIds.set(next);
  }

  deselectAll(): void {
    this.activePermissionIds.set(new Set());
  }

  resetChanges(): void {
    this.activePermissionIds.set(new Set(this.initialPermissionIds()));
  }

  // --- GUARDADO SINCRONIZADO EN BLOQUE ---
  saveChanges(): void {
    const rol = this.selectedRol();
    if (!rol?.rol_uuid) return;

    this.isSaving.set(true);
    const per_uuids = Array.from(this.activePermissionIds());

    this.rolesPermissionsService.syncPermissionsToRol(rol.rol_uuid, per_uuids).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.initialPermissionIds.set(new Set(this.activePermissionIds()));
        this.toast.success(`Permisos del rol "${rol.rol_name}" sincronizados con éxito (${per_uuids.length} activos).`);
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.message || err?.message || 'No se pudieron sincronizar los permisos.';
        this.toast.error(msg);
      },
    });
  }

  // --- CRUD DE ROLES ---
  openCreateRoleModal(): void {
    this.editingRol.set(null);
    this.roleForm.reset({ rol_name: '' });
    this.isRoleModalOpen.set(true);
  }

  openEditRoleModal(rol: RolEntity, event?: Event): void {
    if (event) event.stopPropagation();
    this.editingRol.set(rol);
    this.roleForm.reset({ rol_name: rol.rol_name || '' });
    this.isRoleModalOpen.set(true);
  }

  closeRoleModal(): void {
    this.isRoleModalOpen.set(false);
    this.editingRol.set(null);
    this.roleForm.reset();
  }

  submitRoleForm(): void {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    const name = this.roleForm.get('rol_name')?.value?.trim();
    const editing = this.editingRol();

    this.isSaving.set(true);

    if (editing) {
      this.rolesService.updateRol(editing.rol_uuid, name).subscribe({
        next: () => {
          this.isSaving.set(false);
          this.closeRoleModal();
          this.toast.success(`Rol "${name}" actualizado con éxito.`);
          this.reloadRoles(editing.rol_uuid);
        },
        error: (err) => {
          this.isSaving.set(false);
          const msg = err?.error?.message || 'No se pudo actualizar el rol.';
          this.toast.error(msg);
        },
      });
    } else {
      this.rolesService.createRol(name).subscribe({
        next: (res) => {
          this.isSaving.set(false);
          const created = res?.data;
          this.closeRoleModal();
          this.toast.success(`Rol "${name}" creado exitosamente.`);
          this.reloadRoles(created?.rol_uuid);
        },
        error: (err) => {
          this.isSaving.set(false);
          const msg = err?.error?.message || 'No se pudo crear el rol.';
          this.toast.error(msg);
        },
      });
    }
  }

  confirmDeleteRole(rol: RolEntity, event?: Event): void {
    if (event) event.stopPropagation();
    this.roleToDelete.set(rol);
    this.isDeleteRoleModalOpen.set(true);
  }

  closeDeleteRoleModal(): void {
    this.isDeleteRoleModalOpen.set(false);
    this.roleToDelete.set(null);
  }

  executeDeleteRole(): void {
    const r = this.roleToDelete();
    if (!r?.rol_uuid) return;

    this.isSaving.set(true);
    this.rolesService.deleteRol(r.rol_uuid).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeDeleteRoleModal();
        this.toast.success(`Rol "${r.rol_name}" eliminado del sistema.`);
        this.reloadRoles();
      },
      error: (err) => {
        this.isSaving.set(false);
        const msg = err?.error?.message || 'No se pudo eliminar el rol.';
        this.toast.error(msg);
      },
    });
  }

  private reloadRoles(selectUuid?: string): void {
    this.rolesService.getRoles('', 1, 100).subscribe({
      next: (res) => {
        const list: RolEntity[] = res?.data || (Array.isArray(res) ? res : []);
        this.roles.set(list);
        if (selectUuid) {
          const match = list.find((item) => item.rol_uuid === selectUuid);
          if (match) this.selectRol(match);
        } else if (list.length > 0 && (!this.selectedRol() || !list.some((x) => x.rol_uuid === this.selectedRol()?.rol_uuid))) {
          this.selectRol(list[0]);
        }
      },
    });
  }
}

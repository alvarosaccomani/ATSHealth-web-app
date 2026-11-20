export interface ResourceModuleEntity {
  remo_uuid: string;
  remo_name: string;
  remo_description?: string | null;
  remo_createdat?: Date | string;
  remo_updatedat?: Date | string;
}

export interface ResourceTypeEntity {
  rety_uuid: string;
  rety_name: string;
  rety_description?: string | null;
}

/**
 * @description Entidad de permiso individual del sistema.
 */
export interface PermissionEntity {
  per_uuid: string;
  per_slug: string;
  per_description?: string | null;
  rety_uuid?: string | null;
  rety?: ResourceTypeEntity;
  remo_uuid?: string | null;
  remo?: ResourceModuleEntity;
  per_createdat?: Date | string;
  per_updatedat?: Date | string;
}

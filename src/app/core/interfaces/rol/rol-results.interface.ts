import { PaginatedResult } from '@interfaces/common';
import { RolEntity } from './rol.interface';

/**
 * @description Respuesta paginada estándar para la lista de roles.
 */
export interface RolResults extends PaginatedResult<RolEntity> {}

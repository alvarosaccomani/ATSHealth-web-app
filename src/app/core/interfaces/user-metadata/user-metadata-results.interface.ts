import { PaginatedResult } from '@interfaces/common';
import { UserMetadataEntity } from './user-metadata.interface';

/**
 * @description Contrato estándar para respuestas paginadas de metadatos de usuario.
 */
export interface UserMetadataResults extends PaginatedResult<UserMetadataEntity> {}

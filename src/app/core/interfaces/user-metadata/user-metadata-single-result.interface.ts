import { SingleResult } from '@interfaces/common';
import { UserMetadataMap } from './user-metadata.interface';

/**
 * @description Contrato estándar para respuestas unitarias de metadatos de usuario.
 */
export interface UserMetadataSingleResult extends SingleResult<UserMetadataMap> {}

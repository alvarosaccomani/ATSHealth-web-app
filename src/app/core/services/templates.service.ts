import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  TemplateCreateInput,
  TemplateInterface,
  TemplateSingleResult,
  TemplateUpdateInput,
} from '@interfaces/template';
import { ResolvedEncounterLabels, TemplateTerminologyConfig } from '@interfaces/dynamic-form';
import { SingleResult } from '@interfaces/common';
import { PELVI_EVAL_V3_PRESET } from './presets/pelvi-eval-v3.preset';

export interface TerminologyPresetOption extends TemplateTerminologyConfig {
  key: string;
  label: string;
}

export const TERMINOLOGY_PRESETS: readonly TerminologyPresetOption[] = [
  {
    key: 'consulta',
    label: 'Consulta / Consultas',
    encounterSingular: 'Consulta',
    encounterPlural: 'Consultas',
    encounterGender: 'f',
    treatmentSingular: 'Tratamiento',
    treatmentPlural: 'Tratamientos',
    treatmentGender: 'm',
  },
  {
    key: 'sesion',
    label: 'Sesión / Sesiones',
    encounterSingular: 'Sesión',
    encounterPlural: 'Sesiones',
    encounterGender: 'f',
    treatmentSingular: 'Tratamiento',
    treatmentPlural: 'Tratamientos',
    treatmentGender: 'm',
  },
  {
    key: 'atencion',
    label: 'Atención / Atenciones',
    encounterSingular: 'Atención',
    encounterPlural: 'Atenciones',
    encounterGender: 'f',
    treatmentSingular: 'Tratamiento',
    treatmentPlural: 'Tratamientos',
    treatmentGender: 'm',
  },
  {
    key: 'control',
    label: 'Control / Controles',
    encounterSingular: 'Control',
    encounterPlural: 'Controles',
    encounterGender: 'm',
    treatmentSingular: 'Tratamiento',
    treatmentPlural: 'Tratamientos',
    treatmentGender: 'm',
  },
];

const DEFAULT_CONSULTATION_TERMINOLOGY: TemplateTerminologyConfig = {
  encounterSingular: 'Consulta',
  encounterPlural: 'Consultas',
  encounterGender: 'f',
  treatmentSingular: 'Tratamiento',
  treatmentPlural: 'Tratamientos',
  treatmentGender: 'm',
};

const DEFAULT_PELVI_TERMINOLOGY: TemplateTerminologyConfig = {
  encounterSingular: 'Sesión',
  encounterPlural: 'Sesiones',
  encounterGender: 'f',
  treatmentSingular: 'Tratamiento',
  treatmentPlural: 'Tratamientos',
  treatmentGender: 'm',
};

@Injectable({
  providedIn: 'root',
})
export class TemplatesService {
  private readonly http = inject(HttpClient);

  readonly templates = signal<TemplateInterface[]>([]);
  readonly activeTemplate = signal<TemplateInterface | null>(null);
  readonly activeTerminology = computed<ResolvedEncounterLabels>(() =>
    this.resolveTerminology(this.activeTemplate())
  );
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  /**
   * @description Selecciona manualmente la plantilla clínica activa.
   */
  selectTemplate(template: TemplateInterface | null): void {
    this.activeTemplate.set(template);
  }

  /**
   * @description Construye el conjunto completo de etiquetas gramaticales de atención a partir de una configuración parcial.
   */
  buildResolvedTerminology(
    raw?: Partial<TemplateTerminologyConfig> | null,
    fallback: TemplateTerminologyConfig = DEFAULT_CONSULTATION_TERMINOLOGY
  ): ResolvedEncounterLabels {
    const singular = this.normalizeTerm(raw?.encounterSingular, fallback.encounterSingular);
    const plural = this.normalizeTerm(raw?.encounterPlural, fallback.encounterPlural);
    const gender: 'f' | 'm' =
      raw?.encounterGender === 'm' || raw?.encounterGender === 'f'
        ? raw.encounterGender
        : fallback.encounterGender;
    const treatmentSingular = this.normalizeTerm(
      raw?.treatmentSingular,
      fallback.treatmentSingular || 'Tratamiento'
    );
    const treatmentPlural = this.normalizeTerm(
      raw?.treatmentPlural,
      fallback.treatmentPlural || 'Tratamientos'
    );
    const treatmentGender: 'm' | 'f' =
      raw?.treatmentGender === 'f' || raw?.treatmentGender === 'm'
        ? raw.treatmentGender
        : fallback.treatmentGender || 'm';

    const isMasculine = gender === 'm';
    const isTreatmentFem = treatmentGender === 'f';

    return {
      singular,
      plural,
      singularLower: singular.toLocaleLowerCase('es'),
      pluralLower: plural.toLocaleLowerCase('es'),
      gender,
      articleDef: isMasculine ? 'el' : 'la',
      articleIndef: isMasculine ? 'un' : 'una',
      newLabel: `${isMasculine ? 'Nuevo' : 'Nueva'} ${singular}`,
      saveAction: `Guardar ${singular}`,
      updateAction: `Actualizar ${singular}`,
      signAndCloseAction: `Firmar y Cerrar ${singular}`,
      signedStatus: isMasculine ? 'Firmado' : 'Firmada',
      loadedVerb: isMasculine ? 'Cargado' : 'Cargada',
      updatedVerb: isMasculine ? 'actualizado' : 'actualizada',
      savedVerb: isMasculine ? 'guardado' : 'guardada',
      signedVerb: isMasculine ? 'firmado' : 'firmada',
      treatmentSingular,
      treatmentPlural,
      treatmentSingularLower: treatmentSingular.toLocaleLowerCase('es'),
      treatmentPluralLower: treatmentPlural.toLocaleLowerCase('es'),
      treatmentGender,
      treatmentArticleDef: isTreatmentFem ? 'la' : 'el',
      treatmentArticleIndef: isTreatmentFem ? 'una' : 'un',
      newTreatmentLabel: `${isTreatmentFem ? 'Nueva' : 'Nuevo'} ${treatmentSingular}`,
      saveTreatmentAction: `Guardar ${treatmentSingular}`,
      updateTreatmentAction: `Actualizar ${treatmentSingular}`,
      signAndCloseTreatmentAction: `Firmar y Cerrar ${treatmentSingular}`,
      treatmentSignedStatus: isTreatmentFem ? 'Firmada' : 'Firmado',
      treatmentLoadedVerb: isTreatmentFem ? 'Cargada' : 'Cargado',
      treatmentUpdatedVerb: isTreatmentFem ? 'actualizada' : 'actualizado',
      treatmentSavedVerb: isTreatmentFem ? 'guardada' : 'guardado',
      treatmentSignedVerb: isTreatmentFem ? 'firmada' : 'firmado',
    };
  }

  /**
   * @description Resuelve la terminología de encuentro aplicable a una plantilla clínica específica.
   */
  resolveTerminology(template?: TemplateInterface | null): ResolvedEncounterLabels {
    const schema = template?.tpl_schema as Record<string, any> | undefined;
    const extraSettings = schema?.['extraSettings'] as Record<string, any> | undefined;
    const rawTerminology = (schema?.['terminology'] ?? extraSettings?.['terminology']) as
      | Partial<TemplateTerminologyConfig>
      | undefined;

    const fallback =
      template?.tpl_code === 'PELVI_EVAL'
        ? DEFAULT_PELVI_TERMINOLOGY
        : DEFAULT_CONSULTATION_TERMINOLOGY;

    return this.buildResolvedTerminology(rawTerminology, fallback);
  }

  /**
   * @description Resuelve la terminología de encuentro buscando una plantilla por su UUID (con fallback a la activa).
   */
  resolveTerminologyByUuid(tpl_uuid?: string | null): ResolvedEncounterLabels {
    const match = tpl_uuid ? this.templates().find((t) => t.tpl_uuid === tpl_uuid) : null;
    return this.resolveTerminology(match ?? this.activeTemplate());
  }

  private normalizeTerm(value: unknown, fallback: string): string {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }

  /**
   * @description Recupera las plantillas operativas disponibles para la clínica.
   */
  getTemplates(cmp_uuid: string): Observable<SingleResult<TemplateInterface[]>> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders()
      .set('content-type', 'application/json')
      .set('x-company-uuid', cmp_uuid);

    return this.http
      .get<SingleResult<TemplateInterface[]>>(
        `${environment.apiUrl}templates?cmp_uuid=${encodeURIComponent(cmp_uuid)}`,
        { headers }
      )
      .pipe(
        tap({
          next: (res) => {
            this.isLoading.set(false);
            const list = res?.data && Array.isArray(res.data) ? res.data : [];
            this.templates.set(list);

            // Auto-selección: si no hay activa, prioriza 'PELVI_EVAL' o la primera activa
            if (!this.activeTemplate() && list.length > 0) {
              const defaultTpl =
                list.find((t) => t.tpl_code === 'PELVI_EVAL' && t.tpl_isactive) ||
                list.find((t) => t.tpl_isactive) ||
                list[0];
              this.activeTemplate.set(defaultTpl);
            }
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.message ||
              'Error al consultar las plantillas de la clínica.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Obtiene el detalle de una plantilla por su UUID.
   */
  getTemplateById(tpl_uuid: string, cmp_uuid: string): Observable<TemplateSingleResult> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders()
      .set('content-type', 'application/json')
      .set('x-company-uuid', cmp_uuid);

    return this.http
      .get<TemplateSingleResult>(
        `${environment.apiUrl}template/${tpl_uuid}?cmp_uuid=${encodeURIComponent(cmp_uuid)}`,
        { headers }
      )
      .pipe(
        tap({
          next: (res) => {
            this.isLoading.set(false);
            if (res?.data) {
              this.activeTemplate.set(res.data);
            }
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.message ||
              'Error al obtener la plantilla clínica.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Crea una nueva plantilla personalizada en la clínica.
   */
  createTemplate(payload: TemplateCreateInput): Observable<TemplateSingleResult> {
    this.isSaving.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders()
      .set('content-type', 'application/json')
      .set('x-company-uuid', payload.cmp_uuid);

    return this.http
      .post<TemplateSingleResult>(
        `${environment.apiUrl}template?cmp_uuid=${encodeURIComponent(payload.cmp_uuid)}`,
        payload,
        { headers }
      )
      .pipe(
        tap({
          next: (res) => {
            this.isSaving.set(false);
            if (res?.data) {
              this.templates.update((list) => [res.data, ...list]);
              this.activeTemplate.set(res.data);
            }
          },
          error: (err) => {
            this.isSaving.set(false);
            const msg =
              err?.error?.message ||
              err?.message ||
              'Error al crear la plantilla clínica.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Actualiza una plantilla existente en la clínica.
   */
  updateTemplate(
    tpl_uuid: string,
    cmp_uuid: string,
    payload: TemplateUpdateInput
  ): Observable<TemplateSingleResult> {
    this.isSaving.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders()
      .set('content-type', 'application/json')
      .set('x-company-uuid', cmp_uuid);

    const body = { ...payload, cmp_uuid };

    return this.http
      .put<TemplateSingleResult>(
        `${environment.apiUrl}template/${tpl_uuid}?cmp_uuid=${encodeURIComponent(cmp_uuid)}`,
        body,
        { headers }
      )
      .pipe(
        tap({
          next: (res) => {
            this.isSaving.set(false);
            if (res?.data) {
              this.templates.update((list) =>
                list.map((t) => (t.tpl_uuid === res.data.tpl_uuid ? res.data : t))
              );
              if (this.activeTemplate()?.tpl_uuid === res.data.tpl_uuid) {
                this.activeTemplate.set(res.data);
              }
            }
          },
          error: (err) => {
            this.isSaving.set(false);
            const msg =
              err?.error?.message ||
              err?.message ||
              'Error al actualizar la plantilla clínica.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Elimina o desactiva una plantilla clínica.
   */
  deleteTemplate(tpl_uuid: string, cmp_uuid: string): Observable<SingleResult<any>> {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    const headers = new HttpHeaders()
      .set('content-type', 'application/json')
      .set('x-company-uuid', cmp_uuid);

    return this.http
      .delete<SingleResult<any>>(
        `${environment.apiUrl}template/${tpl_uuid}?cmp_uuid=${encodeURIComponent(cmp_uuid)}`,
        { headers }
      )
      .pipe(
        tap({
          next: () => {
            this.isLoading.set(false);
            this.templates.update((list) => list.filter((t) => t.tpl_uuid !== tpl_uuid));
            if (this.activeTemplate()?.tpl_uuid === tpl_uuid) {
              const remaining = this.templates();
              this.activeTemplate.set(remaining.length > 0 ? remaining[0] : null);
            }
          },
          error: (err) => {
            this.isLoading.set(false);
            const msg =
              err?.error?.message ||
              err?.message ||
              'Error al eliminar la plantilla clínica.';
            this.errorMessage.set(msg);
          },
        })
      );
  }

  /**
   * @description Esquemas predefinidos base para inicializar plantillas clínicas.
   */
  getPresetSchema(presetKey: string): { name: string; code: string; version: string; schema: Record<string, any> } {
    if (presetKey === 'traumatologia') {
      return {
        name: 'Kinesiología & Traumatología Funcional',
        code: 'TRAUMA_EVAL',
        version: '1.0.0',
        schema: {
          terminology: {
            encounterSingular: 'Sesión',
            encounterPlural: 'Sesiones',
            encounterGender: 'f',
            treatmentSingular: 'Tratamiento',
            treatmentPlural: 'Tratamientos',
            treatmentGender: 'm',
          },
          stages: [
            {
              id: 'stage_trauma_anamnesis',
              stepNumber: 1,
              title: 'Anamnesis Lesional',
              description: 'Mecanismo de lesión, dolor EVA y rango articular',
              sections: [
                {
                  id: 'sec_injury_core',
                  title: 'Filiación & Motivo Lesional',
                  icon: 'fa-bone',
                  columns: 2,
                  fields: [
                    { id: 'injury_zone', label: 'Región Anatómica', type: 'text', defaultValue: 'Rodilla derecha' },
                    { id: 'eva_score', label: 'Escala EVA (0 a 10)', type: 'number', defaultValue: 6 },
                  ],
                },
              ],
            },
          ],
        },
      };
    }

    if (presetKey === 'cardiologia') {
      return {
        name: 'Cardiología & Riesgo Cardiovascular',
        code: 'CARDIO_EVAL',
        version: '1.0.0',
        schema: {
          terminology: {
            encounterSingular: 'Consulta',
            encounterPlural: 'Consultas',
            encounterGender: 'f',
            treatmentSingular: 'Tratamiento',
            treatmentPlural: 'Tratamientos',
            treatmentGender: 'm',
          },
          stages: [
            {
              id: 'stage_cardio_anamnesis',
              stepNumber: 1,
              title: 'Perfil Hemodinámico',
              description: 'Tensión arterial, factores de riesgo y score SCORE2',
              sections: [
                {
                  id: 'sec_hemo_core',
                  title: 'Signos Vitales & Tensión',
                  icon: 'fa-heart-pulse',
                  columns: 2,
                  fields: [
                    { id: 'bp_systolic', label: 'Presión Sistólica (mmHg)', type: 'number', defaultValue: 120 },
                    { id: 'bp_diastolic', label: 'Presión Diastólica (mmHg)', type: 'number', defaultValue: 80 },
                  ],
                },
              ],
            },
          ],
        },
      };
    }

    // Default: Fisioterapia & Rehabilitación de Piso Pélvico (V3 Enriquecida)
    return {
      name: PELVI_EVAL_V3_PRESET.name,
      code: PELVI_EVAL_V3_PRESET.code,
      version: PELVI_EVAL_V3_PRESET.version,
      schema: PELVI_EVAL_V3_PRESET as Record<string, any>,
    };
  }

}
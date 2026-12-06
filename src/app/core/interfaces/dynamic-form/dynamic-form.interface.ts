export type DynamicFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'range'
  | 'select'
  | 'radio'
  | 'radio_group'
  | 'boolean'
  | 'toggle'
  | 'checkbox'
  | 'date'
  | 'score_calculator'
  | 'custom_widget'
  | 'bristol_scale'
  | 'pelvis_3d_viewer'
  | 'consent_box'
  | 'radar_chart'
  | string;

export interface DynamicFieldOption {
  label: string;
  value: any;
  score?: number;
  badge?: string;
  description?: string;
  icon?: string;
}

export interface DynamicFieldValidation {
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  pattern?: string;
}

export interface DynamicFieldDependency {
  fieldId: string;
  equals?: any;
  notEquals?: any;
  greaterThan?: number;
  lessThan?: number;
  in?: any[];
  operator?: 'equals' | 'notEquals' | 'greaterThan' | 'lessThan' | 'in';
  value?: any;
}

export interface DynamicFieldSchema {
  id: string;
  label: string;
  type: DynamicFieldType;
  placeholder?: string;
  defaultValue?: any;
  options?: DynamicFieldOption[];
  unit?: string;
  layout?: 'vertical' | 'horizontal' | 'stack' | string;
  helpText?: string;
  dependsOn?: DynamicFieldDependency;
  colSpan?: number;
  validation?: DynamicFieldValidation;
  extraConfig?: Record<string, any>;
}

export interface DynamicTableColumn {
  id: string;
  label: string;
  type?: 'text' | 'number' | 'select' | 'checkbox' | 'time' | string;
  options?: any[];
  width?: string;
  unit?: string;
}

export interface DynamicSectionSchema {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  type?: 'fields' | 'score_card' | 'table_dynamic' | 'treatment_builder' | 'soap_notes' | 'file_attachment' | 'charts_dashboard' | string;
  colorTheme?: 'pink' | 'purple' | 'teal' | 'blue' | 'emerald' | 'amber' | 'slate' | string;
  columns?: number;
  fields?: DynamicFieldSchema[];
  tableColumns?: DynamicTableColumn[];
  defaultRows?: any[];
  summaryRow?: boolean;
  extraConfig?: Record<string, any>;
}

export interface DynamicStageSchema {
  id: string;
  stepNumber: number;
  title: string;
  description?: string;
  icon?: string;
  sections: DynamicSectionSchema[];
}

export interface TemplateTerminologyConfig {
  encounterSingular: string;
  encounterPlural: string;
  encounterGender: 'f' | 'm';
  treatmentSingular?: string;
  treatmentPlural?: string;
  treatmentGender?: 'm' | 'f';
}

export interface ResolvedEncounterLabels {
  singular: string;
  plural: string;
  singularLower: string;
  pluralLower: string;
  gender: 'f' | 'm';
  articleDef: string;                   // 'la' | 'el'
  articleIndef: string;                 // 'una' | 'un'
  newLabel: string;                     // 'Nueva Sesión' | 'Nueva Consulta' | 'Nuevo Control'
  saveAction: string;                   // 'Guardar Sesión' | 'Guardar Consulta'
  updateAction: string;                 // 'Actualizar Sesión' | 'Actualizar Consulta'
  signAndCloseAction: string;           // 'Firmar y Cerrar Sesión' | ...
  signedStatus: string;                 // 'Firmada' | 'Firmado'
  loadedVerb: string;                   // 'Cargada' | 'Cargado'
  updatedVerb: string;                  // 'actualizada' | 'actualizado'
  savedVerb: string;                    // 'guardada' | 'guardado'
  signedVerb: string;                   // 'firmada' | 'firmado'
  treatmentSingular: string;            // 'Tratamiento'
  treatmentPlural: string;              // 'Tratamientos'
  treatmentSingularLower: string;       // 'tratamiento'
  treatmentPluralLower: string;         // 'tratamientos'
  treatmentGender: 'm' | 'f';           // 'm' | 'f'
  treatmentArticleDef: string;          // 'el' | 'la'
  treatmentArticleIndef: string;        // 'un' | 'una'
  newTreatmentLabel: string;            // 'Nuevo Tratamiento' | 'Nueva ...'
  saveTreatmentAction: string;          // 'Guardar Tratamiento'
  updateTreatmentAction: string;        // 'Actualizar Tratamiento'
  signAndCloseTreatmentAction: string;  // 'Firmar y Cerrar Tratamiento'
  treatmentSignedStatus: string;        // 'Firmado' | 'Firmada'
  treatmentLoadedVerb: string;          // 'Cargado' | 'Cargada'
  treatmentUpdatedVerb: string;         // 'actualizado' | 'actualizada'
  treatmentSavedVerb: string;           // 'guardado' | 'guardada'
  treatmentSignedVerb: string;          // 'firmado' | 'firmada'
}

/**
 * @description Estructura canónica del esquema JSONB de una plantilla clínica dinámica.
 */
export interface DynamicTemplateSchema {
  templateId: string;
  name: string;
  code: string;
  specialty?: string;
  version: string;
  icon?: string;
  description?: string;
  terminology?: TemplateTerminologyConfig;
  stages: DynamicStageSchema[];
  extraSettings?: Record<string, any>;
}

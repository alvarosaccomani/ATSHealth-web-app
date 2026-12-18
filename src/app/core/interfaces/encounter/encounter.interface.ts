export interface EncounterTemplateMeta {
  tpl_uuid: string;
  tpl_code: string;
  tpl_name: string;
  tpl_version?: string;
  captured_at: string;
}

export interface EncounterStageContract<TData = Record<string, any>> {
  getData(): TData;
  hydrateData(data: Partial<TData> | Record<string, any> | null | undefined, ...extra: any[]): void;
  reset(): void;
}

export interface AnamnesisComorbidities {
  diabetes: boolean;
  hypothyroidism: boolean;
  overweight: boolean;
  jointHypermobility: boolean;
  fibromyalgia: boolean;
  collagenopathy: boolean;
  respiratoryChronicCough: boolean;
  neurologicalDisease: boolean;
  lumbarPelvicPain: boolean;
}

export interface ClinicalAttachmentItem {
  id: string;
  name: string;
  key: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface AnamnesisConsentDetails {
  signedDate: string;
  modelVersion: string;
  authorizesIntracavitaryPalpation: boolean;
  authorizesElectrotherapyBiofeedback: boolean;
  authorizesMedicalPhotography: boolean;
  attachment?: ClinicalAttachmentItem | null;
}

export interface AnamnesisPrepartumDetails {
  gestationalAge: string;
  epiNoTraining: string;
  perinealMassage: string;
}

export interface AnamnesisPostpartumDetails {
  postpartumTime: string;
  perinealOrCesareanScar: string;
  lactationHypoestrogenism: string;
}

export interface AnamnesisMaleUrologyDetails {
  surgicalIntervention: string;
  foleyRemoval: string;
  padTest24h: string;
  nihCpsiScore: string;
}

export interface AnamnesisBowelFunction {
  frequency: string;
  straining: string;
  analIncontinence: string;
}

export interface IciqEntry {
  id: string;
  date: string;
  label?: string;
  freq: number;
  vol: number;
  impact: number;
  score: number;
  severity: string;
}

export interface AnamnesisFormData {
  comorbidities?: AnamnesisComorbidities;
  medication?: string;
  allergies?: string;
  otherComorbidities?: string;
  surgeries?: {
    hasSurgeries: boolean;
    detail: string;
  };
  consentStatus?: 'signed' | 'digital' | 'pending' | 'revoked';
  consentFileUploaded?: boolean;
  consent?: AnamnesisConsentDetails;
  obstetricPhase?: 'postparto' | 'preparto' | 'no_aplica';
  obstetricHistory?: {
    gestas: number;
    partos: number;
    cesareas: number;
    abortos: number;
    pesoFetalMax: number | null;
    traumaPerineal: string;
  } | null;
  prepartumDetails?: AnamnesisPrepartumDetails | null;
  postpartumDetails?: AnamnesisPostpartumDetails | null;
  urologyMale?: AnamnesisMaleUrologyDetails | null;
  iciq?: {
    freq: number;
    vol: number;
    impact: number;
    score: number;
    severity: string;
    entries?: IciqEntry[];
  };
  bristol?: {
    selectedType: number | null;
  };
  bowelFunction?: AnamnesisBowelFunction;
  sexualHistory?: {
    activity: string;
    isActive: boolean;
    painEva: number | null;
    dyspareuniaLocation: string;
    swabTest: string;
  };
  diary?: {
    days: Record<number, any[]>;
    activeDay: number;
    entries: any[];
    totals: {
      totalIntake?: number;
      totalVoid?: number;
      totalLeaks?: number;
      [key: string]: any;
    };
    globalSummary: {
      avgIntake24h?: number;
      avgVoid24h?: number;
      totalLeaks3Days?: number;
      avgMicturitionsPerDay?: number;
      [key: string]: any;
    };
  };
  complementaryStudies?: {
    conclusions: string;
    attachments?: ClinicalAttachmentItem[];
  };
  [key: string]: any;
}

export interface PerfectEntry {
  id: string;
  date: string;
  label?: string;
  power: number | null;
  endurance: number | null;
  repetitions: number | null;
  fast: number | null;
  summary: string;
  observations?: string;
}

export interface PhysicalExamFormData {
  posture?: {
    evaluation: string;
    breathing: string;
    diastasis: string;
    valsalva: string;
    caufriez: string;
    caufriezNotes: string;
  };
  palpation?: {
    restingTone: string;
    triggerPoints: string;
  };
  oxfordGrade?: number | null;
  perfect?: {
    power: number | null;
    endurance: number | null;
    repetitions: number | null;
    fast: number | null;
    summary: string;
    observations?: string;
    entries?: PerfectEntry[];
  };
  prolapse?: {
    present: boolean;
    anterior: string;
    apical: string;
    posterior: string;
    globalStage: string;
  };
  anatomical3d?: {
    highlights: Record<string, any>;
    selectedStructure: string | null;
  };
  [key: string]: any;
}

export interface BiofeedbackInterfaceConfig {
  id?: string;
  channel1: string;
  channel2Synergy: string;
  refLocation: string;
  posture: string;
  emgEntries?: BiofeedbackEmgEntry[];
}

export interface BiofeedbackEmgEntry {
  id: string;
  date: string;
  sessionLabel: string;
  preRest: number | null;
  fastMax: number | null;
  slowArg: number | null;
  stamina: number | null;
  afterRest: number | null;
  tonicThreshold60: number | null;
  tonicThreshold70: number | null;
  phasicThreshold60: number | null;
  phasicThreshold70: number | null;
  modeProgram: string;
  fixedThreshold: number | null;
  intensityNotes: string;
}

export interface TreatmentPlanFormData {
  currentSession?: {
    number: number;
    date: string;
    workedInSession: string;
    nextSessionPlan: string;
    patientTolerance: string;
  };
  workedInSession?: string;
  nextSessionPlan?: string;
  sessionLogs?: Array<Record<string, any>>;
  modalities?: {
    kinesiotherapy?: {
      active: boolean;
      prescription: string;
      gahProtocol: string;
    };
    electrotherapy?: {
      active: boolean;
      channelType: string;
      objective: string;
      frequencyHz: number | null;
      pulseWidthUs: number | null;
      durationMin: number | null;
    };
    biofeedback?: {
      active: boolean;
      baselineGoal: string;
      maxPeakRecruited: string;
      motorGoal: string;
      interfaceConfig?: BiofeedbackInterfaceConfig;
      interfaceConfigs?: BiofeedbackInterfaceConfig[];
      emgEntries?: BiofeedbackEmgEntry[];
    };
    homeCare?: {
      active: boolean;
      devicePrescription: string;
      voidingHygiene: string;
    };
  };
  customTreatments?: Array<Record<string, any>>;
  [key: string]: any;
}

export interface EvolutionFormData {
  soap?: {
    subjective: string;
    objective: string;
    analysis: string;
    plan: string;
    pgiImprovement: string;
  };
  isCompleted?: boolean;
  evolutionDate?: string;
  [key: string]: any;
}

export type ClosureOutcomeType = 'treatment_completed' | 'abandoned' | 'other' | '';

export interface ClosureFormData {
  outcome: ClosureOutcomeType;
  descriptions: {
    treatment_completed: string;
    abandoned: string;
    other: string;
  };
  activeDescription: string;
  closedAt: string;
}

export interface StickyBarEncounterData {
  consultDate: string;
  consultReason: string;
  consultJob: string;
  consultGoal: string;
  sex: 'femenino' | 'masculino';
}

export interface EncounterFormData {
  anamnesis?: AnamnesisFormData;
  physical_exam?: PhysicalExamFormData;
  treatment_plan?: TreatmentPlanFormData;
  evolution?: EvolutionFormData;
  closure?: ClosureFormData;
  dynamic_fields?: Record<string, any>;
  consultDate?: string;
  consultReason?: string;
  consultJob?: string;
  consultGoal?: string;
  biologicalSex?: 'femenino' | 'masculino';
  _meta?: EncounterTemplateMeta;
  [key: string]: any;
}

export interface EncounterCalculatedScores {
  iciq_score?: number | null;
  iciq_severity?: string | null;
  oxford_grade?: number | null;
  perfect_power?: number | null;
  bristol_type?: number | null;
  popq_stage?: string | null;
  caufriez_test?: string | null;
  avg_void_24h?: number | null;
  total_leaks_3days?: number | null;
  pgi_improvement?: string | null;
  [key: string]: any;
}

export interface EncounterTreatmentPayloadItem {
  enctr_kind?: string;
  enctr_code?: string | null;
  enctr_name: string;
  enctr_category?: string | null;
  enctr_targetzone?: string | null;
  enctr_dosageparameters: string;
  enctr_frequency?: string | null;
  enctr_homeprescription?: string | null;
  enctr_isactive?: boolean;
}

export interface EncounterDataInterface {
  cmp_uuid: string;
  enc_uuid: string;
  encd_formdata: EncounterFormData;
  encd_calculatedscores: EncounterCalculatedScores;
  encd_version?: number;
  encd_createdat?: Date | string;
  encd_updatedat?: Date | string;
}

export interface EncounterTreatmentInterface {
  cmp_uuid: string;
  enc_uuid: string;
  enctr_uuid: string;
  enctr_kind: 'STANDARD_MODALITY' | 'CUSTOM_ADHOC' | string;
  enctr_code?: string | null;
  enctr_name: string;
  enctr_category?: string | null;
  enctr_targetzone?: string | null;
  enctr_dosageparameters: string;
  enctr_frequency?: string | null;
  enctr_homeprescription?: string | null;
  enctr_isactive: boolean;
  enctr_createdat?: Date | string;
  enctr_updatedat?: Date | string;
}

export type EncounterStatus = 'IN_PROGRESS' | 'SIGNED_LOCKED' | 'VOID';

export interface EncounterInterface {
  cmp_uuid: string;
  enc_uuid: string;
  pat_uuid: string;
  usr_uuid_practitioner: string;
  tpl_uuid?: string | null;
  bkg_uuid?: string | null;
  wrk_uuid?: string | null;
  enc_number: number;
  enc_type: 'FIRST_TIME' | 'FOLLOW_UP' | 'DISCHARGE' | string;
  enc_date: Date | string;
  enc_status: EncounterStatus | string;
  enc_reason?: string | null;
  enc_maindiagnosiscode?: string | null;
  enc_signedat?: Date | string | null;
  enc_signedby?: string | null;
  enc_createdat?: Date | string;
  enc_updatedat?: Date | string;

  // Detalles asociados
  encounter_data?: EncounterDataInterface | null;
  treatments?: EncounterTreatmentInterface[];
  practitioner?: {
    usr_uuid: string;
    usr_name: string;
    usr_surname: string;
  };
}

export interface CreateEncounterPayload {
  cmp_uuid: string;
  enc_uuid?: string;
  pat_uuid: string;
  usr_uuid_practitioner?: string;
  tpl_uuid?: string | null;
  enc_number?: number;
  enc_type?: string;
  enc_date?: string;
  enc_status?: string;
  enc_reason?: string | null;
  enc_maindiagnosiscode?: string | null;

  form_data?: EncounterFormData;
  calculated_scores?: EncounterCalculatedScores;
  treatments?: EncounterTreatmentPayloadItem[];
}

export interface UpdateEncounterPayload {
  enc_type?: 'FIRST_TIME' | 'FOLLOW_UP' | 'DISCHARGE' | string;
  enc_date?: string;
  enc_status?: EncounterStatus | string;
  enc_reason?: string | null;
  enc_maindiagnosiscode?: string | null;
  enc_signedat?: Date | string | null;
  enc_signedby?: string | null;
  form_data?: EncounterFormData;
  calculated_scores?: EncounterCalculatedScores;
  treatments?: EncounterTreatmentPayloadItem[];
}

export interface SessionMetricDiff {
  key: string;
  label: string;
  previousValue: any;
  currentValue: any;
  unit?: string;
  trend?: 'improved' | 'worsened' | 'stable' | 'neutral';
  deltaText?: string;
}

export interface SessionComparisonData {
  previousEncounter: EncounterInterface | null;
  currentEncounter: EncounterInterface | null;
  previousSessionNumber: number;
  currentSessionNumber: number;
  previousDate: string | null;
  currentDate: string | null;
  workedInPreviousSession: string | null;
  plannedForCurrentSession: string | null;
  workedInCurrentSession: string | null;
  nextPlannedSession: string | null;
  metrics: SessionMetricDiff[];
}

export type PreSignValidationSeverity = 'valid' | 'warning' | 'error';

export interface PreSignValidationItem {
  id: string;
  label: string;
  category: 'LEGAL_ADMIN' | 'CLINICAL_CORE' | 'CLINICAL_SCORES';
  stageId?: number; // 1: Anamnesis, 2: Examen Físico, 3: Plan, 4: Evolución, o 0: Sticky Bar
  severity: PreSignValidationSeverity;
  message: string;
  isBlocking: boolean;
}

export interface PreSignAuditReport {
  canSign: boolean;
  errorsCount: number;
  warningsCount: number;
  passedCount: number;
  items: PreSignValidationItem[];
  auditedAt: string;
}

import { Component, HostListener, OnDestroy, OnInit, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, timer } from 'rxjs';
import { filter, switchMap, takeUntil } from 'rxjs/operators';
import { BiologicalSex, PatientStickyBarComponent } from '../patient-sticky-bar/patient-sticky-bar.component';
import { StageBarComponent, StageItem } from '../stage-bar/stage-bar.component';
import { Stage1AnamnesisComponent } from '../stages/stage-1-anamnesis/stage-1-anamnesis.component';
import { Stage2PhysicalExamComponent } from '../stages/stage-2-physical-exam/stage-2-physical-exam.component';
import { Stage3TreatmentPlanComponent } from '../stages/stage-3-treatment-plan/stage-3-treatment-plan.component';
import { Stage4EvolutionComponent } from '../stages/stage-4-evolution/stage-4-evolution.component';
import { Stage5ClosureComponent } from '../stages/stage-5-closure/stage-5-closure.component';
import { PatientsService } from '@services/patients.service';
import { CompanyContextService } from '@services/company-context.service';
import { AuthService } from '@services/auth.service';
import { EncountersService } from '@services/encounters.service';
import { TemplatesService } from '@services/templates.service';
import { DynamicFormService } from '@services/dynamic-form.service';
import { ToastService } from '@services/toast.service';
import {
  AnamnesisFormData,
  ClosureFormData,
  CreateEncounterPayload,
  EncounterCalculatedScores,
  EncounterFormData,
  EncounterInterface,
  EncounterStageContract,
  EncounterTemplateMeta,
  EncounterTreatmentPayloadItem,
  EvolutionFormData,
  PhysicalExamFormData,
  TreatmentPlanFormData,
  UpdateEncounterPayload,
} from '@interfaces/encounter';
import { DynamicStageSchema, DynamicTemplateSchema } from '@interfaces/dynamic-form';
import { DynamicFormComponent } from '@components/dynamic-form';
import { ClinicalReportModalComponent } from '@components/clinical-report-modal';
import { ClinicalReportService } from '@services/clinical-report.service';
import { SessionComparisonModalComponent } from '@components/session-comparison-modal';
import { SessionComparisonService } from '@services/session-comparison.service';
import { PreSignAuditService } from '@services/pre-sign-audit.service';

interface StaticStagesSnapshot {
  anamnesis?: AnamnesisFormData;
  physical_exam?: PhysicalExamFormData;
  treatment_plan?: TreatmentPlanFormData;
  evolution?: EvolutionFormData;
  closure?: ClosureFormData;
  treatments?: EncounterTreatmentPayloadItem[];
}

interface PatientBaselineStages {
  anamnesis?: AnamnesisFormData;
  physical_exam?: PhysicalExamFormData;
  dynamicFields?: Record<string, any>;
}

@Component({
  selector: 'app-encounter',
  standalone: true,
  imports: [
    PatientStickyBarComponent,
    StageBarComponent,
    Stage1AnamnesisComponent,
    Stage2PhysicalExamComponent,
    Stage3TreatmentPlanComponent,
    Stage4EvolutionComponent,
    Stage5ClosureComponent,
    DynamicFormComponent,
    ClinicalReportModalComponent,
    SessionComparisonModalComponent,
  ],
  templateUrl: './encounter.component.html',
  styleUrl: './encounter.component.scss',
})
export class EncounterComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly patientsService = inject(PatientsService);
  readonly companyContext = inject(CompanyContextService);
  private readonly authService = inject(AuthService);
  readonly encountersService = inject(EncountersService);
  readonly templatesService = inject(TemplatesService);
  readonly dynamicFormService = inject(DynamicFormService);
  readonly clinicalReportService = inject(ClinicalReportService);
  readonly sessionComparisonService = inject(SessionComparisonService);
  readonly preSignAuditService = inject(PreSignAuditService);
  private readonly toast = inject(ToastService);

  private readonly autosaveTrigger$ = new Subject<void>();
  private readonly cancelAutosave$ = new Subject<void>();
  private readonly destroy$ = new Subject<void>();
  private autosaveSub: Subscription | null = null;
  private routeParamSub: Subscription | null = null;
  private loadPatientSub: Subscription | null = null;
  private loadHistorySub: Subscription | null = null;
  private loadedPatientUuid: string | null = null;
  private cachedStaticStages: StaticStagesSnapshot | null = null;
  private staticRemountTimer: ReturnType<typeof setTimeout> | null = null;

  readonly stickyBar = viewChild<PatientStickyBarComponent>('stickyBar');
  readonly stage1 = viewChild<Stage1AnamnesisComponent>('stage1');
  readonly stage2 = viewChild<Stage2PhysicalExamComponent>('stage2');
  readonly stage3 = viewChild<Stage3TreatmentPlanComponent>('stage3');
  readonly stage4 = viewChild<Stage4EvolutionComponent>('stage4');
  readonly stage5 = viewChild<Stage5ClosureComponent>('stage5');

  readonly activeStage = signal<number>(1);
  readonly activeSex = signal<BiologicalSex>('femenino');
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = this.encountersService.isSaving;
  readonly pendingTemplateUuid = signal<string | null>(null);

  // Estado del Motor Dinámico & Selector de Modo Conmutable
  readonly dynamicData = signal<Record<string, any>>({});
  readonly renderEngineMode = signal<'legacy_static' | 'dynamic'>('legacy_static');
  readonly isLocked = computed(() => this.encountersService.activeEncounter()?.enc_status === 'SIGNED_LOCKED');

  readonly isPelviEval = computed(() => {
    const tpl = this.templatesService.activeTemplate();
    if (!tpl) return true;
    const code = (tpl.tpl_code || '').toUpperCase();
    const name = (tpl.tpl_name || '').toLowerCase();
    const schemaSpecialty = String((tpl.tpl_schema as any)?.specialty || '').toLowerCase();

    return (
      !code ||
      code.includes('PELVI') ||
      code.includes('PISO') ||
      name.includes('pélvico') ||
      name.includes('pelvico') ||
      name.includes('pelvic') ||
      name.includes('pelvi') ||
      schemaSpecialty.includes('uroginec') ||
      schemaSpecialty.includes('pelvi')
    );
  });

  readonly shouldUseStaticPelviStages = computed(() => {
    return this.isPelviEval() && this.renderEngineMode() === 'legacy_static';
  });

  readonly resolvedTemplateSchema = computed<DynamicTemplateSchema | null>(() => {
    const active = this.templatesService.activeTemplate();
    const schema = active?.tpl_schema as DynamicTemplateSchema | undefined;

    // Si es PELVI_EVAL y la BD aún contiene el esquema embrionario antiguo o incompleto,
    // usar el preset canónico completo enriquecido (4 etapas y 14 secciones clínicas)
    if (this.isPelviEval()) {
      const isDbSchemaComplete =
        schema?.stages &&
        schema.stages.length >= 4 &&
        (schema.stages[0]?.sections?.length ?? 0) >= 5;

      if (!isDbSchemaComplete) {
        return this.templatesService.getPresetSchema('piso_pelvico').schema as DynamicTemplateSchema;
      }
    }

    return schema || null;
  });

  readonly templateStages = computed<DynamicStageSchema[]>(() => {
    const schema = this.resolvedTemplateSchema();
    return schema?.stages && Array.isArray(schema.stages) ? schema.stages : [];
  });

  readonly totalDynamicStages = computed(() => this.templateStages().length);

  readonly closureStageId = computed(() =>
    this.shouldUseStaticPelviStages() ? 5 : this.templateStages().length + 1
  );

  readonly closurePrevStageId = computed(() => Math.max(1, this.closureStageId() - 1));

  readonly isClosureStageActive = computed(() => this.activeStage() === this.closureStageId());

  readonly currentDynamicStage = computed<DynamicStageSchema | null>(() => {
    const stages = this.templateStages();
    const index = this.activeStage() - 1;
    return stages[index] || null;
  });

  readonly stageBarItems = computed<StageItem[]>(() => {
    if (this.shouldUseStaticPelviStages()) {
      return [];
    }
    const stages = this.templateStages();
    return [
      ...stages.map((st: DynamicStageSchema, i: number) => ({
        id: i + 1,
        tag: `Etapa ${i + 1}`,
        label: st.title,
      })),
      {
        id: stages.length + 1,
        tag: `Etapa ${stages.length + 1}`,
        label: 'Cierre & Firma',
      },
    ];
  });

  readonly completedStages = computed<number[]>(() => {
    const completed: number[] = [];
    const activePatUuid = this.patientsService.activePatient()?.pat_uuid ?? null;
    const activeEncUuid = this.encountersService.activeEncounter()?.enc_uuid ?? null;

    if (this.shouldUseStaticPelviStages()) {
      const liveS1 = this.stage1()?.getData();
      const liveS2 = this.stage2()?.getData();
      const liveS3 = this.stage3()?.getData();
      const liveS3Treatments = this.stage3()?.getTreatmentsPayload() ?? [];
      const liveS4 = this.stage4()?.getData();
      const liveS5 = this.stage5()?.getData();

      let s1Done = this.isAnamnesisComplete(liveS1);
      let s2Done = this.isPhysicalExamComplete(liveS2);

      if ((!s1Done || !s2Done) && activePatUuid) {
        const baseline = this.findPatientBaselineStages(activePatUuid, activeEncUuid);
        if (!s1Done && baseline.anamnesis) s1Done = true;
        if (!s2Done && baseline.physical_exam) s2Done = true;
      }

      if (s1Done) completed.push(1);
      if (s2Done) completed.push(2);
      if (this.isTreatmentPlanComplete(liveS3, liveS3Treatments)) completed.push(3);
      if (this.isEvolutionComplete(liveS4)) completed.push(4);
      if (this.isLocked() || this.hasNonEmptyText(liveS5?.outcome)) completed.push(5);

      return completed;
    }

    const stages = this.templateStages();
    const dynData = this.dynamicData();
    const baseline =
      activePatUuid && stages.length >= 3
        ? this.findPatientBaselineStages(activePatUuid, activeEncUuid)
        : null;

    for (let i = 0; i < stages.length; i++) {
      let isDone = this.isDynamicStageComplete(i, dynData);
      if (!isDone && i < 2 && baseline?.dynamicFields) {
        isDone = this.isDynamicStageComplete(i, baseline.dynamicFields);
      }
      if (isDone) {
        completed.push(i + 1);
      }
    }

    const liveS5 = this.stage5()?.getData();
    if (this.isLocked() || this.hasNonEmptyText(liveS5?.outcome)) {
      completed.push(this.closureStageId());
    }

    return completed;
  });

  toggleEngineMode(): void {
    const currentMode = this.renderEngineMode();
    const nextMode = currentMode === 'legacy_static' ? 'dynamic' : 'legacy_static';

    if (currentMode === 'legacy_static') {
      const snapshot: StaticStagesSnapshot = {};
      const s1 = this.stage1()?.getData();
      const s2 = this.stage2()?.getData();
      const s3 = this.stage3()?.getData();
      const s4 = this.stage4()?.getData();
      const s5 = this.stage5()?.getData();
      if (s1 !== undefined) snapshot.anamnesis = s1;
      if (s2 !== undefined) snapshot.physical_exam = s2;
      if (s3 !== undefined) snapshot.treatment_plan = s3;
      if (s4 !== undefined) snapshot.evolution = s4;
      if (s5 !== undefined) snapshot.closure = s5;
      if (this.stage3()) {
        snapshot.treatments = this.stage3()!.getTreatmentsPayload();
      }
      this.cachedStaticStages = snapshot;
    }

    this.renderEngineMode.set(nextMode);

    // Si pasamos a dinámico y no hay datos cargados, poblamos con los valores por defecto del esquema
    if (nextMode === 'dynamic') {
      const current = this.dynamicData();
      if (!current || Object.keys(current).length === 0) {
        const schema = this.resolvedTemplateSchema();
        if (schema) {
          const defaults = this.dynamicFormService.initializeFlatFormData(schema);
          this.dynamicData.set(defaults);
        }
      }
    } else {
      if (this.staticRemountTimer) {
        clearTimeout(this.staticRemountTimer);
      }
      this.staticRemountTimer = setTimeout(() => {
        this.staticRemountTimer = null;
        const sourceFormData =
          this.cachedStaticStages ||
          this.encountersService.activeEncounter()?.encounter_data?.encd_formdata ||
          null;
        const sourceTreatments =
          this.cachedStaticStages?.treatments ??
          this.encountersService.activeEncounter()?.treatments;
        if (sourceFormData) {
          this.hydrateStaticStages(sourceFormData, sourceTreatments);
        }
      }, 0);
    }

    this.toast.info(
      nextMode === 'dynamic'
        ? 'Activado Motor Dinámico de Plantillas (PELVI_EVAL EHR)'
        : 'Activado Modo Legado (Componentes Estáticos)'
    );
  }

  constructor() {
    // Scroll to top smoothly whenever the active stage changes
    effect(() => {
      this.activeStage();
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    // Sincroniza el sexo biológico con el paciente activo en todo momento
    effect(() => {
      const patient = this.patientsService.activePatient();
      if (patient) {
        const bioSex = (patient.pat_biologicalsex?.toLowerCase() as BiologicalSex) || 'femenino';
        this.activeSex.set(bioSex);
      }
    });

    // Hidrata los datos dinámicos con valores predeterminados al iniciar si están vacíos
    effect(() => {
      const schema = this.resolvedTemplateSchema();
      const current = this.dynamicData();
      if (schema && (!current || Object.keys(current).length === 0)) {
        const defaults = this.dynamicFormService.initializeFlatFormData(schema);
        this.dynamicData.set(defaults);
      }
    });

    // Carga las plantillas clínicas operativas de la compañía seleccionada
    effect(() => {
      const activeCmp = this.companyContext.activeCompany();
      if (activeCmp?.cmp_uuid) {
        this.templatesService.getTemplates(activeCmp.cmp_uuid).subscribe({
          error: () => {},
        });
      }
    });

    // Resuelve la plantilla de una consulta cargada si llegó antes de que se poblaran las plantillas
    effect(() => {
      const pendingUuid = this.pendingTemplateUuid();
      const templates = this.templatesService.templates();
      if (!pendingUuid || templates.length === 0) return;

      const match = templates.find((t) => t.tpl_uuid === pendingUuid);
      if (match) {
        this.templatesService.selectTemplate(match);
        this.pendingTemplateUuid.set(null);
      }
    });

    // Ejecuta y mantiene actualizada la auditoría pre-firma al ingresar o actualizar datos en la etapa de cierre
    effect(() => {
      const isOnClosure = this.isClosureStageActive();
      this.encountersService.activeEncounter();
      this.dynamicData();
      this.patientsService.activePatient();
      this.authService.currentUser();
      if (isOnClosure) {
        untracked(() => this.refreshClosureAudit());
      }
    });
  }

  ngOnInit(): void {
    // Configuración del flujo de autoguardado con debounce cancelable de 3 segundos
    this.autosaveSub = this.autosaveTrigger$
      .pipe(
        switchMap(() =>
          timer(3000).pipe(
            takeUntil(this.cancelAutosave$),
            takeUntil(this.destroy$)
          )
        ),
        filter(() => !this.isLocked() && !this.isSaving())
      )
      .subscribe(() => {
        this.saveConsultation(false, true);
      });

    this.routeParamSub = this.route.paramMap.subscribe((params) => {
      const pat_uuid = params.get('pat_uuid');
      if (pat_uuid) {
        this.preparePatientContext(pat_uuid);
        this.loadPatient(pat_uuid);
      } else {
        const current = this.patientsService.activePatient();
        if (current) {
          this.preparePatientContext(current.pat_uuid);
          const bioSex = (current.pat_biologicalsex?.toLowerCase() as BiologicalSex) || 'femenino';
          this.activeSex.set(bioSex);
          this.loadPatientHistory(current.pat_uuid);
        } else {
          const lbl = this.templatesService.activeTerminology();
          this.toast.info(`Seleccione un paciente para iniciar ${lbl.treatmentArticleDef} ${lbl.treatmentSingularLower}.`);
          this.router.navigate(['/admin/user/patients']);
        }
      }
    });
  }

  ngOnDestroy(): void {
    if (this.staticRemountTimer) {
      clearTimeout(this.staticRemountTimer);
      this.staticRemountTimer = null;
    }
    this.cancelAutosave$.next();
    this.cancelAutosave$.complete();
    this.destroy$.next();
    this.destroy$.complete();
    this.autosaveSub?.unsubscribe();
    this.routeParamSub?.unsubscribe();
    this.loadPatientSub?.unsubscribe();
    this.loadHistorySub?.unsubscribe();
  }

  @HostListener('input')
  onUserTyping(): void {
    if (this.isLocked()) return;
    this.triggerAutosave();
  }

  @HostListener('change')
  onUserChange(): void {
    if (this.isLocked()) return;
    this.triggerAutosave();
  }

  /**
   * @description Dispara la señal de autoguardado debounced tras 3 segundos de inactividad.
   */
  triggerAutosave(): void {
    if (this.isLocked()) return;
    this.stickyBar()?.setSavedStatus('Guardando en 3s...', 'typing');
    this.autosaveTrigger$.next();
  }

  private getDraftStorageKey(patUuid: string): string {
    return `ats_encounter_draft_${patUuid}`;
  }

  private saveDraftToLocalStorage(patUuid: string, formData: any, calculatedScores: any, treatments: any): void {
    if (typeof window === 'undefined') return;
    try {
      const draft = {
        patUuid,
        timestamp: new Date().toISOString(),
        formData,
        calculatedScores,
        treatments,
      };
      localStorage.setItem(this.getDraftStorageKey(patUuid), JSON.stringify(draft));
    } catch {}
  }

  private clearDraftFromLocalStorage(patUuid: string): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(this.getDraftStorageKey(patUuid));
    } catch {}
  }

  private getDraftFromLocalStorage(patUuid: string): any {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(this.getDraftStorageKey(patUuid));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private preparePatientContext(pat_uuid: string): void {
    this.cancelAutosave$.next();
    const activeEnc = this.encountersService.activeEncounter();
    const activePat = this.patientsService.activePatient();
    const patientChanged =
      (this.loadedPatientUuid !== null && this.loadedPatientUuid !== pat_uuid) ||
      (!!activeEnc && activeEnc.pat_uuid !== pat_uuid) ||
      (!!activePat && activePat.pat_uuid !== pat_uuid);

    if (patientChanged) {
      this.loadPatientSub?.unsubscribe();
      this.loadPatientSub = null;
      this.loadHistorySub?.unsubscribe();
      this.loadHistorySub = null;
      this.resetStaticStages();
      this.activeStage.set(1);
      this.stickyBar()?.hydrateEncounter(null);
      this.pendingTemplateUuid.set(null);
      if (activeEnc && activeEnc.pat_uuid !== pat_uuid) {
        this.encountersService.clearActiveEncounter();
      }
    }

    this.loadedPatientUuid = pat_uuid;
  }

  private resetStaticStages(): void {
    if (this.staticRemountTimer) {
      clearTimeout(this.staticRemountTimer);
      this.staticRemountTimer = null;
    }
    (this.stage1() as Partial<EncounterStageContract> | undefined)?.reset?.();
    (this.stage2() as Partial<EncounterStageContract> | undefined)?.reset?.();
    (this.stage3() as Partial<EncounterStageContract> | undefined)?.reset?.();
    (this.stage4() as Partial<EncounterStageContract> | undefined)?.reset?.();
    (this.stage5() as Partial<EncounterStageContract> | undefined)?.reset?.();
    this.dynamicData.set({});
    this.cachedStaticStages = null;
  }

  private hydrateStaticStages(formData: Record<string, any>, treatments?: any[]): void {
    if (formData['anamnesis']) {
      this.stage1()?.hydrateData(formData['anamnesis']);
    }
    if (formData['physical_exam']) {
      this.stage2()?.hydrateData(formData['physical_exam']);
    }
    if (formData['treatment_plan']) {
      this.stage3()?.hydrateData(formData['treatment_plan'], treatments);
    } else if (treatments) {
      this.stage3()?.hydrateData({}, treatments);
    }
    if (formData['evolution']) {
      this.stage4()?.hydrateData(formData['evolution']);
    }
    if (formData['closure']) {
      this.stage5()?.hydrateData(formData['closure']);
    }
  }

  private buildCalculatedScores(
    s1: Record<string, any> | undefined,
    s2: Record<string, any> | undefined,
    s4: Record<string, any> | undefined,
    existingScores?: EncounterCalculatedScores
  ): EncounterCalculatedScores {
    const scores: EncounterCalculatedScores = existingScores ? { ...existingScores } : {};

    if (s1 !== undefined) {
      scores.iciq_score = s1['iciq']?.score ?? null;
      scores.iciq_severity = s1['iciq']?.severity ?? null;
      scores.bristol_type = s1['bristol']?.selectedType ?? null;
      scores.avg_void_24h =
        s1['diary']?.globalSummary?.avgMicturitionsPerDay ??
        s1['diary']?.totals?.avgVoidsDay ??
        null;
      scores.total_leaks_3days =
        s1['diary']?.globalSummary?.totalLeaks3Days ??
        s1['diary']?.totals?.totalLeaks ??
        null;
    }

    if (s2 !== undefined) {
      scores.oxford_grade = s2['oxfordGrade'] ?? null;
      scores.perfect_power = s2['perfect']?.power ?? null;
      scores.popq_stage = s2['prolapse']?.globalStage ?? null;
      scores.caufriez_test = s2['posture']?.caufriez ?? null;
    }

    if (s4 !== undefined) {
      scores.pgi_improvement = s4['soap']?.pgiImprovement ?? null;
    }

    return scores;
  }

  private loadPatient(pat_uuid: string): void {
    this.loadPatientSub?.unsubscribe();
    this.loadPatientSub = null;

    const current = this.patientsService.activePatient();
    if (current && current.pat_uuid === pat_uuid) {
      this.loadPatientHistory(pat_uuid);
      return;
    }

    this.isLoading.set(true);
    this.loadPatientSub = this.patientsService.getPatientById(pat_uuid).subscribe({
      next: (res) => {
        if (this.loadedPatientUuid !== pat_uuid) return;
        this.isLoading.set(false);
        const patient = res?.data;
        if (patient) {
          const activeCmp = this.companyContext.activeCompany();
          if (activeCmp && patient.cmp_uuid && patient.cmp_uuid !== activeCmp.cmp_uuid) {
            this.toast.warning('El paciente solicitado pertenece a otra sede o clínica.');
            this.router.navigate(['/admin/user/patients']);
            return;
          }

          this.patientsService.selectPatient(patient);
          this.loadPatientHistory(patient.pat_uuid);
        } else {
          this.toast.error('No se encontró el paciente solicitado.');
          this.router.navigate(['/admin/user/patients']);
        }
      },
      error: () => {
        if (this.loadedPatientUuid !== pat_uuid) return;
        this.isLoading.set(false);
        this.toast.error('Error al recuperar los datos del paciente.');
        this.router.navigate(['/admin/user/patients']);
      },
    });
  }

  refreshPatientHistorySilently(pat_uuid: string): void {
    this.loadPatientHistory(pat_uuid, { hydrate: false });
  }

  loadPatientHistory(pat_uuid: string, options: { hydrate?: boolean } = { hydrate: true }): void {
    const activeCmp = this.companyContext.activeCompany();
    if (!activeCmp?.cmp_uuid || !pat_uuid) return;

    this.loadHistorySub?.unsubscribe();
    this.loadHistorySub = null;

    const shouldHydrate = options.hydrate !== false;

    this.loadHistorySub = this.encountersService.getEncountersByPatient(pat_uuid, activeCmp.cmp_uuid).subscribe({
      next: (res) => {
        if (this.loadedPatientUuid !== pat_uuid) return;
        const history = res?.data || [];
        let active = this.encountersService.activeEncounter();

        if (active && active.pat_uuid !== pat_uuid) {
          this.encountersService.clearActiveEncounter();
          active = null;
        }

        if (!shouldHydrate) {
          if (active && active.pat_uuid === pat_uuid) {
            const refreshedActive = history.find((enc) => enc.enc_uuid === active!.enc_uuid);
            if (refreshedActive) {
              this.encountersService.selectEncounter(refreshedActive);
            }
          }
          return;
        }

        if (active && active.pat_uuid === pat_uuid) {
          const refreshedActive =
            history.find((enc) => enc.enc_uuid === active!.enc_uuid) || active;
          this.loadEncounter(refreshedActive);
        } else if (history.length > 0) {
          // Hidratar con la última consulta registrada
          this.loadEncounter(history[0]);
        } else {
          this.loadEncounter(null);
        }
      },
      error: () => {
        // No bloquear si el paciente aún no tiene historial
      },
    });
  }

  private hasNonEmptyText(value: unknown): boolean {
    return typeof value === 'string' && value.trim().length > 0;
  }

  private cloneData<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }

  private isAnamnesisComplete(data?: AnamnesisFormData | null): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    if (
      data.comorbidities &&
      Object.values(data.comorbidities).some((flag) => flag === true)
    ) {
      return true;
    }

    if (
      this.hasNonEmptyText(data.medication) ||
      this.hasNonEmptyText(data.allergies) ||
      this.hasNonEmptyText(data.otherComorbidities) ||
      this.hasNonEmptyText(data.surgeries?.detail) ||
      this.hasNonEmptyText(data.complementaryStudies?.conclusions)
    ) {
      return true;
    }

    if (data.surgeries?.hasSurgeries === true) {
      return true;
    }

    if (
      data.consentStatus === 'signed' ||
      data.consentStatus === 'digital' ||
      data.consentFileUploaded === true ||
      !!data.consent?.attachment ||
      (Array.isArray(data.complementaryStudies?.attachments) &&
        data.complementaryStudies.attachments.length > 0) ||
      this.hasNonEmptyText(data.consent?.signedDate) ||
      data.consent?.authorizesIntracavitaryPalpation === true ||
      data.consent?.authorizesElectrotherapyBiofeedback === true ||
      data.consent?.authorizesMedicalPhotography === true
    ) {
      return true;
    }

    if (data.obstetricPhase === 'preparto' || data.obstetricPhase === 'postparto') {
      return true;
    }

    if (data.obstetricHistory) {
      const obs = data.obstetricHistory;
      if (
        (obs.gestas ?? 0) > 0 ||
        (obs.partos ?? 0) > 0 ||
        (obs.cesareas ?? 0) > 0 ||
        (obs.abortos ?? 0) > 0 ||
        (obs.pesoFetalMax !== null && obs.pesoFetalMax !== undefined)
      ) {
        return true;
      }
    }

    if (
      data.prepartumDetails &&
      (this.hasNonEmptyText(data.prepartumDetails.gestationalAge) ||
        this.hasNonEmptyText(data.prepartumDetails.epiNoTraining) ||
        this.hasNonEmptyText(data.prepartumDetails.perinealMassage))
    ) {
      return true;
    }

    if (
      data.postpartumDetails &&
      (this.hasNonEmptyText(data.postpartumDetails.postpartumTime) ||
        this.hasNonEmptyText(data.postpartumDetails.perinealOrCesareanScar) ||
        this.hasNonEmptyText(data.postpartumDetails.lactationHypoestrogenism))
    ) {
      return true;
    }

    if (
      data.urologyMale &&
      (this.hasNonEmptyText(data.urologyMale.surgicalIntervention) ||
        this.hasNonEmptyText(data.urologyMale.foleyRemoval) ||
        this.hasNonEmptyText(data.urologyMale.padTest24h) ||
        this.hasNonEmptyText(data.urologyMale.nihCpsiScore))
    ) {
      return true;
    }

    if (
      data.iciq &&
      ((data.iciq.freq ?? 0) > 0 ||
        (data.iciq.vol ?? 0) > 0 ||
        (data.iciq.impact ?? 0) > 0 ||
        (data.iciq.score ?? 0) > 0 ||
        (Array.isArray(data.iciq.entries) && data.iciq.entries.length > 0))
    ) {
      return true;
    }

    if (data.bristol?.selectedType !== null && data.bristol?.selectedType !== undefined) {
      return true;
    }

    if (
      data.bowelFunction &&
      (this.hasNonEmptyText(data.bowelFunction.frequency) ||
        this.hasNonEmptyText(data.bowelFunction.straining) ||
        this.hasNonEmptyText(data.bowelFunction.analIncontinence))
    ) {
      return true;
    }

    if (
      data.sexualHistory &&
      (this.hasNonEmptyText(data.sexualHistory.activity) ||
        this.hasNonEmptyText(data.sexualHistory.dyspareuniaLocation) ||
        this.hasNonEmptyText(data.sexualHistory.swabTest) ||
        (data.sexualHistory.painEva !== null && data.sexualHistory.painEva !== undefined))
    ) {
      return true;
    }

    if (data.diary) {
      if (Array.isArray(data.diary.entries) && data.diary.entries.length > 0) {
        return true;
      }
      if (data.diary.days && typeof data.diary.days === 'object') {
        const hasAnyDayEntries = [1, 2, 3].some((day) => {
          const rows = data.diary?.days?.[day];
          return Array.isArray(rows) && rows.length > 0;
        });
        if (hasAnyDayEntries) {
          return true;
        }
      }
    }

    return false;
  }

  private isPhysicalExamComplete(data?: PhysicalExamFormData | null): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    if (
      data.posture &&
      (this.hasNonEmptyText(data.posture.evaluation) ||
        this.hasNonEmptyText(data.posture.breathing) ||
        this.hasNonEmptyText(data.posture.diastasis) ||
        this.hasNonEmptyText(data.posture.valsalva) ||
        this.hasNonEmptyText(data.posture.caufriez) ||
        this.hasNonEmptyText(data.posture.caufriezNotes))
    ) {
      return true;
    }

    if (
      data.palpation &&
      (this.hasNonEmptyText(data.palpation.restingTone) ||
        this.hasNonEmptyText(data.palpation.triggerPoints))
    ) {
      return true;
    }

    if (data.oxfordGrade !== null && data.oxfordGrade !== undefined) {
      return true;
    }

    if (
      data.perfect &&
      ((data.perfect.power !== null && data.perfect.power !== undefined) ||
        (data.perfect.endurance !== null && data.perfect.endurance !== undefined) ||
        (data.perfect.repetitions !== null && data.perfect.repetitions !== undefined) ||
        (data.perfect.fast !== null && data.perfect.fast !== undefined) ||
        this.hasNonEmptyText(data.perfect.observations) ||
        (Array.isArray(data.perfect.entries) && data.perfect.entries.length > 0))
    ) {
      return true;
    }

    if (data.prolapse?.present === true) {
      return true;
    }

    if (
      this.hasNonEmptyText(data.anatomical3d?.selectedStructure) ||
      (data.anatomical3d?.highlights &&
        typeof data.anatomical3d.highlights === 'object' &&
        Object.keys(data.anatomical3d.highlights).length > 0)
    ) {
      return true;
    }

    return false;
  }

  private isTreatmentPlanComplete(
    data?: TreatmentPlanFormData | null,
    treatments?: EncounterTreatmentPayloadItem[]
  ): boolean {
    if (Array.isArray(treatments) && treatments.length > 0) {
      return true;
    }
    if (!data || typeof data !== 'object') {
      return false;
    }

    if (
      this.hasNonEmptyText(data.workedInSession) ||
      this.hasNonEmptyText(data.nextSessionPlan) ||
      this.hasNonEmptyText(data.currentSession?.workedInSession) ||
      this.hasNonEmptyText(data.currentSession?.nextSessionPlan) ||
      this.hasNonEmptyText(data.currentSession?.patientTolerance)
    ) {
      return true;
    }

    if (Array.isArray(data.sessionLogs) && data.sessionLogs.length > 0) {
      return true;
    }

    if (Array.isArray(data.customTreatments) && data.customTreatments.length > 0) {
      return true;
    }

    if (
      data.modalities?.kinesiotherapy?.active === true ||
      data.modalities?.electrotherapy?.active === true ||
      data.modalities?.biofeedback?.active === true ||
      data.modalities?.homeCare?.active === true
    ) {
      return true;
    }

    return false;
  }

  private isEvolutionComplete(data?: EvolutionFormData | null): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    if (data.isCompleted === true) {
      return true;
    }

    if (
      data.soap &&
      (this.hasNonEmptyText(data.soap.subjective) ||
        this.hasNonEmptyText(data.soap.objective) ||
        this.hasNonEmptyText(data.soap.analysis) ||
        this.hasNonEmptyText(data.soap.plan) ||
        this.hasNonEmptyText(data.soap.pgiImprovement))
    ) {
      return true;
    }

    return false;
  }

  private isMeaningfulDynamicValue(value: unknown): boolean {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (typeof value === 'number') return !Number.isNaN(value);
    if (typeof value === 'boolean') return value === true;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return Object.keys(value).length > 0;
    return false;
  }

  private isEqualToDynamicDefault(value: unknown, defaultValue: unknown): boolean {
    if (value === defaultValue) return true;
    if (typeof value === 'string' && typeof defaultValue === 'string') {
      return value.trim() === defaultValue.trim();
    }
    if (
      value !== null &&
      defaultValue !== null &&
      typeof value === 'object' &&
      typeof defaultValue === 'object'
    ) {
      try {
        return JSON.stringify(value) === JSON.stringify(defaultValue);
      } catch {
        return false;
      }
    }
    return false;
  }

  private getDynamicStageKeys(stageIndex: number): string[] {
    const stage = this.templateStages()[stageIndex];
    if (!stage?.sections || !Array.isArray(stage.sections)) {
      return [];
    }

    const keys: string[] = [];
    for (const section of stage.sections) {
      if (section.type === 'table_dynamic' && section.id) {
        keys.push(section.id);
      }
      if (!section.fields || !Array.isArray(section.fields)) continue;
      for (const field of section.fields) {
        if (field.id) {
          keys.push(field.id);
        }
        const altKey = (field as Record<string, any>)['key'];
        if (typeof altKey === 'string' && altKey && altKey !== field.id) {
          keys.push(altKey);
        }
      }
    }

    return keys;
  }

  private isDynamicStageComplete(stageIndex: number, data: Record<string, any>): boolean {
    const stage = this.templateStages()[stageIndex];
    if (!stage?.sections || !Array.isArray(stage.sections) || !data || typeof data !== 'object') {
      return false;
    }

    for (const section of stage.sections) {
      if (section.type === 'table_dynamic' && section.id) {
        const rows = data[section.id];
        if (
          this.isMeaningfulDynamicValue(rows) &&
          !this.isEqualToDynamicDefault(rows, section.defaultRows ?? [])
        ) {
          return true;
        }
      }

      if (!section.fields || !Array.isArray(section.fields)) continue;
      for (const field of section.fields) {
        const defaultVal = this.dynamicFormService.resolveDefaultValue(field);
        const candidateKeys: string[] = [];
        if (field.id) candidateKeys.push(field.id);
        const altKey = (field as Record<string, any>)['key'];
        if (typeof altKey === 'string' && altKey && altKey !== field.id) {
          candidateKeys.push(altKey);
        }

        for (const key of candidateKeys) {
          if (!(key in data)) continue;
          const val = data[key];
          if (this.isMeaningfulDynamicValue(val) && !this.isEqualToDynamicDefault(val, defaultVal)) {
            return true;
          }
        }
      }
    }

    return false;
  }

  private findPatientBaselineStages(
    pat_uuid: string,
    excludeEncUuid?: string | null
  ): PatientBaselineStages {
    const result: PatientBaselineStages = {};
    if (!pat_uuid) {
      return result;
    }

    const patientHistory = this.encountersService
      .encounters()
      .filter(
        (enc) =>
          enc.pat_uuid === pat_uuid &&
          enc.enc_status !== 'VOID' &&
          (!excludeEncUuid || enc.enc_uuid !== excludeEncUuid)
      );

    const supportsDynamicSkip = this.totalDynamicStages() >= 3;
    const dynStage0Keys = supportsDynamicSkip ? this.getDynamicStageKeys(0) : [];
    const dynStage1Keys = supportsDynamicSkip ? this.getDynamicStageKeys(1) : [];
    const mergedDynamicFields: Record<string, any> = {};
    let foundDynStage0 = false;
    let foundDynStage1 = false;

    for (const enc of patientHistory) {
      const fd = enc.encounter_data?.encd_formdata;
      if (!fd) continue;

      if (!result.anamnesis && this.isAnamnesisComplete(fd.anamnesis)) {
        result.anamnesis = this.cloneData(fd.anamnesis!);
      }

      if (!result.physical_exam && this.isPhysicalExamComplete(fd.physical_exam)) {
        result.physical_exam = this.cloneData(fd.physical_exam!);
      }

      if (supportsDynamicSkip && fd.dynamic_fields && typeof fd.dynamic_fields === 'object') {
        const dynFields = fd.dynamic_fields;

        if (!foundDynStage0 && this.isDynamicStageComplete(0, dynFields)) {
          for (const key of dynStage0Keys) {
            if (key in dynFields) {
              mergedDynamicFields[key] = this.cloneData(dynFields[key]);
            }
          }
          foundDynStage0 = true;
        }

        if (!foundDynStage1 && this.isDynamicStageComplete(1, dynFields)) {
          for (const key of dynStage1Keys) {
            if (key in dynFields) {
              mergedDynamicFields[key] = this.cloneData(dynFields[key]);
            }
          }
          foundDynStage1 = true;
        }
      }

      if (
        result.anamnesis &&
        result.physical_exam &&
        (!supportsDynamicSkip || (foundDynStage0 && foundDynStage1))
      ) {
        break;
      }
    }

    if (Object.keys(mergedDynamicFields).length > 0) {
      result.dynamicFields = mergedDynamicFields;
    }

    return result;
  }

  private resolveStartingStage(
    formData?: EncounterFormData | null,
    pat_uuid?: string | null,
    excludeEncUuid?: string | null
  ): number {
    if (this.shouldUseStaticPelviStages()) {
      let s1Done = this.isAnamnesisComplete(formData?.anamnesis);
      let s2Done = this.isPhysicalExamComplete(formData?.physical_exam);

      if ((!s1Done || !s2Done) && pat_uuid) {
        const baseline = this.findPatientBaselineStages(pat_uuid, excludeEncUuid);
        if (!s1Done && baseline.anamnesis) s1Done = true;
        if (!s2Done && baseline.physical_exam) s2Done = true;
      }

      if (s1Done && s2Done) return 3;
      if (s1Done) return 2;
      return 1;
    }

    if (this.totalDynamicStages() >= 3) {
      const dynData = formData?.dynamic_fields || {};
      let s1Done = this.isDynamicStageComplete(0, dynData);
      let s2Done = this.isDynamicStageComplete(1, dynData);

      if ((!s1Done || !s2Done) && pat_uuid) {
        const baseline = this.findPatientBaselineStages(pat_uuid, excludeEncUuid);
        if (baseline.dynamicFields) {
          if (!s1Done && this.isDynamicStageComplete(0, baseline.dynamicFields)) s1Done = true;
          if (!s2Done && this.isDynamicStageComplete(1, baseline.dynamicFields)) s2Done = true;
        }
      }

      if (s1Done && s2Done) return 3;
      if (s1Done) return 2;
      return 1;
    }

    return 1;
  }

  loadEncounter(encounter: EncounterInterface | null): void {
    this.cancelAutosave$.next();
    if (!encounter) {
      this.pendingTemplateUuid.set(null);
      this.encountersService.clearActiveEncounter();
      this.resetStaticStages();
      this.stickyBar()?.hydrateEncounter(null);

      const activePat = this.patientsService.activePatient();
      if (activePat?.pat_uuid) {
        const localDraft = this.getDraftFromLocalStorage(activePat.pat_uuid);
        if (localDraft?.formData) {
          const fd = localDraft.formData as EncounterFormData;
          this.hydrateStaticStages(fd, localDraft.treatments);
          if (!this.shouldUseStaticPelviStages()) {
            this.cachedStaticStages = {
              anamnesis: fd.anamnesis,
              physical_exam: fd.physical_exam,
              treatment_plan: fd.treatment_plan,
              evolution: fd.evolution,
              closure: fd.closure,
              treatments: localDraft.treatments,
            };
          }
          if (fd.dynamic_fields) {
            this.dynamicData.set(fd.dynamic_fields);
          }
          if (fd.consultDate || fd.consultReason || fd.consultJob || fd.consultGoal) {
            this.stickyBar()?.hydrateEncounter({
              enc_date: fd.consultDate,
              enc_reason: fd.consultReason,
              encounter_data: { encd_formdata: fd },
            } as any);
          }
          if (fd.biologicalSex === 'femenino' || fd.biologicalSex === 'masculino') {
            this.activeSex.set(fd.biologicalSex);
          }
          this.activeStage.set(this.resolveStartingStage(fd, activePat.pat_uuid));
          this.stickyBar()?.setSavedStatus('Borrador local recuperado', 'saved');
          this.toast.info('Se recuperó el borrador local no guardado de este paciente.');
          return;
        }

        const baseline = this.findPatientBaselineStages(activePat.pat_uuid);
        if (baseline.anamnesis || baseline.physical_exam) {
          if (this.shouldUseStaticPelviStages()) {
            if (baseline.anamnesis) {
              this.stage1()?.hydrateData(baseline.anamnesis);
            }
            if (baseline.physical_exam) {
              this.stage2()?.hydrateData(baseline.physical_exam);
            }
          } else {
            this.cachedStaticStages = {
              anamnesis: baseline.anamnesis,
              physical_exam: baseline.physical_exam,
            };
          }
        }

        if (!this.shouldUseStaticPelviStages() && baseline.dynamicFields) {
          const schema = this.resolvedTemplateSchema();
          const defaults = schema ? this.dynamicFormService.initializeFlatFormData(schema) : {};
          this.dynamicData.set({ ...defaults, ...baseline.dynamicFields });
        }

        const startStage = this.resolveStartingStage(
          {
            anamnesis: baseline.anamnesis,
            physical_exam: baseline.physical_exam,
            dynamic_fields: baseline.dynamicFields,
          },
          activePat.pat_uuid
        );
        this.activeStage.set(startStage);

        const lbl = this.templatesService.activeTerminology();
        const startedVerb = lbl.treatmentGender === 'f' ? 'iniciada' : 'iniciado';

        if (startStage === 3) {
          this.toast.info(
            `${lbl.newTreatmentLabel} ${startedVerb} en Etapa 3 (Anamnesis y Examen Físico ya registrados).`
          );
        } else if (startStage === 2) {
          this.toast.info(`${lbl.newTreatmentLabel} ${startedVerb} en Etapa 2 (Anamnesis ya registrada).`);
        } else {
          this.toast.info(`${lbl.newTreatmentLabel} ${startedVerb} en blanco.`);
        }
        return;
      }

      this.activeStage.set(1);
      const lbl = this.templatesService.activeTerminology();
      const startedVerb = lbl.treatmentGender === 'f' ? 'iniciada' : 'iniciado';
      this.toast.info(`${lbl.newTreatmentLabel} ${startedVerb} en blanco.`);
      return;
    }

    this.resetStaticStages();
    this.encountersService.selectEncounter(encounter);
    this.stickyBar()?.hydrateEncounter(null);
    this.stickyBar()?.hydrateEncounter(encounter);

    const formData = encounter.encounter_data?.encd_formdata;
    if (formData) {
      this.hydrateStaticStages(formData, encounter.treatments);
      if (formData['dynamic_fields']) {
        this.dynamicData.set(formData['dynamic_fields']);
      }
      if (formData['biologicalSex'] === 'femenino' || formData['biologicalSex'] === 'masculino') {
        this.activeSex.set(formData['biologicalSex']);
      }
    } else if (encounter.treatments) {
      this.stage3()?.hydrateData({}, encounter.treatments);
    }

    const tplUuid = encounter.tpl_uuid || encounter.encounter_data?.encd_formdata?.['_meta']?.tpl_uuid;
    if (tplUuid) {
      const match = this.templatesService.templates().find((t) => t.tpl_uuid === tplUuid);
      if (match) {
        this.templatesService.selectTemplate(match);
        this.pendingTemplateUuid.set(null);
      } else {
        this.pendingTemplateUuid.set(tplUuid);
      }
    } else {
      this.pendingTemplateUuid.set(null);
    }

    const startStage = this.resolveStartingStage(formData, encounter.pat_uuid, encounter.enc_uuid);
    this.activeStage.set(startStage);

    const encLabels = this.templatesService.resolveTerminologyByUuid(tplUuid);
    this.toast.info(`${encLabels.treatmentLoadedVerb} ${encLabels.treatmentSingular} #${encounter.enc_number || 1}`);
  }

  /**
   * @description Abre el informe clínico médico incorporando en caliente los datos activos de los 4 stages.
   */
  openLiveClinicalReport(): void {
    const activeEnc = this.encountersService.activeEncounter();
    const existingFormData = activeEnc?.encounter_data?.encd_formdata || {};
    const sticky = this.stickyBar()?.getData();
    const s1 = this.stage1()?.getData() ?? this.cachedStaticStages?.anamnesis;
    const s2 = this.stage2()?.getData() ?? this.cachedStaticStages?.physical_exam;
    const s3 = this.stage3()?.getData() ?? this.cachedStaticStages?.treatment_plan;
    const s4 = this.stage4()?.getData() ?? this.cachedStaticStages?.evolution;
    const s5 = this.stage5()?.getData() ?? this.cachedStaticStages?.closure;
    const mountedTreatments = this.stage3()
      ? this.stage3()!.getTreatmentsPayload()
      : this.cachedStaticStages?.treatments;

    const rawFormData: EncounterFormData = {
      ...existingFormData,
      dynamic_fields: this.dynamicData(),
    };
    if (s1 !== undefined) rawFormData.anamnesis = s1;
    if (s2 !== undefined) rawFormData.physical_exam = s2;
    if (s3 !== undefined) rawFormData.treatment_plan = s3;
    if (s4 !== undefined) rawFormData.evolution = s4;
    if (s5 !== undefined) rawFormData.closure = s5;
    if (sticky?.['consultDate'] !== undefined) rawFormData.consultDate = sticky['consultDate'];
    if (sticky?.['consultReason'] !== undefined) rawFormData.consultReason = sticky['consultReason'];
    if (sticky?.['consultJob'] !== undefined) rawFormData.consultJob = sticky['consultJob'];
    if (sticky?.['consultGoal'] !== undefined) rawFormData.consultGoal = sticky['consultGoal'];
    if (sticky?.['sex'] !== undefined) rawFormData.biologicalSex = sticky['sex'];

    const calculatedScores = this.buildCalculatedScores(
      s1,
      s2,
      s4,
      activeEnc?.encounter_data?.encd_calculatedscores
    );

    const treatmentsSource = mountedTreatments ?? activeEnc?.treatments ?? [];
    const treatmentItems = treatmentsSource.map((t) => ({
      name: t.enctr_name,
      dosageParameters: t.enctr_dosageparameters,
      homePrescription: t.enctr_homeprescription || null,
      targetZone: t.enctr_targetzone || null,
    }));

    this.clinicalReportService.openReport(null, {
      formData: rawFormData,
      calculatedScores,
      treatments: treatmentItems,
    });
  }

  saveConsultation(isCompleted: boolean = false, isSilent: boolean = false): void {
    if (this.isSaving()) return;
    this.cancelAutosave$.next();

    const activeCmp = this.companyContext.activeCompany();
    const activePat = this.patientsService.activePatient();
    const currentUser = this.authService.currentUser();

    if (!activeCmp?.cmp_uuid) {
      if (!isSilent) this.toast.error('No hay una clínica seleccionada.');
      return;
    }
    if (!activePat?.pat_uuid) {
      if (!isSilent) this.toast.error('No hay un paciente activo seleccionado.');
      return;
    }

    const activeEnc = this.encountersService.activeEncounter();

    // Regla de inmutabilidad: no permitir editar consultas firmadas
    if (activeEnc?.enc_status === 'SIGNED_LOCKED') {
      if (!isSilent) {
        const lbl = this.templatesService.activeTerminology();
        const demonstrative = lbl.treatmentGender === 'f' ? 'Esta' : 'Este';
        const lockedVerb = lbl.treatmentGender === 'f' ? 'bloqueada' : 'bloqueado';
        this.toast.warning(
          `${demonstrative} ${lbl.treatmentSingularLower} ya fue ${lbl.treatmentSignedVerb} y ${lockedVerb}; no admite modificaciones posteriores.`
        );
      }
      return;
    }

    if (isSilent) {
      this.stickyBar()?.setSavedStatus('Guardando borrador...', 'saving');
    }

    const sticky = this.stickyBar()?.getData();
    const s1 = this.stage1()?.getData() ?? this.cachedStaticStages?.anamnesis;
    const s2 = this.stage2()?.getData() ?? this.cachedStaticStages?.physical_exam;
    const s3 = this.stage3()?.getData() ?? this.cachedStaticStages?.treatment_plan;
    const s4 = this.stage4()?.getData() ?? this.cachedStaticStages?.evolution;
    const s5 = this.stage5()?.getData() ?? this.cachedStaticStages?.closure;
    const mountedTreatments = this.stage3()
      ? this.stage3()!.getTreatmentsPayload()
      : this.cachedStaticStages?.treatments;

    const formData: EncounterFormData = {
      dynamic_fields: this.dynamicData(),
    };
    if (s1 !== undefined) formData.anamnesis = s1;
    if (s2 !== undefined) formData.physical_exam = s2;
    if (s3 !== undefined) formData.treatment_plan = s3;
    if (s4 !== undefined) formData.evolution = s4;
    if (s5 !== undefined) {
      formData.closure =
        isCompleted && s5.outcome && !s5.closedAt
          ? { ...s5, closedAt: new Date().toISOString() }
          : s5;
    }
    if (sticky?.['consultDate'] !== undefined) formData.consultDate = sticky['consultDate'];
    if (sticky?.['consultReason'] !== undefined) formData.consultReason = sticky['consultReason'];
    if (sticky?.['consultJob'] !== undefined) formData.consultJob = sticky['consultJob'];
    if (sticky?.['consultGoal'] !== undefined) formData.consultGoal = sticky['consultGoal'];
    if (sticky?.['sex'] !== undefined) formData.biologicalSex = sticky['sex'];

    const calculatedScores = this.buildCalculatedScores(
      s1,
      s2,
      s4,
      activeEnc?.encounter_data?.encd_calculatedscores
    );

    const draftFormData: EncounterFormData = {
      ...(activeEnc?.encounter_data?.encd_formdata || {}),
      ...formData,
    };
    const draftTreatments =
      mountedTreatments ?? this.cachedStaticStages?.treatments ?? activeEnc?.treatments ?? [];

    // Cachear en localStorage como red de seguridad
    if (isCompleted) {
      this.clearDraftFromLocalStorage(activePat.pat_uuid);
    } else {
      this.saveDraftToLocalStorage(activePat.pat_uuid, draftFormData, calculatedScores, draftTreatments);
    }

    const activeTpl = this.templatesService.activeTemplate();
    const templateMeta: EncounterTemplateMeta = {
      tpl_uuid: activeTpl?.tpl_uuid || '',
      tpl_code: activeTpl?.tpl_code || 'PELVI_EVAL',
      tpl_name: activeTpl?.tpl_name || 'Evaluación de Piso Pélvico',
      tpl_version: activeTpl?.tpl_version || '1.0.0',
      captured_at: new Date().toISOString(),
    };

    // BIFURCACIÓN: Actualización si ya existe la sesión y está IN_PROGRESS
    if (activeEnc?.enc_uuid && activeEnc.enc_status === 'IN_PROGRESS') {
      const existingFormData = activeEnc.encounter_data?.encd_formdata || {};
      const mergedFormData: EncounterFormData = {
        ...existingFormData,
        ...formData,
        _meta: existingFormData['_meta'] || templateMeta,
      };

      const updatePayload: UpdateEncounterPayload = {
        enc_status: isCompleted ? 'SIGNED_LOCKED' : 'IN_PROGRESS',
        enc_reason: sticky?.['consultReason'] || null,
        enc_signedat: isCompleted ? new Date().toISOString() : undefined,
        enc_signedby: isCompleted ? currentUser?.usr_uuid : undefined,
        form_data: mergedFormData,
        calculated_scores: calculatedScores,
      };
      if (s5?.outcome === 'treatment_completed') {
        updatePayload.enc_type = 'DISCHARGE';
      }
      if (sticky?.['consultDate']) {
        updatePayload.enc_date = sticky['consultDate'];
      }
      if (mountedTreatments !== undefined) {
        updatePayload.treatments = mountedTreatments;
      }

      this.encountersService.updateEncounter(activeEnc.enc_uuid, activeCmp.cmp_uuid, updatePayload).subscribe({
        next: (res) => {
          if (this.loadedPatientUuid !== activePat.pat_uuid) return;
          if (res?.data) {
            this.encountersService.selectEncounter(res.data);
          } else if (isCompleted) {
            this.encountersService.selectEncounter({
              ...activeEnc,
              enc_status: 'SIGNED_LOCKED',
              enc_signedat: updatePayload.enc_signedat ?? new Date().toISOString(),
              enc_signedby: updatePayload.enc_signedby ?? currentUser?.usr_uuid ?? null,
            });
          }

          const enc = res?.data || this.encountersService.activeEncounter();
          const lbl = this.templatesService.activeTerminology();
          const treatmentLabel = enc?.enc_number ? `${lbl.treatmentSingular} #${enc.enc_number}` : lbl.treatmentSingular;
          const lockedVerb = lbl.treatmentGender === 'f' ? 'bloqueada' : 'bloqueado';
          const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          if (isCompleted) {
            this.stickyBar()?.setSavedStatus(`${lbl.treatmentSingular} ${lbl.treatmentSignedVerb}`, 'saved');
            this.toast.success(`¡${treatmentLabel} ${lbl.treatmentSignedVerb} y ${lockedVerb} con éxito!`);
          } else if (isSilent) {
            this.stickyBar()?.setSavedStatus(`Borrador al día (${nowTime})`, 'saved');
          } else {
            this.stickyBar()?.setSavedStatus(`${treatmentLabel} ${lbl.treatmentUpdatedVerb}`, 'saved');
            this.toast.success(`¡${treatmentLabel} ${lbl.treatmentUpdatedVerb} correctamente!`);
          }

          if (activePat.pat_uuid) {
            this.refreshPatientHistorySilently(activePat.pat_uuid);
            if (isCompleted && activePat.pat_active !== false) {
              this.patientsService.setPatientActive(activePat.pat_uuid, false).subscribe({ error: () => {} });
            }
          }
        },
        error: (err) => {
          if (isSilent) {
            this.stickyBar()?.setSavedStatus('Guardado en caché local', 'offline');
          } else {
            this.stickyBar()?.setSavedStatus('Error al actualizar', 'idle');
            const lbl = this.templatesService.activeTerminology();
            const msg = err?.error?.message || err?.message || `Error al actualizar ${lbl.treatmentArticleDef} ${lbl.treatmentSingularLower}.`;
            this.toast.error(msg);
          }
        },
      });
      return;
    }

    // CREACIÓN de nueva sesión en blanco
    const existingOpenSession = this.encountersService.openSession();
    if (existingOpenSession && existingOpenSession.enc_uuid !== activeEnc?.enc_uuid) {
      if (!isSilent) {
        const openLabels = this.templatesService.resolveTerminologyByUuid(existingOpenSession.tpl_uuid);
        const openAdj = openLabels.treatmentGender === 'f' ? 'abierta' : 'abierto';
        const multAdj = openLabels.treatmentGender === 'f' ? 'simultáneas' : 'simultáneos';
        this.toast.warning(
          `El paciente ya tiene ${openLabels.treatmentArticleDef} ${openLabels.treatmentSingular} #${existingOpenSession.enc_number} en curso. No se pueden abrir múltiples ${openLabels.treatmentPluralLower} ${multAdj}; se cargó ${openLabels.treatmentArticleDef} ${openLabels.treatmentSingularLower} ${openAdj}.`
        );
      }
      this.loadEncounter(existingOpenSession);
      return;
    }

    const initialFormData: EncounterFormData = {
      ...formData,
      _meta: templateMeta,
    };

    const payload: CreateEncounterPayload = {
      cmp_uuid: activeCmp.cmp_uuid,
      pat_uuid: activePat.pat_uuid,
      usr_uuid_practitioner: currentUser?.usr_uuid,
      tpl_uuid: activeTpl?.tpl_uuid || null,
      enc_type: s5?.outcome === 'treatment_completed' ? 'DISCHARGE' : 'CONSULTATION',
      enc_status: isCompleted ? 'SIGNED_LOCKED' : 'IN_PROGRESS',
      enc_date: sticky?.['consultDate'] || new Date().toISOString(),
      enc_reason: sticky?.['consultReason'] || null,
      form_data: initialFormData,
      calculated_scores: calculatedScores,
      treatments: mountedTreatments ?? [],
    };

    this.encountersService.saveEncounter(payload).subscribe({
      next: (res) => {
        if (this.loadedPatientUuid !== activePat.pat_uuid) return;
        if (res?.data) {
          this.encountersService.selectEncounter(res.data);
        }
        const enc = res?.data || this.encountersService.activeEncounter();
        const lbl = this.templatesService.activeTerminology();
        const treatmentLabel = enc?.enc_number ? `${lbl.treatmentSingular} #${enc.enc_number}` : lbl.treatmentSingular;
        const finishedVerb = lbl.treatmentGender === 'f' ? 'finalizada' : 'finalizado';
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (isCompleted) {
          this.stickyBar()?.setSavedStatus(`${lbl.treatmentSingular} ${lbl.treatmentSignedVerb}`, 'saved');
          this.toast.success(`¡${treatmentLabel} ${finishedVerb} y ${lbl.treatmentSignedVerb} con éxito!`);
        } else if (isSilent) {
          this.stickyBar()?.setSavedStatus(`Borrador al día (${nowTime})`, 'saved');
        } else {
          this.stickyBar()?.setSavedStatus(`${treatmentLabel} ${lbl.treatmentSavedVerb}`, 'saved');
          this.toast.success(`¡${treatmentLabel} ${lbl.treatmentSavedVerb} correctamente!`);
        }

        if (activePat.pat_uuid) {
          this.refreshPatientHistorySilently(activePat.pat_uuid);
          if (isCompleted && activePat.pat_active !== false) {
            this.patientsService.setPatientActive(activePat.pat_uuid, false).subscribe({ error: () => {} });
          } else if (!isCompleted && activePat.pat_active === false) {
            this.patientsService.setPatientActive(activePat.pat_uuid, true).subscribe({ error: () => {} });
          }
        }
      },
      error: (err) => {
        if (isSilent) {
          this.stickyBar()?.setSavedStatus('Guardado en caché local', 'offline');
        } else {
          this.stickyBar()?.setSavedStatus('Error al guardar', 'idle');
          const lbl = this.templatesService.activeTerminology();
          const msg = err?.error?.message || err?.message || `Error al guardar ${lbl.treatmentArticleDef} ${lbl.treatmentSingularLower}.`;
          this.toast.error(msg);
        }
      },
    });
  }

  refreshClosureAudit(): void {
    const activeEnc = this.encountersService.activeEncounter();
    const sticky = this.stickyBar()?.getData();
    const s1 = this.stage1()?.getData() ?? this.cachedStaticStages?.anamnesis;
    const s2 = this.stage2()?.getData() ?? this.cachedStaticStages?.physical_exam;
    const s3 = this.stage3()?.getData() ?? this.cachedStaticStages?.treatment_plan;
    const s4 = this.stage4()?.getData() ?? this.cachedStaticStages?.evolution;
    const s5 = this.stage5()?.getData() ?? this.cachedStaticStages?.closure;
    const treatments =
      (this.stage3() ? this.stage3()!.getTreatmentsPayload() : this.cachedStaticStages?.treatments) ??
      activeEnc?.treatments ??
      [];

    const activePat = this.patientsService.activePatient();
    const currentUser = this.authService.currentUser();

    this.preSignAuditService.runAudit({
      patient: activePat,
      practitioner: currentUser,
      consultReason: sticky?.['consultReason'],
      consultDate: sticky?.['consultDate'],
      treatments,
      s1Data: s1,
      s2Data: s2,
      s3Data: s3,
      s4Data: s4,
      s5Data: s5,
      dynamicData: this.dynamicData(),
      isDynamicEngine: !this.shouldUseStaticPelviStages(),
    });
  }

  confirmSignFromClosureStage(): void {
    const activeEnc = this.encountersService.activeEncounter();
    const lbl = this.templatesService.activeTerminology();
    if (!activeEnc?.enc_uuid) {
      const ofArticle = lbl.treatmentGender === 'f' ? 'de la' : 'del';
      const pronoun = lbl.treatmentGender === 'f' ? 'la' : 'lo';
      this.toast.warning(
        `Primero debe guardar el borrador ${ofArticle} ${lbl.treatmentSingularLower} antes de poder firmar${pronoun}.`
      );
      return;
    }
    if (activeEnc.enc_status === 'SIGNED_LOCKED') {
      const capArticle = lbl.treatmentArticleDef.charAt(0).toUpperCase() + lbl.treatmentArticleDef.slice(1);
      this.toast.info(`${capArticle} ${lbl.treatmentSingularLower} ya se encuentra ${lbl.treatmentSignedVerb}.`);
      return;
    }

    this.refreshClosureAudit();
    if (!this.preSignAuditService.auditReport()?.canSign) {
      this.toast.warning(
        'Existen requisitos obligatorios pendientes en la auditoría pre-firma. Complételos antes de firmar.'
      );
      return;
    }

    this.saveConsultation(true);
  }
}

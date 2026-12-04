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
  ClosureFormData,
  CreateEncounterPayload,
  EncounterCalculatedScores,
  EncounterFormData,
  EncounterInterface,
  EncounterStageContract,
  EncounterTemplateMeta,
  EncounterTreatmentPayloadItem,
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
  anamnesis?: Record<string, any>;
  physical_exam?: Record<string, any>;
  treatment_plan?: Record<string, any>;
  evolution?: Record<string, any>;
  closure?: ClosureFormData;
  treatments?: EncounterTreatmentPayloadItem[];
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
          this.toast.info('Seleccioná un paciente para iniciar la consulta clínica.');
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
          const fd = localDraft.formData;
          this.hydrateStaticStages(fd, localDraft.treatments);
          if (!this.shouldUseStaticPelviStages()) {
            this.cachedStaticStages = {
              anamnesis: fd['anamnesis'],
              physical_exam: fd['physical_exam'],
              treatment_plan: fd['treatment_plan'],
              evolution: fd['evolution'],
              closure: fd['closure'],
              treatments: localDraft.treatments,
            };
          }
          if (fd['dynamic_fields']) {
            this.dynamicData.set(fd['dynamic_fields']);
          }
          if (fd['consultDate'] || fd['consultReason'] || fd['consultJob'] || fd['consultGoal']) {
            this.stickyBar()?.hydrateEncounter({
              enc_date: fd['consultDate'],
              enc_reason: fd['consultReason'],
              encounter_data: { encd_formdata: fd },
            } as any);
          }
          if (fd['biologicalSex'] === 'femenino' || fd['biologicalSex'] === 'masculino') {
            this.activeSex.set(fd['biologicalSex']);
          }
          this.stickyBar()?.setSavedStatus('Borrador local recuperado', 'saved');
          this.toast.info('Se recuperó el borrador local no guardado de este paciente.');
          return;
        }
      }

      this.toast.info('Nueva sesión clínica iniciada en blanco.');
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

    this.toast.info(`Cargada Sesión #${encounter.enc_number || 1}`);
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
        this.toast.warning('Esta consulta ya fue firmada y bloqueada; no admite modificaciones posteriores.');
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
          const sessionLabel = enc?.enc_number ? `Sesión #${enc.enc_number}` : 'Consulta';
          const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

          if (isCompleted) {
            this.stickyBar()?.setSavedStatus('Consulta firmada', 'saved');
            this.toast.success(`¡${sessionLabel} firmada y bloqueada con éxito!`);
          } else if (isSilent) {
            this.stickyBar()?.setSavedStatus(`Borrador al día (${nowTime})`, 'saved');
          } else {
            this.stickyBar()?.setSavedStatus(`${sessionLabel} actualizada`, 'saved');
            this.toast.success(`¡${sessionLabel} actualizada correctamente!`);
          }

          if (activePat.pat_uuid) {
            this.refreshPatientHistorySilently(activePat.pat_uuid);
          }
        },
        error: (err) => {
          if (isSilent) {
            this.stickyBar()?.setSavedStatus('Guardado en caché local', 'offline');
          } else {
            this.stickyBar()?.setSavedStatus('Error al actualizar', 'idle');
            const msg = err?.error?.message || err?.message || 'Error al actualizar la consulta.';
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
        this.toast.warning(
          `El paciente ya tiene la Sesión #${existingOpenSession.enc_number} en curso. No se pueden abrir múltiples sesiones simultáneas; se cargó la sesión abierta.`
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
        const sessionLabel = enc?.enc_number ? `Sesión #${enc.enc_number}` : 'Consulta';
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (isCompleted) {
          this.stickyBar()?.setSavedStatus('Consulta firmada', 'saved');
          this.toast.success(`¡${sessionLabel} finalizada y firmada con éxito!`);
        } else if (isSilent) {
          this.stickyBar()?.setSavedStatus(`Borrador al día (${nowTime})`, 'saved');
        } else {
          this.stickyBar()?.setSavedStatus(`${sessionLabel} guardada`, 'saved');
          this.toast.success(`¡${sessionLabel} guardada correctamente!`);
        }

        if (activePat.pat_uuid) {
          this.refreshPatientHistorySilently(activePat.pat_uuid);
        }
      },
      error: (err) => {
        if (isSilent) {
          this.stickyBar()?.setSavedStatus('Guardado en caché local', 'offline');
        } else {
          this.stickyBar()?.setSavedStatus('Error al guardar', 'idle');
          const msg = err?.error?.message || err?.message || 'Error al guardar la consulta.';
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
    if (!activeEnc?.enc_uuid) {
      this.toast.warning('Primero debe guardar el borrador de la consulta antes de poder firmarla.');
      return;
    }
    if (activeEnc.enc_status === 'SIGNED_LOCKED') {
      this.toast.info('La consulta ya se encuentra firmada.');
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

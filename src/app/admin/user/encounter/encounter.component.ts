import { Component, HostListener, OnDestroy, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, filter } from 'rxjs/operators';
import { BiologicalSex, PatientStickyBarComponent } from '../patient-sticky-bar/patient-sticky-bar.component';
import { StageBarComponent, StageItem } from '../stage-bar/stage-bar.component';
import { Stage1AnamnesisComponent } from '../stages/stage-1-anamnesis/stage-1-anamnesis.component';
import { Stage2PhysicalExamComponent } from '../stages/stage-2-physical-exam/stage-2-physical-exam.component';
import { Stage3TreatmentPlanComponent } from '../stages/stage-3-treatment-plan/stage-3-treatment-plan.component';
import { Stage4EvolutionComponent } from '../stages/stage-4-evolution/stage-4-evolution.component';
import { PatientsService } from '@services/patients.service';
import { CompanyContextService } from '@services/company-context.service';
import { AuthService } from '@services/auth.service';
import { EncountersService } from '@services/encounters.service';
import { TemplatesService } from '@services/templates.service';
import { DynamicFormService } from '@services/dynamic-form.service';
import { ToastService } from '@services/toast.service';
import {
  CreateEncounterPayload,
  EncounterInterface,
  EncounterTemplateMeta,
  UpdateEncounterPayload,
} from '@interfaces/encounter';
import { DynamicStageSchema, DynamicTemplateSchema } from '@interfaces/dynamic-form';
import { DynamicFormComponent } from '@components/dynamic-form';
import { ClinicalReportModalComponent } from '@components/clinical-report-modal';
import { ClinicalReportService } from '@services/clinical-report.service';
import { SessionComparisonModalComponent } from '@components/session-comparison-modal';
import { SessionComparisonService } from '@services/session-comparison.service';
import { PreSignModalComponent } from '@components/pre-sign-modal';
import { PreSignAuditService } from '@services/pre-sign-audit.service';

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
    DynamicFormComponent,
    ClinicalReportModalComponent,
    SessionComparisonModalComponent,
    PreSignModalComponent,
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
  private autosaveSub: Subscription | null = null;
  private preSignSub: Subscription | null = null;

  readonly stickyBar = viewChild<PatientStickyBarComponent>('stickyBar');
  readonly stage1 = viewChild<Stage1AnamnesisComponent>('stage1');
  readonly stage2 = viewChild<Stage2PhysicalExamComponent>('stage2');
  readonly stage3 = viewChild<Stage3TreatmentPlanComponent>('stage3');
  readonly stage4 = viewChild<Stage4EvolutionComponent>('stage4');

  readonly activeStage = signal<number>(1);
  readonly activeSex = signal<BiologicalSex>('femenino');
  readonly isLoading = signal<boolean>(false);
  readonly isSaving = this.encountersService.isSaving;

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

  readonly currentDynamicStage = computed<DynamicStageSchema | null>(() => {
    const stages = this.templateStages();
    const index = this.activeStage() - 1;
    return stages[index] || null;
  });

  readonly stageBarItems = computed<StageItem[]>(() => {
    if (this.shouldUseStaticPelviStages()) {
      return [];
    }
    return this.templateStages().map((st: DynamicStageSchema, i: number) => ({
      id: i + 1,
      tag: `Etapa ${i + 1}`,
      label: st.title,
    }));
  });

  toggleEngineMode(): void {
    const nextMode = this.renderEngineMode() === 'legacy_static' ? 'dynamic' : 'legacy_static';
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
  }

  ngOnInit(): void {
    // Configuración del flujo de autoguardado con debounce de 3 segundos
    this.autosaveSub = this.autosaveTrigger$
      .pipe(
        debounceTime(3000),
        filter(() => !this.isLocked() && !this.isSaving())
      )
      .subscribe(() => {
        this.saveConsultation(false, true);
      });

    // Suscripción a la confirmación de firma y cierre legal desde el modal de auditoría
    this.preSignSub = this.preSignAuditService.onConfirmedSignature$.subscribe(() => {
      this.saveConsultation(true);
    });

    this.route.paramMap.subscribe((params) => {
      const pat_uuid = params.get('pat_uuid');
      if (pat_uuid) {
        this.loadPatient(pat_uuid);
      } else {
        const current = this.patientsService.activePatient();
        if (current) {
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
    this.autosaveSub?.unsubscribe();
    this.preSignSub?.unsubscribe();
  }

  @HostListener('input')
  onUserTyping(): void {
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

  private loadPatient(pat_uuid: string): void {
    const current = this.patientsService.activePatient();
    if (current && current.pat_uuid === pat_uuid) {
      this.loadPatientHistory(pat_uuid);
      return;
    }

    this.isLoading.set(true);
    this.patientsService.getPatientById(pat_uuid).subscribe({
      next: (res) => {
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
        this.isLoading.set(false);
        this.toast.error('Error al recuperar los datos del paciente.');
        this.router.navigate(['/admin/user/patients']);
      },
    });
  }

  loadPatientHistory(pat_uuid: string): void {
    const activeCmp = this.companyContext.activeCompany();
    if (!activeCmp?.cmp_uuid || !pat_uuid) return;

    this.encountersService.getEncountersByPatient(pat_uuid, activeCmp.cmp_uuid).subscribe({
      next: (res) => {
        const history = res?.data || [];
        const active = this.encountersService.activeEncounter();
        if (active) {
          this.loadEncounter(active);
        } else if (history.length > 0) {
          // Hidratar con la última consulta registrada
          this.loadEncounter(history[0]);
        }
      },
      error: () => {
        // No bloquear si el paciente aún no tiene historial
      },
    });
  }

  loadEncounter(encounter: EncounterInterface | null): void {
    if (!encounter) {
      this.encountersService.clearActiveEncounter();
      this.stickyBar()?.hydrateEncounter(null);

      const activePat = this.patientsService.activePatient();
      if (activePat?.pat_uuid) {
        const localDraft = this.getDraftFromLocalStorage(activePat.pat_uuid);
        if (localDraft?.formData) {
          const fd = localDraft.formData;
          if (fd['anamnesis']) this.stage1()?.hydrateData(fd['anamnesis']);
          if (fd['physical_exam']) this.stage2()?.hydrateData(fd['physical_exam']);
          if (fd['treatment_plan']) this.stage3()?.hydrateData(fd['treatment_plan'], localDraft.treatments);
          if (fd['evolution']) this.stage4()?.hydrateData(fd['evolution']);
          if (fd['dynamic_fields']) this.dynamicData.set(fd['dynamic_fields']);
          if (fd['consultReason'] || fd['consultJob'] || fd['consultGoal']) {
            this.stickyBar()?.hydrateEncounter({
              enc_reason: fd['consultReason'],
              encounter_data: { encd_formdata: fd },
            } as any);
          }
          this.stickyBar()?.setSavedStatus('Borrador local recuperado', 'saved');
          this.toast.info('Se recuperó el borrador local no guardado de este paciente.');
          return;
        }
      }

      this.toast.info('Nueva sesión clínica iniciada en blanco.');
      return;
    }

    this.encountersService.selectEncounter(encounter);
    this.stickyBar()?.hydrateEncounter(encounter);

    const formData = encounter.encounter_data?.encd_formdata;
    if (formData) {
      if (formData['anamnesis']) {
        this.stage1()?.hydrateData(formData['anamnesis']);
      }
      if (formData['physical_exam']) {
        this.stage2()?.hydrateData(formData['physical_exam']);
      }
      if (formData['treatment_plan']) {
        this.stage3()?.hydrateData(formData['treatment_plan'], encounter.treatments);
      }
      if (formData['evolution']) {
        this.stage4()?.hydrateData(formData['evolution']);
      }
      if (formData['dynamic_fields']) {
        this.dynamicData.set(formData['dynamic_fields']);
      }
    } else if (encounter.treatments) {
      this.stage3()?.hydrateData({}, encounter.treatments);
    }

    const tplUuid = encounter.tpl_uuid || encounter.encounter_data?.encd_formdata?.['_meta']?.tpl_uuid;
    if (tplUuid) {
      const match = this.templatesService.templates().find((t) => t.tpl_uuid === tplUuid);
      if (match) {
        this.templatesService.selectTemplate(match);
      }
    }

    this.toast.info(`Cargada Sesión #${encounter.enc_number || 1}`);
  }

  /**
   * @description Abre el informe clínico médico incorporando en caliente los datos activos de los 4 stages.
   */
  openLiveClinicalReport(): void {
    const sticky = this.stickyBar()?.getData();
    const s1 = this.stage1()?.getData();
    const s2 = this.stage2()?.getData();
    const s3 = this.stage3()?.getData();
    const s4 = this.stage4()?.getData();
    const treatments = this.stage3()?.getTreatmentsPayload() || [];

    const rawFormData = {
      anamnesis: s1,
      physical_exam: s2,
      treatment_plan: s3,
      evolution: s4,
      dynamic_fields: this.dynamicData(),
      consultReason: sticky?.['consultReason'],
      consultJob: sticky?.['consultJob'],
      consultGoal: sticky?.['consultGoal'],
    };

    const calculatedScores = {
      iciq_score: s1?.['iciq']?.score ?? null,
      iciq_severity: s1?.['iciq']?.severity ?? null,
      oxford_grade: s2?.['oxfordGrade'] ?? null,
      perfect_power: s2?.['perfect']?.power ?? null,
      bristol_type: s1?.['bristol']?.selectedType ?? null,
      popq_stage: s2?.['prolapse']?.globalStage ?? null,
      caufriez_test: s2?.['posture']?.caufriez ?? null,
      avg_void_24h: s1?.['diary']?.totals?.avgVoidsDay ?? null,
      total_leaks_3days: s1?.['diary']?.totals?.totalLeaks ?? null,
      pgi_improvement: s4?.['soap']?.pgiImprovement ?? null,
    };

    const treatmentItems = treatments.map((t) => ({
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
    const s1 = this.stage1()?.getData();
    const s2 = this.stage2()?.getData();
    const s3 = this.stage3()?.getData();
    const s4 = this.stage4()?.getData();
    const treatments = this.stage3()?.getTreatmentsPayload() || [];

    const formData = {
      anamnesis: s1,
      physical_exam: s2,
      treatment_plan: s3,
      evolution: s4,
      dynamic_fields: this.dynamicData(),
      consultReason: sticky?.['consultReason'],
      consultJob: sticky?.['consultJob'],
      consultGoal: sticky?.['consultGoal'],
    };

    const calculatedScores = {
      iciq_score: s1?.['iciq']?.score ?? null,
      iciq_severity: s1?.['iciq']?.severity ?? null,
      oxford_grade: s2?.['oxfordGrade'] ?? null,
      perfect_power: s2?.['perfect']?.power ?? null,
      bristol_type: s1?.['bristol']?.selectedType ?? null,
      popq_stage: s2?.['prolapse']?.globalStage ?? null,
      caufriez_test: s2?.['posture']?.caufriez ?? null,
      avg_void_24h: s1?.['diary']?.totals?.avgVoidsDay ?? null,
      total_leaks_3days: s1?.['diary']?.totals?.totalLeaks ?? null,
      pgi_improvement: s4?.['soap']?.pgiImprovement ?? null,
    };

    // Cachear en localStorage como red de seguridad
    if (isCompleted) {
      this.clearDraftFromLocalStorage(activePat.pat_uuid);
    } else {
      this.saveDraftToLocalStorage(activePat.pat_uuid, formData, calculatedScores, treatments);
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
      const mergedFormData = {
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
        treatments,
      };

      this.encountersService.updateEncounter(activeEnc.enc_uuid, activeCmp.cmp_uuid, updatePayload).subscribe({
        next: (res) => {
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
            this.loadPatientHistory(activePat.pat_uuid);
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

    const initialFormData = {
      ...formData,
      _meta: templateMeta,
    };

    const payload: CreateEncounterPayload = {
      cmp_uuid: activeCmp.cmp_uuid,
      pat_uuid: activePat.pat_uuid,
      usr_uuid_practitioner: currentUser?.usr_uuid,
      tpl_uuid: activeTpl?.tpl_uuid || null,
      enc_type: 'CONSULTATION',
      enc_status: isCompleted ? 'SIGNED_LOCKED' : 'IN_PROGRESS',
      enc_date: sticky?.['consultDate'] || new Date().toISOString(),
      enc_reason: sticky?.['consultReason'] || null,
      form_data: initialFormData,
      calculated_scores: calculatedScores,
      treatments,
    };

    this.encountersService.saveEncounter(payload).subscribe({
      next: () => {
        const enc = this.encountersService.activeEncounter();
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
          this.loadPatientHistory(activePat.pat_uuid);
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

  signConsultation(): void {
    const activeEnc = this.encountersService.activeEncounter();
    if (!activeEnc?.enc_uuid) {
      this.toast.warning('Primero debés guardar la consulta antes de poder firmarla.');
      return;
    }
    if (activeEnc.enc_status === 'SIGNED_LOCKED') {
      this.toast.info('La consulta ya se encuentra firmada.');
      return;
    }

    const sticky = this.stickyBar()?.getData();
    const s1 = this.stage1()?.getData();
    const s2 = this.stage2()?.getData();
    const s3 = this.stage3()?.getData();
    const s4 = this.stage4()?.getData();
    const treatments = this.stage3()?.getTreatmentsPayload() || [];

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
      dynamicData: this.dynamicData(),
      isDynamicEngine: this.renderEngineMode() === 'dynamic',
    });

    this.preSignAuditService.openPreSignModal();
  }
}

import { Component, HostListener, computed, effect, inject, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ToastService } from '@services/toast.service';
import { PatientsService } from '@services/patients.service';
import { AuthService } from '@services/auth.service';
import { EncountersService } from '@services/encounters.service';
import { TemplatesService } from '@services/templates.service';
import { EncounterInterface, StickyBarEncounterData } from '@interfaces/encounter';
import { ResolvedEncounterLabels } from '@interfaces/dynamic-form';
import { SessionComparisonService } from '@services/session-comparison.service';

export type BiologicalSex = 'femenino' | 'masculino';
export type AutosaveVisualState = 'idle' | 'typing' | 'saving' | 'saved' | 'offline';

function getTodayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

function normalizeIsoDate(value: Date | string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    return trimmed.split('T')[0];
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString().split('T')[0];
}

@Component({
  selector: 'app-patient-sticky-bar',
  imports: [DatePipe],
  templateUrl: './patient-sticky-bar.component.html',
  styleUrl: './patient-sticky-bar.component.scss',
})
export class PatientStickyBarComponent {
  private readonly toast = inject(ToastService);
  private readonly patientsService = inject(PatientsService, { optional: true });
  private readonly authService = inject(AuthService, { optional: true });
  readonly encountersService = inject(EncountersService);
  readonly templatesService = inject(TemplatesService);
  readonly sessionComparisonService = inject(SessionComparisonService);

  private lastPatientUuid: string | null = null;

  readonly sex = signal<BiologicalSex>('femenino');
  readonly sexChange = output<BiologicalSex>();
  readonly sessionSelect = output<EncounterInterface | null>();
  readonly onSave = output<void>();
  readonly onPrint = output<void>();
  readonly onCompare = output<void>();
  readonly onDraftChange = output<void>();

  readonly canCompare = computed(() => {
    const history = this.encountersService.patientHistory();
    const active = this.encountersService.activeEncounter();
    return history.length >= 2 || (active?.enc_number ?? 1) > 1;
  });

  readonly isSessionDropdownOpen = signal<boolean>(false);
  readonly isLocked = computed(() => this.encountersService.activeEncounter()?.enc_status === 'SIGNED_LOCKED');
  readonly isSaving = this.encountersService.isSaving;
  readonly hasActiveSession = computed(() => !!this.encountersService.activeEncounter()?.enc_uuid);
  readonly labels = this.templatesService.activeTerminology;
  readonly activeTemplateName = computed(() => this.templatesService.activeTemplate()?.tpl_name || 'Evaluación Piso Pélvico');
  readonly activeTemplateVersion = computed(() => this.templatesService.activeTemplate()?.tpl_version || '1.0.0');
  readonly activeTemplateCode = computed(() => this.templatesService.activeTemplate()?.tpl_code || 'PELVI_EVAL');

  readonly patientName = signal<string>('');
  readonly age = signal<number | null>(null);
  readonly historyNumber = signal<string>('-');
  readonly dni = signal<string>('-');
  readonly healthInsurance = signal<string>('Particular');
  readonly professional = signal<string>('Lic. Profesional');
  readonly consultDate = signal<string>(getTodayIsoDate());

  readonly consultReason = signal<string>('');
  readonly consultJob = signal<string>('');
  readonly consultGoal = signal<string>('');

  readonly isCompact = signal<boolean>(false);
  readonly isManuallyExpanded = signal<boolean>(false);
  readonly autosaveState = signal<AutosaveVisualState>('idle');
  readonly autosaveStatus = signal<string>('Autoguardado activo');

  constructor() {
    effect(() => {
      const user = this.authService?.currentUser();
      if (user) {
        const fullName = `${user.usr_name || ''} ${user.usr_surname || ''}`.trim();
        this.professional.set(fullName ? `Lic. ${fullName}` : 'Lic. Profesional');
      }
    });

    effect(() => {
      const patient = this.patientsService?.activePatient();
      if (!patient) {
        this.lastPatientUuid = null;
        return;
      }

      if (patient.pat_uuid === this.lastPatientUuid) {
        return;
      }

      this.lastPatientUuid = patient.pat_uuid;
      this.patientName.set(`${patient.pat_firstname} ${patient.pat_lastname}`.trim());
      this.dni.set(patient.pat_documentnumber || '-');

      const bioSex: BiologicalSex =
        patient.pat_biologicalsex?.toLowerCase() === 'masculino' ? 'masculino' : 'femenino';
      this.sex.set(bioSex);
      this.sexChange.emit(bioSex);

      if (patient.pat_birthdate) {
        this.age.set(this.patientsService?.calculateAge(patient.pat_birthdate) ?? null);
      } else {
        this.age.set(null);
      }

      const hc = patient.pat_documentnumber
        ? `#HC-${patient.pat_documentnumber}`
        : `#PLV-${patient.pat_uuid.slice(0, 8).toUpperCase()}`;
      this.historyNumber.set(hc);

      if (patient.pat_medicalcoverage) {
        this.healthInsurance.set(
          `${patient.pat_medicalcoverage}${patient.pat_affiliatenumber ? ' #' + patient.pat_affiliatenumber : ''}`
        );
      } else {
        this.healthInsurance.set('Particular');
      }

      this.consultJob.set(patient.pat_occupation || '');
    });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (typeof window === 'undefined') return;
    const scrollY = window.scrollY || window.pageYOffset;
    if (scrollY > 70) {
      if (!this.isManuallyExpanded()) {
        this.isCompact.set(true);
      }
    } else {
      this.isManuallyExpanded.set(false);
      this.isCompact.set(false);
    }
  }

  toggleExpansion(): void {
    if (this.isCompact()) {
      this.isManuallyExpanded.set(true);
      this.isCompact.set(false);
    } else {
      this.isManuallyExpanded.set(false);
      this.isCompact.set(true);
    }
  }

  setBiologicalGender(selectedSex: BiologicalSex): void {
    if (this.isLocked()) return;
    if (this.sex() === selectedSex) return;

    this.sex.set(selectedSex);

    this.toast.info(
      selectedSex === 'femenino'
        ? 'Configurado perfil Gineco-Obstétrico'
        : 'Configurado perfil Urológico Masculino'
    );

    this.sexChange.emit(selectedSex);
    this.setSavedStatus('Cambios pendientes...', 'typing');
    this.onDraftChange.emit();
  }

  setSex(selectedSex: BiologicalSex): void {
    this.setBiologicalGender(selectedSex);
  }

  onNameInput(event: Event): void {
    if (this.isLocked()) return;
    const input = event.target as HTMLInputElement;
    this.patientName.set(input.value);
  }

  printRecord(): void {
    this.onPrint.emit();
  }

  toggleSessionDropdown(event: Event): void {
    event.stopPropagation();
    this.isSessionDropdownOpen.update((v) => !v);
  }

  getEncounterLabels(enc: EncounterInterface): ResolvedEncounterLabels {
    return this.templatesService.resolveTerminologyByUuid(enc.tpl_uuid);
  }

  selectSession(enc: EncounterInterface | null): void {
    this.isSessionDropdownOpen.set(false);

    // Guardia de Sesión Única: si se solicita iniciar nueva sesión (null) pero ya hay una IN_PROGRESS
    if (enc === null) {
      const openSession = this.encountersService.openSession();
      if (openSession) {
        const openLabels = this.templatesService.resolveTerminologyByUuid(openSession.tpl_uuid);
        const pronoun = openLabels.treatmentGender === 'f' ? 'la' : 'lo';
        this.toast.warning(
          `El paciente ya cuenta con ${openLabels.treatmentArticleDef} ${openLabels.treatmentSingular} #${openSession.enc_number} en curso sin firmar. Se cargó para que pueda completar${pronoun} o cerrar${pronoun}.`
        );
        this.sessionSelect.emit(openSession);
        return;
      }
    }

    this.sessionSelect.emit(enc);
  }

  onTemplateSelect(tplUuid: string): void {
    if (this.isLocked()) return;
    if (this.hasActiveSession()) {
      const lbl = this.labels();
      const startedAdj = lbl.treatmentGender === 'f' ? 'iniciada' : 'iniciado';
      this.toast.warning(
        `No es posible cambiar la plantilla de ${lbl.treatmentArticleIndef} ${lbl.treatmentSingularLower} ya ${startedAdj}.`
      );
      return;
    }
    const match = this.templatesService.templates().find((t) => t.tpl_uuid === tplUuid);
    if (match) {
      this.templatesService.selectTemplate(match);
      this.toast.info(`Plantilla clínica seleccionada: ${match.tpl_name}`);
    }
  }

  hydrateEncounter(encounter: EncounterInterface | null): void {
    const activePatient = this.patientsService?.activePatient();
    const defaultSex: BiologicalSex =
      activePatient?.pat_biologicalsex?.toLowerCase() === 'masculino' ? 'masculino' : 'femenino';
    const defaultJob = activePatient?.pat_occupation || '';
    const today = getTodayIsoDate();

    if (!encounter) {
      this.consultDate.set(today);
      this.consultReason.set('');
      this.consultJob.set(defaultJob);
      this.consultGoal.set('');
      this.sex.set(defaultSex);
      this.sexChange.emit(defaultSex);
      this.autosaveState.set('idle');
      this.autosaveStatus.set('Autoguardado activo');
      return;
    }

    const formData = encounter.encounter_data?.encd_formdata as Record<string, any> | undefined;
    const rawDate = (formData?.['consultDate'] as string | undefined) || encounter.enc_date;
    this.consultDate.set(normalizeIsoDate(rawDate, today));

    const hydratedReason =
      typeof encounter.enc_reason === 'string'
        ? encounter.enc_reason
        : typeof formData?.['consultReason'] === 'string'
        ? formData['consultReason']
        : '';
    this.consultReason.set(hydratedReason);

    this.consultJob.set(
      typeof formData?.['consultJob'] === 'string' ? formData['consultJob'] : ''
    );
    this.consultGoal.set(
      typeof formData?.['consultGoal'] === 'string' ? formData['consultGoal'] : ''
    );

    const hydratedSex = formData?.['biologicalSex'];
    const resolvedSex: BiologicalSex =
      hydratedSex === 'femenino' || hydratedSex === 'masculino' ? hydratedSex : defaultSex;
    this.sex.set(resolvedSex);
    this.sexChange.emit(resolvedSex);

    if (encounter.practitioner) {
      const name = `${encounter.practitioner.usr_name || ''} ${encounter.practitioner.usr_surname || ''}`.trim();
      if (name) {
        this.professional.set(`Lic. ${name}`);
      }
    }

    const encLabels = this.templatesService.resolveTerminologyByUuid(encounter.tpl_uuid);
    this.autosaveState.set('saved');
    this.autosaveStatus.set(
      encounter.enc_status === 'SIGNED_LOCKED'
        ? `${encLabels.treatmentSingular} ${encLabels.treatmentSignedVerb}`
        : 'Guardado previo'
    );
  }

  saveRecord(): void {
    if (this.isLocked() || this.isSaving()) return;
    this.setSavedStatus('Guardando...', 'saving');
    this.onSave.emit();
  }

  setSavedStatus(status: string, state: AutosaveVisualState = 'saved'): void {
    this.autosaveStatus.set(status);
    this.autosaveState.set(state);
  }

  onDateChange(val: string): void {
    if (this.isLocked()) return;
    this.consultDate.set(val);
    this.setSavedStatus('Cambios pendientes...', 'typing');
    this.onDraftChange.emit();
  }

  onReasonInput(val: string): void {
    if (this.isLocked()) return;
    this.consultReason.set(val);
    this.setSavedStatus('Cambios pendientes...', 'typing');
    this.onDraftChange.emit();
  }

  onJobInput(val: string): void {
    if (this.isLocked()) return;
    this.consultJob.set(val);
    this.setSavedStatus('Cambios pendientes...', 'typing');
    this.onDraftChange.emit();
  }

  onGoalInput(val: string): void {
    if (this.isLocked()) return;
    this.consultGoal.set(val);
    this.setSavedStatus('Cambios pendientes...', 'typing');
    this.onDraftChange.emit();
  }

  getData(): StickyBarEncounterData {
    return {
      consultDate: this.consultDate(),
      consultReason: this.consultReason(),
      consultJob: this.consultJob(),
      consultGoal: this.consultGoal(),
      sex: this.sex(),
    };
  }
}

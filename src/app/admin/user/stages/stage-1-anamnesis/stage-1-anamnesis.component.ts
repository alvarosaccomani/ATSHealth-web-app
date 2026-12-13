import { Component, input, output, signal, computed, effect, inject } from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { BiologicalSex } from '../../patient-sticky-bar/patient-sticky-bar.component';
import { ConsentModalComponent } from '@components/consent-modal/consent-modal.component';
import {
  AnamnesisComorbidities,
  AnamnesisFormData,
  ClinicalAttachmentItem,
  EncounterStageContract,
  IciqEntry,
} from '@interfaces/encounter';
import { StorageService } from '@services/storage.service';
import { ToastService } from '@services/toast.service';

export interface BristolItem {
  type: number;
  emoji: string;
  title: string;
  desc: string;
  badge: string;
  badgeClass: string;
}

export interface DiaryEntry {
  time: string;
  intakeVol: number;
  intakeType: string;
  voidVol: number;
  urgency: string;
  leak: boolean;
  activity: string;
}

export type PerinealTraumaType =
  | 'episiotomia'
  | 'desgarro_1'
  | 'desgarro_2'
  | 'oasir'
  | 'integro'
  | 'no_aplica';

export interface ObstetricHistoryState {
  gestas: number;
  partos: number;
  cesareas: number;
  abortos: number;
  pesoFetalMax: number | null;
  traumaPerineal: PerinealTraumaType;
}

const DEFAULT_CONSENT_MODEL_VERSION = 'CI-PELVI-v4.2';

function createDefaultComorbidities(): AnamnesisComorbidities {
  return {
    diabetes: false,
    hypothyroidism: false,
    overweight: false,
    jointHypermobility: false,
    fibromyalgia: false,
    collagenopathy: false,
    respiratoryChronicCough: false,
    neurologicalDisease: false,
    lumbarPelvicPain: false,
  };
}

function createEmptyDiaryDays(): Record<number, DiaryEntry[]> {
  return { 1: [], 2: [], 3: [] };
}

@Component({
  selector: 'app-stage-1-anamnesis',
  imports: [ConsentModalComponent],
  templateUrl: './stage-1-anamnesis.component.html',
  styleUrl: './stage-1-anamnesis.component.scss',
})
export class Stage1AnamnesisComponent implements EncounterStageContract<AnamnesisFormData> {
  readonly sex = input<BiologicalSex>('femenino');
  private readonly storageService = inject(StorageService);
  private readonly toast = inject(ToastService);

  readonly isReadonly = input<boolean>(false);
  readonly nextStage = output<number>();

  // Card A: Comorbidities, Medication, Allergies & Surgical History
  readonly comorbidities = signal<AnamnesisComorbidities>(createDefaultComorbidities());
  readonly medication = signal<string>('');
  readonly allergies = signal<string>('');
  readonly otherComorbidities = signal<string>('');
  readonly hasSurgeries = signal<boolean>(false);
  readonly surgeriesDetail = signal<string>('');

  // Card B: Informed Consent
  readonly consentStatus = signal<'signed' | 'digital' | 'pending' | 'revoked'>('pending');
  readonly isConsentModalOpen = signal<boolean>(false);
  readonly consentFileUploaded = signal<boolean>(false);
  readonly consentAttachment = signal<ClinicalAttachmentItem | null>(null);
  readonly isUploadingConsent = signal<boolean>(false);
  readonly consentSignedDate = signal<string>('');
  readonly consentModelVersion = signal<string>(DEFAULT_CONSENT_MODEL_VERSION);
  readonly authorizesIntracavitaryPalpation = signal<boolean>(false);
  readonly authorizesElectrotherapyBiofeedback = signal<boolean>(false);
  readonly authorizesMedicalPhotography = signal<boolean>(false);

  // Card H: Complementary Studies Attachments
  readonly studyAttachments = signal<ClinicalAttachmentItem[]>([]);
  readonly isUploadingStudies = signal<boolean>(false);

  // Card C: Obstetric / Gynecologic & Male Urology
  readonly obstetricPhase = signal<'postparto' | 'preparto' | 'no_aplica'>('no_aplica');
  readonly gestas = signal<number>(0);
  readonly partos = signal<number>(0);
  readonly cesareas = signal<number>(0);
  readonly abortos = signal<number>(0);
  readonly pesoFetalMax = signal<number | null>(null);
  readonly traumaPerineal = signal<PerinealTraumaType>('no_aplica');

  // Prepartum details
  readonly gestationalAge = signal<string>('');
  readonly epiNoTraining = signal<string>('');
  readonly perinealMassage = signal<string>('');

  // Postpartum details
  readonly postpartumTime = signal<string>('');
  readonly perinealOrCesareanScar = signal<string>('');
  readonly lactationHypoestrogenism = signal<string>('');

  // Male urology details
  readonly maleSurgicalIntervention = signal<string>('');
  readonly maleFoleyRemoval = signal<string>('');
  readonly malePadTest24h = signal<string>('');
  readonly maleNihCpsiScore = signal<string>('');

  // Card F: Sexual History & Pain Assessment
  readonly sexualActivity = signal<string>('');
  readonly isSexualActive = computed(() => {
    const activity = this.sexualActivity();
    return activity !== '' && activity !== 'Sin pareja actual / Inactivo';
  });
  readonly sexualPainEva = signal<number | null>(null);
  readonly dyspareuniaLocation = signal<string>('');
  readonly swabTest = signal<string>('');

  // Reactive Clinical Rules
  readonly isFemale = computed(() => this.sex() === 'femenino');
  readonly canHavePregnancyData = computed(() => this.isFemale() && this.gestas() > 0);
  readonly canHavePerinealTrauma = computed(() => this.canHavePregnancyData() && this.partos() > 0);

  constructor() {
    effect(() => {
      if (!this.isFemale()) {
        this.gestas.set(0);
        this.partos.set(0);
        this.cesareas.set(0);
        this.abortos.set(0);
        this.pesoFetalMax.set(null);
        this.traumaPerineal.set('no_aplica');
      }
    });
  }

  toggleComorbidity(key: keyof AnamnesisComorbidities, checked: boolean): void {
    this.comorbidities.update((current) => ({
      ...current,
      [key]: checked,
    }));
  }

  setHasSurgeries(val: boolean): void {
    this.hasSurgeries.set(val);
    if (!val) {
      this.surgeriesDetail.set('');
    }
  }

  setSexualActivity(val: string): void {
    this.sexualActivity.set(val);
    if (!val || val === 'Sin pareja actual / Inactivo') {
      this.sexualPainEva.set(null);
      this.dyspareuniaLocation.set('');
      this.swabTest.set('');
    }
  }

  setSexualPainEva(rawValue: string): void {
    const trimmed = rawValue.trim();
    if (trimmed === '') {
      this.sexualPainEva.set(null);
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) {
      this.sexualPainEva.set(null);
      return;
    }
    this.sexualPainEva.set(Math.max(0, Math.min(10, Math.round(parsed))));
  }

  setGestas(val: number | string): void {
    const cleanVal = Math.max(0, Number(val) || 0);
    this.gestas.set(cleanVal);
    if (cleanVal === 0) {
      this.partos.set(0);
      this.cesareas.set(0);
      this.abortos.set(0);
      this.pesoFetalMax.set(null);
      this.traumaPerineal.set('no_aplica');
    }
  }

  setPartos(val: number | string): void {
    const cleanVal = Math.max(0, Number(val) || 0);
    this.partos.set(cleanVal);
    if (cleanVal === 0) {
      this.traumaPerineal.set('no_aplica');
    } else if (this.traumaPerineal() === 'no_aplica') {
      this.traumaPerineal.set('integro');
    }
  }

  setCesareas(val: number | string): void {
    this.cesareas.set(Math.max(0, Number(val) || 0));
  }

  setAbortos(val: number | string): void {
    this.abortos.set(Math.max(0, Number(val) || 0));
  }

  setPesoFetalMax(val: number | string | null): void {
    if (val === '' || val === null || val === undefined) {
      this.pesoFetalMax.set(null);
    } else {
      const num = Number(val);
      this.pesoFetalMax.set(!isNaN(num) ? num : null);
    }
  }

  setTraumaPerineal(val: PerinealTraumaType): void {
    this.traumaPerineal.set(val);
  }

  // Card D: ICIQ-UI SF Questionnaire
  readonly iciqEntries = signal<IciqEntry[]>([]);
  readonly iciqDate = signal<string>(new Date().toISOString().split('T')[0]);
  readonly iciqLabel = signal<string>('');
  readonly activeIciqId = signal<string | null>(null);
  readonly iciqFreq = signal<number>(0);
  readonly iciqVol = signal<number>(0);
  readonly iciqImpact = signal<number>(0);

  readonly iciqScore = computed(() => this.iciqFreq() + this.iciqVol() + this.iciqImpact());

  saveCurrentIciqEntry(): void {
    if (this.isReadonly()) return;
    const currentId = this.activeIciqId();
    const id = currentId ?? `iciq-${Date.now()}`;
    const trimmedLabel = this.iciqLabel().trim();
    const entry: IciqEntry = {
      id,
      date: this.iciqDate() || new Date().toISOString().split('T')[0],
      ...(trimmedLabel ? { label: trimmedLabel } : {}),
      freq: this.iciqFreq(),
      vol: this.iciqVol(),
      impact: this.iciqImpact(),
      score: this.iciqScore(),
      severity: this.iciqSeverity().label,
    };

    if (currentId) {
      this.iciqEntries.update((list) => list.map((item) => (item.id === currentId ? entry : item)));
    } else {
      this.iciqEntries.update((list) => [entry, ...list]);
    }
    this.activeIciqId.set(id);
  }

  startNewIciqEntry(): void {
    if (this.isReadonly()) return;
    this.activeIciqId.set(null);
    this.iciqDate.set(new Date().toISOString().split('T')[0]);
    this.iciqLabel.set('');
    this.iciqFreq.set(0);
    this.iciqVol.set(0);
    this.iciqImpact.set(0);
  }

  loadIciqEntry(entry: IciqEntry): void {
    this.activeIciqId.set(entry.id);
    this.iciqDate.set(entry.date);
    this.iciqLabel.set(entry.label || '');
    this.iciqFreq.set(entry.freq);
    this.iciqVol.set(entry.vol);
    this.iciqImpact.set(entry.impact);
  }

  removeIciqEntry(id: string, event?: Event): void {
    event?.stopPropagation();
    if (this.isReadonly()) return;
    this.iciqEntries.update((list) => list.filter((item) => item.id !== id));
    if (this.activeIciqId() === id) {
      this.startNewIciqEntry();
    }
  }

  readonly iciqSeverity = computed(() => {
    const score = this.iciqScore();
    if (score === 0) {
      return {
        label: 'Sin Incontinencia',
        class: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      };
    }
    if (score <= 5) {
      return {
        label: 'Impacto Leve',
        class: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
      };
    }
    if (score <= 12) {
      return {
        label: 'Impacto Moderado',
        class: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
      };
    }
    if (score <= 18) {
      return {
        label: 'Impacto Severo',
        class: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
      };
    }
    return {
      label: 'Impacto Muy Severo',
      class: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
    };
  });

  // Card E: Bristol Scale & Bowel Function
  readonly selectedBristol = signal<number | null>(null);
  readonly bowelFrequency = signal<string>('');
  readonly bowelStraining = signal<string>('');
  readonly bowelAnalIncontinence = signal<string>('');

  readonly bristolTypes: BristolItem[] = [
    {
      type: 1,
      emoji: '🌰',
      title: 'Tipo 1',
      desc: 'Bolas duras separadas (nuez)',
      badge: 'Estreñimiento Severo',
      badgeClass: 'text-rose-600 dark:text-rose-400',
    },
    {
      type: 2,
      emoji: '🥔',
      title: 'Tipo 2',
      desc: 'Salchicha grumosa apelmazada',
      badge: 'Estreñimiento Leve',
      badgeClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      type: 3,
      emoji: '🥖',
      title: 'Tipo 3',
      desc: 'Salchicha con grietas',
      badge: 'Normal / Aceptable',
      badgeClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      type: 4,
      emoji: '🐍',
      title: 'Tipo 4',
      desc: 'Salchicha suave y lisa',
      badge: 'Ideal / Óptimo',
      badgeClass: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      type: 5,
      emoji: '🥟',
      title: 'Tipo 5',
      desc: 'Trozos blandos con bordes claros',
      badge: 'Falta de fibra',
      badgeClass: 'text-slate-400 dark:text-slate-500',
    },
    {
      type: 6,
      emoji: '🥣',
      title: 'Tipo 6',
      desc: 'Fragmentos pastosos deshechos',
      badge: 'Diarrea Ligera',
      badgeClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      type: 7,
      emoji: '🌊',
      title: 'Tipo 7',
      desc: 'Totalmente líquida sin sólidos',
      badge: 'Diarrea Severa',
      badgeClass: 'text-rose-600 dark:text-rose-400',
    },
  ];

  // Card G: 3-Day Voiding Diary
  readonly activeDiaryDay = signal<1 | 2 | 3>(1);
  readonly diaryDays = signal<Record<number, DiaryEntry[]>>(createEmptyDiaryDays());

  readonly currentDayRows = computed(() => this.diaryDays()[this.activeDiaryDay()] || []);
  readonly diaryRows = computed(() => this.currentDayRows());

  readonly diaryTotals = computed(() => {
    const rows = this.currentDayRows();
    const totalIntake = rows.reduce((acc, r) => acc + (Number(r.intakeVol) || 0), 0);
    const totalVoid = rows.reduce((acc, r) => acc + (Number(r.voidVol) || 0), 0);
    const totalLeaks = rows.filter((r) => r.leak).length;
    return { totalIntake, totalVoid, totalLeaks };
  });

  readonly globalDiarySummary = computed(() => {
    const days = this.diaryDays();
    let totalIntake = 0;
    let totalVoid = 0;
    let totalLeaks = 0;
    let totalMicturitions = 0;

    for (const d of [1, 2, 3]) {
      const rows = days[d] || [];
      totalIntake += rows.reduce((acc, r) => acc + (Number(r.intakeVol) || 0), 0);
      totalVoid += rows.reduce((acc, r) => acc + (Number(r.voidVol) || 0), 0);
      totalLeaks += rows.filter((r) => r.leak).length;
      totalMicturitions += rows.length;
    }

    return {
      avgIntake24h: Math.round(totalIntake / 3),
      avgVoid24h: Math.round(totalVoid / 3),
      totalLeaks3Days: totalLeaks,
      avgMicturitionsPerDay: +(totalMicturitions / 3).toFixed(1),
    };
  });

  // Card H: Complementary Studies
  readonly studiesConclusions = signal<string>('');

  selectBristol(type: number): void {
    this.selectedBristol.set(type);
  }

  setActiveDiaryDay(day: 1 | 2 | 3): void {
    this.activeDiaryDay.set(day);
  }

  updateTime(index: number, event: Event): void {
    const val = (event.target as HTMLInputElement).value || '08:00';
    this.updateDiaryRow(index, { time: val });
  }

  updateIntake(index: number, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value) || 0;
    this.updateDiaryRow(index, { intakeVol: val });
  }

  updateIntakeType(index: number, event: Event): void {
    const val = (event.target as HTMLInputElement).value || '';
    this.updateDiaryRow(index, { intakeType: val });
  }

  updateVoid(index: number, event: Event): void {
    const val = Number((event.target as HTMLInputElement).value) || 0;
    this.updateDiaryRow(index, { voidVol: val });
  }

  updateUrgency(index: number, event: Event): void {
    const val = (event.target as HTMLSelectElement).value || '0 (Sin urgencia)';
    this.updateDiaryRow(index, { urgency: val });
  }

  updateLeak(index: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.updateDiaryRow(index, { leak: checked });
  }

  updateActivity(index: number, event: Event): void {
    const val = (event.target as HTMLInputElement).value || '';
    this.updateDiaryRow(index, { activity: val });
  }

  addDiaryRow(): void {
    const day = this.activeDiaryDay();
    const newEntry: DiaryEntry = {
      time: '12:00',
      intakeVol: 250,
      intakeType: 'Agua',
      voidVol: 200,
      urgency: '0 (Sin urgencia)',
      leak: false,
      activity: 'No',
    };
    this.diaryDays.update((days) => ({
      ...days,
      [day]: [...(days[day] || []), newEntry],
    }));
  }

  removeDiaryRow(index: number): void {
    const day = this.activeDiaryDay();
    this.diaryDays.update((days) => {
      const current = [...(days[day] || [])];
      current.splice(index, 1);
      return {
        ...days,
        [day]: current,
      };
    });
  }

  private updateDiaryRow(index: number, patch: Partial<DiaryEntry>): void {
    const day = this.activeDiaryDay();
    this.diaryDays.update((days) => {
      const list = [...(days[day] || [])];
      if (list[index]) {
        list[index] = { ...list[index], ...patch };
      }
      return {
        ...days,
        [day]: list,
      };
    });
  }

  continueToStage2(): void {
    this.nextStage.emit(2);
  }

  reset(): void {
    this.comorbidities.set(createDefaultComorbidities());
    this.medication.set('');
    this.allergies.set('');
    this.otherComorbidities.set('');
    this.hasSurgeries.set(false);
    this.surgeriesDetail.set('');

    this.consentStatus.set('pending');
    this.isConsentModalOpen.set(false);
    this.consentFileUploaded.set(false);
    this.consentAttachment.set(null);
    this.isUploadingConsent.set(false);
    this.consentSignedDate.set('');
    this.consentModelVersion.set(DEFAULT_CONSENT_MODEL_VERSION);
    this.authorizesIntracavitaryPalpation.set(false);
    this.authorizesElectrotherapyBiofeedback.set(false);
    this.authorizesMedicalPhotography.set(false);

    this.studyAttachments.set([]);
    this.isUploadingStudies.set(false);

    this.obstetricPhase.set('no_aplica');
    this.gestas.set(0);
    this.partos.set(0);
    this.cesareas.set(0);
    this.abortos.set(0);
    this.pesoFetalMax.set(null);
    this.traumaPerineal.set('no_aplica');

    this.gestationalAge.set('');
    this.epiNoTraining.set('');
    this.perinealMassage.set('');

    this.postpartumTime.set('');
    this.perinealOrCesareanScar.set('');
    this.lactationHypoestrogenism.set('');

    this.maleSurgicalIntervention.set('');
    this.maleFoleyRemoval.set('');
    this.malePadTest24h.set('');
    this.maleNihCpsiScore.set('');

    this.iciqEntries.set([]);
    this.iciqDate.set(new Date().toISOString().split('T')[0]);
    this.iciqLabel.set('');
    this.activeIciqId.set(null);
    this.iciqFreq.set(0);
    this.iciqVol.set(0);
    this.iciqImpact.set(0);

    this.selectedBristol.set(null);
    this.bowelFrequency.set('');
    this.bowelStraining.set('');
    this.bowelAnalIncontinence.set('');

    this.sexualActivity.set('');
    this.sexualPainEva.set(null);
    this.dyspareuniaLocation.set('');
    this.swabTest.set('');

    this.activeDiaryDay.set(1);
    this.diaryDays.set(createEmptyDiaryDays());

    this.studiesConclusions.set('');
  }

  getData(): AnamnesisFormData {
    return {
      comorbidities: { ...this.comorbidities() },
      medication: this.medication(),
      allergies: this.allergies(),
      otherComorbidities: this.otherComorbidities(),
      surgeries: {
        hasSurgeries: this.hasSurgeries(),
        detail: this.surgeriesDetail(),
      },
      consentStatus: this.consentStatus(),
      consentFileUploaded: this.consentFileUploaded(),
      consent: {
        signedDate: this.consentSignedDate(),
        modelVersion: this.consentModelVersion(),
        authorizesIntracavitaryPalpation: this.authorizesIntracavitaryPalpation(),
        authorizesElectrotherapyBiofeedback: this.authorizesElectrotherapyBiofeedback(),
        authorizesMedicalPhotography: this.authorizesMedicalPhotography(),
        attachment: this.consentAttachment(),
      },
      obstetricPhase: this.obstetricPhase(),
      obstetricHistory: this.isFemale()
        ? {
            gestas: this.gestas(),
            partos: this.canHavePregnancyData() ? this.partos() : 0,
            cesareas: this.canHavePregnancyData() ? this.cesareas() : 0,
            abortos: this.canHavePregnancyData() ? this.abortos() : 0,
            pesoFetalMax: this.canHavePregnancyData() ? this.pesoFetalMax() : null,
            traumaPerineal: this.canHavePerinealTrauma() ? this.traumaPerineal() : 'no_aplica',
          }
        : null,
      prepartumDetails: this.isFemale()
        ? {
            gestationalAge: this.gestationalAge(),
            epiNoTraining: this.epiNoTraining(),
            perinealMassage: this.perinealMassage(),
          }
        : null,
      postpartumDetails: this.isFemale()
        ? {
            postpartumTime: this.postpartumTime(),
            perinealOrCesareanScar: this.perinealOrCesareanScar(),
            lactationHypoestrogenism: this.lactationHypoestrogenism(),
          }
        : null,
      urologyMale: !this.isFemale()
        ? {
            surgicalIntervention: this.maleSurgicalIntervention(),
            foleyRemoval: this.maleFoleyRemoval(),
            padTest24h: this.malePadTest24h(),
            nihCpsiScore: this.maleNihCpsiScore(),
          }
        : null,
      iciq: {
        freq: this.iciqFreq(),
        vol: this.iciqVol(),
        impact: this.iciqImpact(),
        score: this.iciqScore(),
        severity: this.iciqSeverity().label,
        entries: this.iciqEntries(),
      },
      bristol: {
        selectedType: this.selectedBristol(),
      },
      bowelFunction: {
        frequency: this.bowelFrequency(),
        straining: this.bowelStraining(),
        analIncontinence: this.bowelAnalIncontinence(),
      },
      sexualHistory: {
        activity: this.sexualActivity(),
        isActive: this.isSexualActive(),
        painEva: this.sexualPainEva(),
        dyspareuniaLocation: this.dyspareuniaLocation(),
        swabTest: this.swabTest(),
      },
      diary: {
        days: this.diaryDays(),
        activeDay: this.activeDiaryDay(),
        entries: this.currentDayRows(),
        totals: this.diaryTotals(),
        globalSummary: this.globalDiarySummary(),
      },
      complementaryStudies: {
        conclusions: this.studiesConclusions(),
        attachments: this.studyAttachments(),
      },
    };
  }

  hydrateData(data: Partial<AnamnesisFormData> | Record<string, any> | null | undefined): void {
    this.reset();
    if (!data) return;

    const record = data as Record<string, any>;

    const comorb = record['comorbidities'] as Partial<AnamnesisComorbidities> | undefined;
    if (comorb && typeof comorb === 'object') {
      const defaults = createDefaultComorbidities();
      this.comorbidities.set({
        diabetes: typeof comorb.diabetes === 'boolean' ? comorb.diabetes : defaults.diabetes,
        hypothyroidism:
          typeof comorb.hypothyroidism === 'boolean' ? comorb.hypothyroidism : defaults.hypothyroidism,
        overweight: typeof comorb.overweight === 'boolean' ? comorb.overweight : defaults.overweight,
        jointHypermobility:
          typeof comorb.jointHypermobility === 'boolean'
            ? comorb.jointHypermobility
            : defaults.jointHypermobility,
        fibromyalgia:
          typeof comorb.fibromyalgia === 'boolean' ? comorb.fibromyalgia : defaults.fibromyalgia,
        collagenopathy:
          typeof comorb.collagenopathy === 'boolean' ? comorb.collagenopathy : defaults.collagenopathy,
        respiratoryChronicCough:
          typeof comorb.respiratoryChronicCough === 'boolean'
            ? comorb.respiratoryChronicCough
            : defaults.respiratoryChronicCough,
        neurologicalDisease:
          typeof comorb.neurologicalDisease === 'boolean'
            ? comorb.neurologicalDisease
            : defaults.neurologicalDisease,
        lumbarPelvicPain:
          typeof comorb.lumbarPelvicPain === 'boolean'
            ? comorb.lumbarPelvicPain
            : defaults.lumbarPelvicPain,
      });
    }

    if (typeof record['medication'] === 'string') {
      this.medication.set(record['medication']);
    }
    if (typeof record['allergies'] === 'string') {
      this.allergies.set(record['allergies']);
    }
    if (typeof record['otherComorbidities'] === 'string') {
      this.otherComorbidities.set(record['otherComorbidities']);
    }

    const surgeries = record['surgeries'] as Record<string, any> | undefined;
    if (surgeries && typeof surgeries === 'object') {
      if (typeof surgeries['hasSurgeries'] === 'boolean') {
        this.hasSurgeries.set(surgeries['hasSurgeries']);
      }
      if (typeof surgeries['detail'] === 'string') {
        this.surgeriesDetail.set(surgeries['detail']);
      }
    }

    if (
      record['consentStatus'] === 'signed' ||
      record['consentStatus'] === 'digital' ||
      record['consentStatus'] === 'pending' ||
      record['consentStatus'] === 'revoked'
    ) {
      this.consentStatus.set(record['consentStatus']);
    }
    if (typeof record['consentFileUploaded'] === 'boolean') {
      this.consentFileUploaded.set(record['consentFileUploaded']);
    }

    const consent = record['consent'] as Record<string, any> | undefined;
    if (consent && typeof consent === 'object') {
      if (typeof consent['signedDate'] === 'string') {
        this.consentSignedDate.set(consent['signedDate']);
      }
      if (typeof consent['modelVersion'] === 'string' && consent['modelVersion'].trim()) {
        this.consentModelVersion.set(consent['modelVersion']);
      }
      if (typeof consent['authorizesIntracavitaryPalpation'] === 'boolean') {
        this.authorizesIntracavitaryPalpation.set(consent['authorizesIntracavitaryPalpation']);
      }
      if (typeof consent['authorizesElectrotherapyBiofeedback'] === 'boolean') {
        this.authorizesElectrotherapyBiofeedback.set(consent['authorizesElectrotherapyBiofeedback']);
      }
      if (typeof consent['authorizesMedicalPhotography'] === 'boolean') {
        this.authorizesMedicalPhotography.set(consent['authorizesMedicalPhotography']);
      }
      if (consent['attachment'] && typeof consent['attachment'] === 'object') {
        this.consentAttachment.set(consent['attachment'] as ClinicalAttachmentItem);
        this.consentFileUploaded.set(true);
      }
    }

    if (
      record['obstetricPhase'] === 'postparto' ||
      record['obstetricPhase'] === 'preparto' ||
      record['obstetricPhase'] === 'no_aplica'
    ) {
      this.obstetricPhase.set(record['obstetricPhase']);
    }

    const obs = record['obstetricHistory'] as Record<string, any> | undefined;
    if (obs && typeof obs === 'object') {
      if (typeof obs['gestas'] === 'number') this.gestas.set(obs['gestas']);
      if (typeof obs['partos'] === 'number') this.partos.set(obs['partos']);
      if (typeof obs['cesareas'] === 'number') this.cesareas.set(obs['cesareas']);
      if (typeof obs['abortos'] === 'number') this.abortos.set(obs['abortos']);
      if (obs['pesoFetalMax'] !== undefined) {
        this.setPesoFetalMax(obs['pesoFetalMax']);
      }
      if (typeof obs['traumaPerineal'] === 'string') {
        this.traumaPerineal.set(obs['traumaPerineal'] as PerinealTraumaType);
      }
    }

    const prepartum = record['prepartumDetails'] as Record<string, any> | undefined;
    if (prepartum && typeof prepartum === 'object') {
      if (typeof prepartum['gestationalAge'] === 'string') {
        this.gestationalAge.set(prepartum['gestationalAge']);
      }
      if (typeof prepartum['epiNoTraining'] === 'string') {
        this.epiNoTraining.set(prepartum['epiNoTraining']);
      }
      if (typeof prepartum['perinealMassage'] === 'string') {
        this.perinealMassage.set(prepartum['perinealMassage']);
      }
    }

    const postpartum = record['postpartumDetails'] as Record<string, any> | undefined;
    if (postpartum && typeof postpartum === 'object') {
      if (typeof postpartum['postpartumTime'] === 'string') {
        this.postpartumTime.set(postpartum['postpartumTime']);
      }
      if (typeof postpartum['perinealOrCesareanScar'] === 'string') {
        this.perinealOrCesareanScar.set(postpartum['perinealOrCesareanScar']);
      }
      if (typeof postpartum['lactationHypoestrogenism'] === 'string') {
        this.lactationHypoestrogenism.set(postpartum['lactationHypoestrogenism']);
      }
    }

    const urology = record['urologyMale'] as Record<string, any> | undefined;
    if (urology && typeof urology === 'object') {
      if (typeof urology['surgicalIntervention'] === 'string') {
        this.maleSurgicalIntervention.set(urology['surgicalIntervention']);
      }
      if (typeof urology['foleyRemoval'] === 'string') {
        this.maleFoleyRemoval.set(urology['foleyRemoval']);
      }
      if (typeof urology['padTest24h'] === 'string') {
        this.malePadTest24h.set(urology['padTest24h']);
      }
      if (typeof urology['nihCpsiScore'] === 'string') {
        this.maleNihCpsiScore.set(urology['nihCpsiScore']);
      }
    }

    const iciq = record['iciq'] as Record<string, any> | undefined;
    if (iciq && typeof iciq === 'object') {
      const freq = typeof iciq['freq'] === 'number' ? iciq['freq'] : 0;
      const vol = typeof iciq['vol'] === 'number' ? iciq['vol'] : 0;
      const impact = typeof iciq['impact'] === 'number' ? iciq['impact'] : 0;
      this.iciqFreq.set(freq);
      this.iciqVol.set(vol);
      this.iciqImpact.set(impact);

      if (Array.isArray(iciq['entries'])) {
        const entries: IciqEntry[] = iciq['entries']
          .filter((item): item is Record<string, any> => !!item && typeof item === 'object')
          .map((item, idx) => ({
            id: typeof item['id'] === 'string' ? item['id'] : `iciq-${idx}`,
            date: typeof item['date'] === 'string' ? item['date'] : new Date().toISOString().split('T')[0],
            ...(typeof item['label'] === 'string' && item['label'] ? { label: item['label'] } : {}),
            freq: typeof item['freq'] === 'number' ? item['freq'] : 0,
            vol: typeof item['vol'] === 'number' ? item['vol'] : 0,
            impact: typeof item['impact'] === 'number' ? item['impact'] : 0,
            score: typeof item['score'] === 'number' ? item['score'] : 0,
            severity: typeof item['severity'] === 'string' ? item['severity'] : 'Sin Incontinencia',
          }));
        this.iciqEntries.set(entries);
        if (entries.length > 0 && freq === 0 && vol === 0 && impact === 0) {
          this.loadIciqEntry(entries[0]);
        }
      } else if (freq > 0 || vol > 0 || impact > 0) {
        const legacyScore = typeof iciq['score'] === 'number' ? iciq['score'] : freq + vol + impact;
        const legacySeverity = typeof iciq['severity'] === 'string' ? iciq['severity'] : this.iciqSeverity().label;
        const legacyEntry: IciqEntry = {
          id: 'iciq-legacy',
          date: new Date().toISOString().split('T')[0],
          label: 'Registro previo',
          freq,
          vol,
          impact,
          score: legacyScore,
          severity: legacySeverity,
        };
        this.iciqEntries.set([legacyEntry]);
        this.activeIciqId.set(legacyEntry.id);
      }
    }

    const bristol = record['bristol'] as Record<string, any> | undefined;
    if (bristol && typeof bristol === 'object') {
      if (typeof bristol['selectedType'] === 'number' || bristol['selectedType'] === null) {
        this.selectedBristol.set(bristol['selectedType']);
      }
    }

    const bowel = record['bowelFunction'] as Record<string, any> | undefined;
    if (bowel && typeof bowel === 'object') {
      if (typeof bowel['frequency'] === 'string') this.bowelFrequency.set(bowel['frequency']);
      if (typeof bowel['straining'] === 'string') this.bowelStraining.set(bowel['straining']);
      if (typeof bowel['analIncontinence'] === 'string') {
        this.bowelAnalIncontinence.set(bowel['analIncontinence']);
      }
    }

    const sh = record['sexualHistory'] as Record<string, any> | undefined;
    if (sh && typeof sh === 'object') {
      if (typeof sh['activity'] === 'string') this.sexualActivity.set(sh['activity']);
      if (typeof sh['painEva'] === 'number' && !Number.isNaN(sh['painEva'])) {
        this.sexualPainEva.set(sh['painEva']);
      } else if (sh['painEva'] === null) {
        this.sexualPainEva.set(null);
      }
      if (typeof sh['dyspareuniaLocation'] === 'string') {
        this.dyspareuniaLocation.set(sh['dyspareuniaLocation']);
      }
      if (typeof sh['swabTest'] === 'string') this.swabTest.set(sh['swabTest']);
    }

    const diary = record['diary'] as Record<string, any> | undefined;
    if (diary && typeof diary === 'object') {
      const days = diary['days'] as Record<number, DiaryEntry[]> | undefined;
      if (days && typeof days === 'object') {
        this.diaryDays.set({
          1: Array.isArray(days[1]) ? days[1] : [],
          2: Array.isArray(days[2]) ? days[2] : [],
          3: Array.isArray(days[3]) ? days[3] : [],
        });
      } else if (Array.isArray(diary['entries'])) {
        this.diaryDays.set({
          1: diary['entries'],
          2: [],
          3: [],
        });
      }
      if (diary['activeDay'] === 1 || diary['activeDay'] === 2 || diary['activeDay'] === 3) {
        this.activeDiaryDay.set(diary['activeDay']);
      }
    }

    const studies = record['complementaryStudies'] as Record<string, any> | undefined;
    if (studies && typeof studies === 'object') {
      if (typeof studies['conclusions'] === 'string') {
        this.studiesConclusions.set(studies['conclusions']);
      }
      if (Array.isArray(studies['attachments'])) {
        this.studyAttachments.set(studies['attachments'] as ClinicalAttachmentItem[]);
      }
    }
  }

  onConsentFileSelected(event: Event): void {
    if (this.isReadonly()) return;
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.isUploadingConsent.set(true);
    this.storageService
      .uploadFile(file, file.name, { bucketType: 'private', folder: 'consents' })
      .subscribe({
        next: (res) => {
          const item: ClinicalAttachmentItem = {
            id: 'att-' + Date.now(),
            name: file.name,
            key: res.key,
            contentType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
          };
          this.consentAttachment.set(item);
          this.consentFileUploaded.set(true);
          this.isUploadingConsent.set(false);
          this.toast.success('Consentimiento adjuntado correctamente.');
        },
        error: () => {
          this.isUploadingConsent.set(false);
          this.toast.error('No se pudo subir el consentimiento.');
        },
      });
  }

  onStudyFilesSelected(event: Event): void {
    if (this.isReadonly()) return;
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    if (files.length === 0) return;

    this.isUploadingStudies.set(true);
    const uploads = files.map((file, idx) =>
      this.storageService
        .uploadFile(file, file.name, { bucketType: 'private', folder: 'studies' })
        .pipe(
          map(
            (res): ClinicalAttachmentItem => ({
              id: `att-${Date.now()}-${idx}`,
              name: file.name,
              key: res.key,
              contentType: file.type || 'application/octet-stream',
              sizeBytes: file.size,
              uploadedAt: new Date().toISOString(),
            })
          )
        )
    );

    forkJoin(uploads).subscribe({
      next: (items) => {
        this.studyAttachments.update((prev) => [...prev, ...items]);
        this.isUploadingStudies.set(false);
        this.toast.success(
          items.length === 1
            ? 'Estudio adjuntado correctamente.'
            : `${items.length} estudios adjuntados correctamente.`
        );
      },
      error: () => {
        this.isUploadingStudies.set(false);
        this.toast.error('No se pudieron subir los estudios seleccionados.');
      },
    });
  }

  openAttachment(item: ClinicalAttachmentItem): void {
    this.storageService.getPresignedDownloadUrl(item.key).subscribe({
      next: (res) => {
        const url = res.data?.downloadUrl;
        if (url) {
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          this.toast.error('No se pudo obtener el enlace de descarga.');
        }
      },
      error: () => {
        this.toast.error('No se pudo obtener el enlace de descarga.');
      },
    });
  }

  removeConsentAttachment(): void {
    if (this.isReadonly()) return;
    this.consentAttachment.set(null);
    this.consentFileUploaded.set(false);
  }

  removeStudyAttachment(id: string): void {
    if (this.isReadonly()) return;
    this.studyAttachments.update((prev) => prev.filter((item) => item.id !== id));
  }

  formatFileSize(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

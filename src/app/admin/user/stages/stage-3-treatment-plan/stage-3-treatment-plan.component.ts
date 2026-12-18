import { Component, computed, inject, input, output, signal } from '@angular/core';
import { VoiceMicButtonComponent } from '@components/voice-mic-button/voice-mic-button.component';
import { SessionComparisonService } from '@services/session-comparison.service';
import { TemplatesService } from '@services/templates.service';
import {
  BiofeedbackEmgEntry,
  BiofeedbackInterfaceConfig,
  EncounterStageContract,
  EncounterTreatmentPayloadItem,
  TreatmentPlanFormData,
} from '@interfaces/encounter';

export interface CustomTreatment {
  id: string;
  title: string;
  technique: string;
  category: string;
  zone: string;
  parameters: string;
  frequency: string;
  goal: string;
  homeCare: string;
}

export type CustomTreatmentField = Exclude<keyof CustomTreatment, 'id'>;

export interface SessionLogEntry {
  id: string;
  sessionNumber: number;
  date: string;
  workedInSession: string;
  nextSessionPlan: string;
  patientTolerance: string;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().substring(0, 10);
}

@Component({
  selector: 'app-stage-3-treatment-plan',
  imports: [VoiceMicButtonComponent],
  templateUrl: './stage-3-treatment-plan.component.html',
  styleUrl: './stage-3-treatment-plan.component.scss',
})
export class Stage3TreatmentPlanComponent implements EncounterStageContract<TreatmentPlanFormData> {
  readonly isReadonly = input<boolean>(false);
  readonly sessionComparisonService = inject(SessionComparisonService);
  private readonly templatesService = inject(TemplatesService);
  readonly labels = this.templatesService.activeTerminology;
  readonly prevStage = output<number>();
  readonly nextStage = output<number>();

  readonly plannedForToday = this.sessionComparisonService.plannedForToday;

  copyPlannedToWorked(): void {
    const plan = this.plannedForToday();
    if (plan) {
      this.workedInSession.set(plan);
    }
  }

  appendDictatedText(target: 'worked' | 'next', text: string): void {
    if (this.isReadonly()) {
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    const targetSignal = target === 'worked' ? this.workedInSession : this.nextSessionPlan;
    targetSignal.update((prev) => (prev ? `${prev.trimEnd()} ${trimmed}` : trimmed));
  }

  // View selector: 'all' | 'standard' | 'custom'
  readonly treatmentView = signal<'all' | 'standard' | 'custom'>('custom');

  // Session Log
  readonly currentSessionNumber = signal<number>(1);
  readonly currentSessionDate = signal<string>(getTodayIsoDate());
  readonly workedInSession = signal<string>('');
  readonly nextSessionPlan = signal<string>('');
  readonly patientTolerance = signal<string>('');
  readonly sessionLogs = signal<SessionLogEntry[]>([]);
  readonly showAllSessionLogs = signal<boolean>(false);
  readonly visibleSessionLogs = computed<SessionLogEntry[]>(() =>
    this.showAllSessionLogs() ? this.sessionLogs() : this.sessionLogs().slice(0, 2)
  );
  readonly hasMoreSessionLogs = computed<boolean>(() => this.sessionLogs().length > 2);

  toggleShowAllSessionLogs(): void {
    this.showAllSessionLogs.update((value) => !value);
  }

  // Standard Modalities
  readonly applyKegel = signal<boolean>(false);
  readonly kegelContract = signal<number | null>(null);
  readonly kegelRest = signal<number | null>(null);
  readonly kegelSets = signal<number | null>(null);
  readonly gahProtocol = signal<string>('');

  readonly applyElectro = signal<boolean>(false);
  readonly electroChannelType = signal<string>('');
  readonly electroObjective = signal<string>('');
  readonly electroHz = signal<number | null>(null);
  readonly electroUs = signal<number | null>(null);
  readonly electroMin = signal<number | null>(null);

  readonly applyBiofeedback = signal<boolean>(false);
  readonly biofeedbackBaselineGoal = signal<string>('');
  readonly biofeedbackMaxPeak = signal<string>('');
  readonly biofeedbackMotorGoal = signal<string>('');
  readonly biofeedbackInterfaces = signal<BiofeedbackInterfaceConfig[]>([
    this.createEmptyBiofeedbackInterface(),
  ]);
  readonly biofeedbackEmgEntries = computed<BiofeedbackEmgEntry[]>(() =>
    this.biofeedbackInterfaces().flatMap((iface) => iface.emgEntries || [])
  );

  readonly applyHome = signal<boolean>(false);
  readonly homeDevicePrescription = signal<string>('');
  readonly homeVoidingHygiene = signal<string>('');

  private createEmptyBiofeedbackInterface(): BiofeedbackInterfaceConfig {
    return {
      id: 'iface-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      channel1: '',
      channel2Synergy: '',
      refLocation: '',
      posture: '',
      emgEntries: [],
    };
  }

  addBiofeedbackInterface(): void {
    if (this.isReadonly()) return;
    this.biofeedbackInterfaces.update((list) => [
      ...list,
      this.createEmptyBiofeedbackInterface(),
    ]);
  }

  removeBiofeedbackInterface(index: number): void {
    if (this.isReadonly()) return;
    this.biofeedbackInterfaces.update((list) => {
      if (list.length <= 1) {
        return [this.createEmptyBiofeedbackInterface()];
      }
      return list.filter((_, i) => i !== index);
    });
  }

  updateBiofeedbackInterface(
    index: number,
    field: 'channel1' | 'channel2Synergy' | 'refLocation' | 'posture',
    value: string
  ): void {
    if (this.isReadonly()) return;
    this.biofeedbackInterfaces.update((list) =>
      list.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  addBiofeedbackEmgRow(ifaceIndex: number): void {
    if (this.isReadonly()) return;
    this.biofeedbackInterfaces.update((list) =>
      list.map((iface, idx) => {
        if (idx !== ifaceIndex) return iface;
        const currentRows = iface.emgEntries || [];
        const newEntry: BiofeedbackEmgEntry = {
          id: 'emg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          date: getTodayIsoDate(),
          sessionLabel: 'Eval. ' + (currentRows.length + 1),
          preRest: null,
          fastMax: null,
          slowArg: null,
          stamina: null,
          afterRest: null,
          tonicThreshold60: null,
          tonicThreshold70: null,
          phasicThreshold60: null,
          phasicThreshold70: null,
          modeProgram: '',
          fixedThreshold: null,
          intensityNotes: '',
        };
        return {
          ...iface,
          emgEntries: [...currentRows, newEntry],
        };
      })
    );
  }

  removeBiofeedbackEmgRow(ifaceIndex: number, id: string): void {
    if (this.isReadonly()) return;
    this.biofeedbackInterfaces.update((list) =>
      list.map((iface, idx) =>
        idx === ifaceIndex
          ? {
              ...iface,
              emgEntries: (iface.emgEntries || []).filter((e) => e.id !== id),
            }
          : iface
      )
    );
  }

  updateBiofeedbackEmgField(
    ifaceIndex: number,
    id: string,
    field: keyof BiofeedbackEmgEntry,
    rawValue: string | number | null
  ): void {
    if (this.isReadonly()) return;
    const numericFields: ReadonlyArray<keyof BiofeedbackEmgEntry> = [
      'preRest',
      'fastMax',
      'slowArg',
      'stamina',
      'afterRest',
      'fixedThreshold',
    ];

    let parsedValue: string | number | null = rawValue;
    if (numericFields.includes(field)) {
      if (rawValue === '' || rawValue === null || rawValue === undefined) {
        parsedValue = null;
      } else {
        const num = typeof rawValue === 'number' ? rawValue : parseFloat(rawValue);
        parsedValue = Number.isNaN(num) ? null : num;
      }
    }

    this.biofeedbackInterfaces.update((list) =>
      list.map((iface, idx) => {
        if (idx !== ifaceIndex) return iface;
        return {
          ...iface,
          emgEntries: (iface.emgEntries || []).map((entry) => {
            if (entry.id !== id) return entry;
            const updated: BiofeedbackEmgEntry = {
              ...entry,
              [field]: parsedValue,
            };
            if (field === 'slowArg') {
              const slow = updated.slowArg;
              updated.tonicThreshold60 = slow !== null ? +(slow * 0.6).toFixed(1) : null;
              updated.tonicThreshold70 = slow !== null ? +(slow * 0.7).toFixed(1) : null;
            }
            if (field === 'fastMax') {
              const fast = updated.fastMax;
              updated.phasicThreshold60 = fast !== null ? +(fast * 0.6).toFixed(1) : null;
              updated.phasicThreshold70 = fast !== null ? +(fast * 0.7).toFixed(1) : null;
            }
            return updated;
          }),
        };
      })
    );
  }

  // Custom Ad-Hoc Treatments
  readonly customTreatments = signal<CustomTreatment[]>([]);

  private buildKegelPrescriptionSummary(): string {
    const parts: string[] = [];
    if (this.kegelContract() !== null || this.kegelRest() !== null) {
      parts.push(`Contracción ${this.kegelContract() ?? '-'}s / Reposo ${this.kegelRest() ?? '-'}s`);
    }
    if (this.kegelSets() !== null) {
      parts.push(`${this.kegelSets()} series/día`);
    }
    if (this.gahProtocol().trim()) {
      parts.push(`GAH: ${this.gahProtocol().trim()}`);
    }
    return parts.join(' • ');
  }

  readonly prescriptionSummary = computed(() => {
    const parts: string[] = [];

    if (this.applyKegel()) {
      const hasKegelTiming = this.kegelContract() !== null || this.kegelRest() !== null;
      parts.push(
        hasKegelTiming
          ? `Cinesiterapia (Kegel ${this.kegelContract() ?? '-'}s/${this.kegelRest() ?? '-'}s)`
          : 'Cinesiterapia'
      );
    }
    if (this.applyElectro()) {
      const hasElectroMetrics = this.electroHz() !== null || this.electroUs() !== null;
      parts.push(
        hasElectroMetrics
          ? `Electroterapia (${this.electroHz() ?? '-'}Hz / ${this.electroUs() ?? '-'}µs)`
          : 'Electroterapia'
      );
    }
    if (this.applyBiofeedback()) {
      parts.push('Biofeedback');
    }
    if (this.applyHome()) {
      parts.push('Pautas domiciliarias');
    }

    const customCount = this.customTreatments().length;
    if (customCount > 0) {
      parts.push(`${customCount} Terapia${customCount > 1 ? 's' : ''} Personalizada${customCount > 1 ? 's' : ''}`);
    }

    return parts.length > 0 ? parts.join(' + ') : 'Sin modalidades prescriptas activas';
  });

  setView(view: 'all' | 'standard' | 'custom'): void {
    this.treatmentView.set(view);
  }

  private parseOptionalNumber(rawValue: string): number | null {
    const trimmed = rawValue.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) return null;
    return Math.max(0, parsed);
  }

  setKegelContract(rawValue: string): void {
    this.kegelContract.set(this.parseOptionalNumber(rawValue));
  }

  setKegelRest(rawValue: string): void {
    this.kegelRest.set(this.parseOptionalNumber(rawValue));
  }

  setKegelSets(rawValue: string): void {
    this.kegelSets.set(this.parseOptionalNumber(rawValue));
  }

  setElectroHz(rawValue: string): void {
    this.electroHz.set(this.parseOptionalNumber(rawValue));
  }

  setElectroUs(rawValue: string): void {
    this.electroUs.set(this.parseOptionalNumber(rawValue));
  }

  setElectroMin(rawValue: string): void {
    this.electroMin.set(this.parseOptionalNumber(rawValue));
  }

  addCustomTreatment(): void {
    const newItem: CustomTreatment = {
      id: `tx-${Date.now()}`,
      title: '',
      technique: '',
      category: '',
      zone: '',
      parameters: '',
      frequency: '',
      goal: '',
      homeCare: '',
    };
    this.customTreatments.update((list) => [...list, newItem]);
  }

  duplicateCustomTreatment(id: string): void {
    const target = this.customTreatments().find((t) => t.id === id);
    if (!target) return;
    const clone: CustomTreatment = {
      ...target,
      id: `tx-${Date.now()}`,
      title: target.title ? `${target.title} (Copia)` : '',
      technique: target.technique ? `${target.technique} (Copia)` : '',
    };
    this.customTreatments.update((list) => [...list, clone]);
  }

  removeCustomTreatment(id: string): void {
    this.customTreatments.update((list) => list.filter((t) => t.id !== id));
  }

  updateCustomTreatmentField(id: string, field: CustomTreatmentField, value: string): void {
    this.customTreatments.update((list) =>
      list.map((item) => {
        if (item.id !== id) return item;
        const updated: CustomTreatment = { ...item, [field]: value };
        if (field === 'technique') {
          updated.title = value;
        }
        return updated;
      })
    );
  }

  saveCurrentSessionLog(): void {
    const newLog: SessionLogEntry = {
      id: `sess-${Date.now()}`,
      sessionNumber: this.currentSessionNumber(),
      date: this.currentSessionDate(),
      workedInSession: this.workedInSession(),
      nextSessionPlan: this.nextSessionPlan(),
      patientTolerance: this.patientTolerance(),
    };
    this.sessionLogs.update((logs) => [
      newLog,
      ...logs.filter((l) => l.sessionNumber !== newLog.sessionNumber),
    ]);
  }

  startNewSession(): void {
    const nextNum = Math.max(0, ...this.sessionLogs().map((l) => l.sessionNumber)) + 1;
    this.currentSessionNumber.set(nextNum);
    this.currentSessionDate.set(getTodayIsoDate());
    const previous = this.sessionLogs()[0];
    if (previous && previous.nextSessionPlan) {
      this.workedInSession.set(`Basado en plan previo: ${previous.nextSessionPlan}\n\n`);
    } else {
      this.workedInSession.set('');
    }
    this.nextSessionPlan.set('');
    this.patientTolerance.set('');
  }

  loadSessionToEditor(log: SessionLogEntry): void {
    this.currentSessionNumber.set(log.sessionNumber);
    this.currentSessionDate.set(log.date);
    this.workedInSession.set(log.workedInSession);
    this.patientTolerance.set(log.patientTolerance);
  }

  goToPrev(): void {
    this.prevStage.emit(2);
  }

  goToNext(): void {
    this.nextStage.emit(4);
  }

  reset(): void {
    this.treatmentView.set('custom');
    this.currentSessionNumber.set(1);
    this.currentSessionDate.set(getTodayIsoDate());
    this.workedInSession.set('');
    this.nextSessionPlan.set('');
    this.patientTolerance.set('');
    this.sessionLogs.set([]);
    this.showAllSessionLogs.set(false);

    this.applyKegel.set(false);
    this.kegelContract.set(null);
    this.kegelRest.set(null);
    this.kegelSets.set(null);
    this.gahProtocol.set('');

    this.applyElectro.set(false);
    this.electroChannelType.set('');
    this.electroObjective.set('');
    this.electroHz.set(null);
    this.electroUs.set(null);
    this.electroMin.set(null);

    this.applyBiofeedback.set(false);
    this.biofeedbackBaselineGoal.set('');
    this.biofeedbackMaxPeak.set('');
    this.biofeedbackMotorGoal.set('');
    this.biofeedbackInterfaces.set([this.createEmptyBiofeedbackInterface()]);

    this.applyHome.set(false);
    this.homeDevicePrescription.set('');
    this.homeVoidingHygiene.set('');

    this.customTreatments.set([]);
  }

  getData(): TreatmentPlanFormData {
    return {
      currentSession: {
        number: this.currentSessionNumber(),
        date: this.currentSessionDate(),
        workedInSession: this.workedInSession(),
        nextSessionPlan: this.nextSessionPlan(),
        patientTolerance: this.patientTolerance(),
      },
      workedInSession: this.workedInSession(),
      nextSessionPlan: this.nextSessionPlan(),
      sessionLogs: this.sessionLogs(),
      summary: this.prescriptionSummary(),
      modalities: {
        kinesiotherapy: {
          active: this.applyKegel(),
          prescription: this.buildKegelPrescriptionSummary(),
          gahProtocol: this.gahProtocol(),
          kegelContract: this.kegelContract(),
          kegelRest: this.kegelRest(),
          kegelSets: this.kegelSets(),
        } as NonNullable<NonNullable<TreatmentPlanFormData['modalities']>['kinesiotherapy']> & {
          kegelContract: number | null;
          kegelRest: number | null;
          kegelSets: number | null;
        },
        electrotherapy: {
          active: this.applyElectro(),
          channelType: this.electroChannelType(),
          objective: this.electroObjective(),
          frequencyHz: this.electroHz(),
          pulseWidthUs: this.electroUs(),
          durationMin: this.electroMin(),
        },
        biofeedback: {
          active: this.applyBiofeedback(),
          baselineGoal: this.biofeedbackBaselineGoal(),
          maxPeakRecruited: this.biofeedbackMaxPeak(),
          motorGoal: this.biofeedbackMotorGoal(),
          interfaceConfigs: this.biofeedbackInterfaces(),
          interfaceConfig: this.biofeedbackInterfaces()[0],
          emgEntries: this.biofeedbackEmgEntries(),
        },
        homeCare: {
          active: this.applyHome(),
          devicePrescription: this.homeDevicePrescription(),
          voidingHygiene: this.homeVoidingHygiene(),
        },
      },
      customTreatments: this.customTreatments(),
    };
  }

  hydrateData(
    data: Partial<TreatmentPlanFormData> | Record<string, any> | null | undefined,
    treatments?: any[]
  ): void {
    this.reset();
    const record = (data ?? {}) as Record<string, any>;

    const cs = record['currentSession'] as Record<string, any> | undefined;
    if (cs && typeof cs === 'object') {
      if (typeof cs['number'] === 'number') this.currentSessionNumber.set(cs['number']);
      if (typeof cs['date'] === 'string') this.currentSessionDate.set(cs['date']);
      if (typeof cs['workedInSession'] === 'string') {
        this.workedInSession.set(cs['workedInSession']);
      }
      if (typeof cs['nextSessionPlan'] === 'string') {
        this.nextSessionPlan.set(cs['nextSessionPlan']);
      }
      const tolerance = cs['patientTolerance'] ?? cs['tolerance'];
      if (typeof tolerance === 'string') {
        this.patientTolerance.set(tolerance);
      }
    } else {
      if (typeof record['workedInSession'] === 'string') {
        this.workedInSession.set(record['workedInSession']);
      }
      if (typeof record['nextSessionPlan'] === 'string') {
        this.nextSessionPlan.set(record['nextSessionPlan']);
      }
    }

    if (Array.isArray(record['sessionLogs'])) {
      this.sessionLogs.set(record['sessionLogs'] as SessionLogEntry[]);
    }

    const modalities = record['modalities'] as Record<string, any> | undefined;
    const legacyStandard = record['standard'] as Record<string, any> | undefined;

    if (modalities && typeof modalities === 'object') {
      const kine = modalities['kinesiotherapy'] as Record<string, any> | undefined;
      if (kine && typeof kine === 'object') {
        if (typeof kine['active'] === 'boolean') this.applyKegel.set(kine['active']);
        if (typeof kine['kegelContract'] === 'number' || kine['kegelContract'] === null) {
          this.kegelContract.set(kine['kegelContract']);
        }
        if (typeof kine['kegelRest'] === 'number' || kine['kegelRest'] === null) {
          this.kegelRest.set(kine['kegelRest']);
        }
        if (typeof kine['kegelSets'] === 'number' || kine['kegelSets'] === null) {
          this.kegelSets.set(kine['kegelSets']);
        }
        if (typeof kine['gahProtocol'] === 'string') this.gahProtocol.set(kine['gahProtocol']);
      }

      const electro = modalities['electrotherapy'] as Record<string, any> | undefined;
      if (electro && typeof electro === 'object') {
        if (typeof electro['active'] === 'boolean') this.applyElectro.set(electro['active']);
        if (typeof electro['channelType'] === 'string') {
          this.electroChannelType.set(electro['channelType']);
        }
        if (typeof electro['objective'] === 'string') {
          this.electroObjective.set(electro['objective']);
        }
        if (typeof electro['frequencyHz'] === 'number' || electro['frequencyHz'] === null) {
          this.electroHz.set(electro['frequencyHz']);
        }
        if (typeof electro['pulseWidthUs'] === 'number' || electro['pulseWidthUs'] === null) {
          this.electroUs.set(electro['pulseWidthUs']);
        }
        if (typeof electro['durationMin'] === 'number' || electro['durationMin'] === null) {
          this.electroMin.set(electro['durationMin']);
        }
      }

      const bio = modalities['biofeedback'] as Record<string, any> | undefined;
      if (bio && typeof bio === 'object') {
        if (typeof bio['active'] === 'boolean') this.applyBiofeedback.set(bio['active']);
        if (typeof bio['baselineGoal'] === 'string') {
          this.biofeedbackBaselineGoal.set(bio['baselineGoal']);
        }
        if (typeof bio['maxPeakRecruited'] === 'string') {
          this.biofeedbackMaxPeak.set(bio['maxPeakRecruited']);
        }
        if (typeof bio['motorGoal'] === 'string') {
          this.biofeedbackMotorGoal.set(bio['motorGoal']);
        }
        if (Array.isArray(bio['interfaceConfigs']) && bio['interfaceConfigs'].length > 0) {
          const topEmg = Array.isArray(bio['emgEntries'])
            ? (bio['emgEntries'] as BiofeedbackEmgEntry[])
            : [];
          this.biofeedbackInterfaces.set(
            (bio['interfaceConfigs'] as Record<string, any>[]).map((iface, idx) => ({
              id:
                typeof iface['id'] === 'string' && iface['id']
                  ? iface['id']
                  : 'iface-' + Date.now() + '-' + idx,
              channel1: typeof iface['channel1'] === 'string' ? iface['channel1'] : '',
              channel2Synergy:
                typeof iface['channel2Synergy'] === 'string' ? iface['channel2Synergy'] : '',
              refLocation: typeof iface['refLocation'] === 'string' ? iface['refLocation'] : '',
              posture: typeof iface['posture'] === 'string' ? iface['posture'] : '',
              emgEntries: Array.isArray(iface['emgEntries'])
                ? (iface['emgEntries'] as BiofeedbackEmgEntry[])
                : idx === 0
                  ? topEmg
                  : [],
            }))
          );
        } else {
          const iface = bio['interfaceConfig'] as Record<string, any> | undefined;
          const topEmg = Array.isArray(bio['emgEntries'])
            ? (bio['emgEntries'] as BiofeedbackEmgEntry[])
            : [];
          if ((iface && typeof iface === 'object') || topEmg.length > 0) {
            this.biofeedbackInterfaces.set([
              {
                id: 'iface-legacy',
                channel1: iface && typeof iface['channel1'] === 'string' ? iface['channel1'] : '',
                channel2Synergy:
                  iface && typeof iface['channel2Synergy'] === 'string'
                    ? iface['channel2Synergy']
                    : '',
                refLocation:
                  iface && typeof iface['refLocation'] === 'string' ? iface['refLocation'] : '',
                posture: iface && typeof iface['posture'] === 'string' ? iface['posture'] : '',
                emgEntries: topEmg,
              },
            ]);
          }
        }
      }

      const home = modalities['homeCare'] as Record<string, any> | undefined;
      if (home && typeof home === 'object') {
        if (typeof home['active'] === 'boolean') this.applyHome.set(home['active']);
        if (typeof home['devicePrescription'] === 'string') {
          this.homeDevicePrescription.set(home['devicePrescription']);
        }
        if (typeof home['voidingHygiene'] === 'string') {
          this.homeVoidingHygiene.set(home['voidingHygiene']);
        }
      }
    } else if (legacyStandard && typeof legacyStandard === 'object') {
      if (typeof legacyStandard['applyCine'] === 'boolean') {
        this.applyKegel.set(legacyStandard['applyCine']);
      }
      if (typeof legacyStandard['applyKegel'] === 'boolean') {
        this.applyKegel.set(legacyStandard['applyKegel']);
      }
      if (typeof legacyStandard['kegelContract'] === 'number') {
        this.kegelContract.set(legacyStandard['kegelContract']);
      }
      if (typeof legacyStandard['kegelRest'] === 'number') {
        this.kegelRest.set(legacyStandard['kegelRest']);
      }
      if (typeof legacyStandard['kegelSets'] === 'number') {
        this.kegelSets.set(legacyStandard['kegelSets']);
      }
      if (typeof legacyStandard['applyElectro'] === 'boolean') {
        this.applyElectro.set(legacyStandard['applyElectro']);
      }
      if (typeof legacyStandard['electroHz'] === 'number') {
        this.electroHz.set(legacyStandard['electroHz']);
      }
      if (typeof legacyStandard['electroUs'] === 'number') {
        this.electroUs.set(legacyStandard['electroUs']);
      }
      if (typeof legacyStandard['electroMin'] === 'number') {
        this.electroMin.set(legacyStandard['electroMin']);
      }
      if (typeof legacyStandard['applyBiofeedback'] === 'boolean') {
        this.applyBiofeedback.set(legacyStandard['applyBiofeedback']);
      }
      if (typeof legacyStandard['applyHome'] === 'boolean') {
        this.applyHome.set(legacyStandard['applyHome']);
      }
    } else if (Array.isArray(treatments) && treatments.length > 0) {
      for (const item of treatments) {
        if (item?.['enctr_kind'] !== 'STANDARD_MODALITY') continue;
        const code = String(item?.['enctr_code'] || '').toLowerCase();
        if (code === 'kegel' || code === 'kinesiotherapy') {
          this.applyKegel.set(true);
        } else if (code === 'electro' || code === 'electrotherapy') {
          this.applyElectro.set(true);
        } else if (code === 'biofeedback') {
          this.applyBiofeedback.set(true);
        } else if (code === 'home_care' || code === 'home') {
          this.applyHome.set(true);
          if (typeof item['enctr_dosageparameters'] === 'string') {
            this.homeDevicePrescription.set(item['enctr_dosageparameters']);
          }
          if (typeof item['enctr_homeprescription'] === 'string') {
            this.homeVoidingHygiene.set(item['enctr_homeprescription']);
          }
        }
      }
    }

    if (Array.isArray(record['customTreatments'])) {
      const normalized = (record['customTreatments'] as Array<Record<string, any>>).map((ct, idx) => ({
        id: typeof ct['id'] === 'string' && ct['id'] ? ct['id'] : `tx-${idx + 1}`,
        title: typeof ct['title'] === 'string' ? ct['title'] : typeof ct['technique'] === 'string' ? ct['technique'] : '',
        technique: typeof ct['technique'] === 'string' ? ct['technique'] : typeof ct['title'] === 'string' ? ct['title'] : '',
        category: typeof ct['category'] === 'string' ? ct['category'] : '',
        zone: typeof ct['zone'] === 'string' ? ct['zone'] : '',
        parameters: typeof ct['parameters'] === 'string' ? ct['parameters'] : '',
        frequency: typeof ct['frequency'] === 'string' ? ct['frequency'] : '',
        goal: typeof ct['goal'] === 'string' ? ct['goal'] : '',
        homeCare: typeof ct['homeCare'] === 'string' ? ct['homeCare'] : '',
      }));
      this.customTreatments.set(normalized);
    } else if (Array.isArray(treatments)) {
      const customs: CustomTreatment[] = treatments
        .filter((t: Record<string, any>) => t['enctr_kind'] === 'CUSTOM_ADHOC')
        .map((t: Record<string, any>, idx: number) => ({
          id: (t['enctr_uuid'] as string) || (t['enctr_code'] as string) || `tx-${idx + 1}`,
          title: (t['enctr_name'] as string) || '',
          technique: (t['enctr_name'] as string) || '',
          category: (t['enctr_category'] as string) || '',
          zone: (t['enctr_targetzone'] as string) || '',
          parameters: (t['enctr_dosageparameters'] as string) || '',
          frequency: (t['enctr_frequency'] as string) || '',
          goal: '',
          homeCare: (t['enctr_homeprescription'] as string) || '',
        }));
      this.customTreatments.set(customs);
    }
  }

  getTreatmentsPayload(): EncounterTreatmentPayloadItem[] {
    const list: EncounterTreatmentPayloadItem[] = [];

    if (this.applyKegel()) {
      const dosageParts: string[] = [];
      if (this.kegelContract() !== null || this.kegelRest() !== null || this.kegelSets() !== null) {
        dosageParts.push(
          `Contracción ${this.kegelContract() ?? '-'}s / Reposo ${this.kegelRest() ?? '-'}s / ${this.kegelSets() ?? '-'} series`
        );
      }
      if (this.gahProtocol().trim()) {
        dosageParts.push(`GAH: ${this.gahProtocol().trim()}`);
      }
      list.push({
        enctr_kind: 'STANDARD_MODALITY',
        enctr_code: 'KINESIOTHERAPY',
        enctr_name: 'Cinesiterapia del Suelo Pélvico (Kegel / GAH)',
        enctr_category: 'Cinesiterapia',
        enctr_dosageparameters: dosageParts.join(' • ') || 'Protocolo de cinesiterapia pelviperineal',
        enctr_frequency: this.kegelSets() !== null ? `${this.kegelSets()} series/día` : null,
        enctr_isactive: true,
      });
    }

    if (this.applyElectro()) {
      const dosageParts: string[] = [];
      if (this.electroObjective().trim()) dosageParts.push(this.electroObjective().trim());
      if (this.electroHz() !== null) dosageParts.push(`${this.electroHz()}Hz`);
      if (this.electroUs() !== null) dosageParts.push(`${this.electroUs()}µs`);
      if (this.electroMin() !== null) dosageParts.push(`${this.electroMin()} min`);
      list.push({
        enctr_kind: 'STANDARD_MODALITY',
        enctr_code: 'ELECTROTHERAPY',
        enctr_name: 'Electroterapia Uroginecológica',
        enctr_category: 'Electroterapia',
        enctr_targetzone: this.electroChannelType().trim() || null,
        enctr_dosageparameters: dosageParts.join(' / ') || 'Parámetros de electroterapia a definir',
        enctr_frequency: null,
        enctr_isactive: true,
      });
    }

    if (this.applyBiofeedback()) {
      const bioParts: string[] = [];
      if (this.biofeedbackBaselineGoal().trim()) {
        bioParts.push(`Reposo basal: ${this.biofeedbackBaselineGoal().trim()}`);
      }
      if (this.biofeedbackMaxPeak().trim()) {
        bioParts.push(`Pico máx.: ${this.biofeedbackMaxPeak().trim()}`);
      }
      if (this.biofeedbackMotorGoal().trim()) {
        bioParts.push(`Meta motora: ${this.biofeedbackMotorGoal().trim()}`);
      }
      list.push({
        enctr_kind: 'STANDARD_MODALITY',
        enctr_code: 'BIOFEEDBACK',
        enctr_name: 'Biofeedback Electromiográfico',
        enctr_category: 'Reeducación neuromotora',
        enctr_dosageparameters: bioParts.join(' • ') || 'Entrenamiento con biofeedback EMG',
        enctr_frequency: null,
        enctr_isactive: true,
      });
    }

    if (this.applyHome()) {
      const homeParts: string[] = [];
      if (this.homeDevicePrescription().trim()) {
        homeParts.push(`Dispositivo: ${this.homeDevicePrescription().trim()}`);
      }
      if (this.homeVoidingHygiene().trim()) {
        homeParts.push(`Higiene miccional: ${this.homeVoidingHygiene().trim()}`);
      }
      list.push({
        enctr_kind: 'STANDARD_MODALITY',
        enctr_code: 'HOME_CARE',
        enctr_name: 'Pautas Domiciliarias & Dispositivos',
        enctr_category: 'Cuidado Domiciliario',
        enctr_dosageparameters: homeParts.join(' • ') || 'Pautas domiciliarias indicadas',
        enctr_homeprescription:
          [this.homeDevicePrescription().trim(), this.homeVoidingHygiene().trim()]
            .filter(Boolean)
            .join(' | ') || null,
        enctr_isactive: true,
      });
    }

    for (const ct of this.customTreatments()) {
      const name = ct.technique.trim() || ct.title.trim() || 'Terapia personalizada';
      const dosageParts: string[] = [];
      if (ct.parameters.trim()) dosageParts.push(ct.parameters.trim());
      if (ct.goal.trim()) dosageParts.push(`Objetivo: ${ct.goal.trim()}`);

      list.push({
        enctr_kind: 'CUSTOM_ADHOC',
        enctr_code: ct.id,
        enctr_name: name,
        enctr_category: ct.category.trim() || null,
        enctr_targetzone: ct.zone.trim() || null,
        enctr_dosageparameters: dosageParts.join(' • '),
        enctr_frequency: ct.frequency.trim() || null,
        enctr_homeprescription: ct.homeCare.trim() || null,
        enctr_isactive: true,
      });
    }

    return list;
  }
}

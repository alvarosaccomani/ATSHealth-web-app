import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { TemplatesService } from '@services/templates.service';
import {
  ClosureFormData,
  ClosureOutcomeType,
  EncounterStageContract,
  PreSignAuditReport,
} from '@interfaces/encounter';

type ClosureDescriptionKey = 'treatment_completed' | 'abandoned' | 'other';

interface ClosureDescriptions {
  treatment_completed: string;
  abandoned: string;
  other: string;
}

const EMPTY_DESCRIPTIONS: ClosureDescriptions = {
  treatment_completed: '',
  abandoned: '',
  other: '',
};

@Component({
  selector: 'app-stage-5-closure',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './stage-5-closure.component.html',
  styleUrl: './stage-5-closure.component.scss',
})
export class Stage5ClosureComponent implements EncounterStageContract<ClosureFormData> {
  private readonly templatesService = inject(TemplatesService);
  readonly labels = this.templatesService.activeTerminology;

  readonly isReadonly = input<boolean>(false);
  readonly isSaving = input<boolean>(false);
  readonly hasSavedEncounter = input<boolean>(false);
  readonly auditReport = input<PreSignAuditReport | null>(null);
  readonly signedAt = input<Date | string | null>(null);
  readonly prevStageId = input<number>(4);

  readonly prevStage = output<number>();
  readonly stageNavigate = output<number>();
  readonly saveDraft = output<void>();
  readonly refreshAudit = output<void>();
  readonly confirmSign = output<void>();

  readonly outcome = signal<ClosureOutcomeType>('');
  readonly descriptions = signal<ClosureDescriptions>({ ...EMPTY_DESCRIPTIONS });
  readonly closedAt = signal<string>('');

  readonly activeDescription = computed(() => {
    const key = this.outcome();
    return key ? this.descriptions()[key] : '';
  });

  selectOutcome(val: ClosureOutcomeType): void {
    if (this.isReadonly()) return;
    this.outcome.set(val);
    this.refreshAudit.emit();
  }

  clearOutcome(): void {
    if (this.isReadonly()) return;
    this.outcome.set('');
    this.refreshAudit.emit();
  }

  updateDescription(key: ClosureDescriptionKey, value: string): void {
    if (this.isReadonly()) return;
    this.descriptions.update((prev) => ({
      ...prev,
      [key]: value,
    }));
    this.refreshAudit.emit();
  }

  getData(): ClosureFormData {
    return {
      outcome: this.outcome(),
      descriptions: { ...this.descriptions() },
      activeDescription: this.activeDescription(),
      closedAt: this.closedAt(),
    };
  }

  hydrateData(data: Partial<ClosureFormData> | Record<string, any> | null | undefined): void {
    this.reset();
    if (!data || typeof data !== 'object') return;

    const record = data as Record<string, any>;
    const rawOutcome = record['outcome'];
    const validOutcome: ClosureOutcomeType =
      rawOutcome === 'treatment_completed' || rawOutcome === 'abandoned' || rawOutcome === 'other'
        ? rawOutcome
        : '';

    this.outcome.set(validOutcome);

    const nextDescriptions: ClosureDescriptions = { ...EMPTY_DESCRIPTIONS };
    const rawDescriptions = record['descriptions'] as Record<string, any> | undefined;
    if (rawDescriptions && typeof rawDescriptions === 'object') {
      if (typeof rawDescriptions['treatment_completed'] === 'string') {
        nextDescriptions.treatment_completed = rawDescriptions['treatment_completed'];
      }
      if (typeof rawDescriptions['abandoned'] === 'string') {
        nextDescriptions.abandoned = rawDescriptions['abandoned'];
      }
      if (typeof rawDescriptions['other'] === 'string') {
        nextDescriptions.other = rawDescriptions['other'];
      }
    }

    const rawActiveDescription = record['activeDescription'];
    if (
      validOutcome &&
      typeof rawActiveDescription === 'string' &&
      rawActiveDescription.trim().length > 0 &&
      !nextDescriptions[validOutcome]
    ) {
      nextDescriptions[validOutcome] = rawActiveDescription;
    }

    this.descriptions.set(nextDescriptions);

    if (typeof record['closedAt'] === 'string') {
      this.closedAt.set(record['closedAt']);
    }
  }

  reset(): void {
    this.outcome.set('');
    this.descriptions.set({ ...EMPTY_DESCRIPTIONS });
    this.closedAt.set('');
  }
}

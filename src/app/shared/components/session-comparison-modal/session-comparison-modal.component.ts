import { Component, HostListener, OnDestroy, computed, effect, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { SessionComparisonService } from '@services/session-comparison.service';
import { EncountersService } from '@services/encounters.service';
import { TemplatesService } from '@services/templates.service';
import { EncounterInterface } from '@interfaces/encounter';

@Component({
  selector: 'app-session-comparison-modal',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './session-comparison-modal.component.html',
  styleUrl: './session-comparison-modal.component.scss',
})
export class SessionComparisonModalComponent implements OnDestroy {
  readonly comparisonService = inject(SessionComparisonService);
  readonly encountersService = inject(EncountersService);
  readonly templatesService = inject(TemplatesService);

  readonly labels = this.templatesService.activeTerminology;
  readonly isOpen = this.comparisonService.isComparisonModalOpen;
  readonly comparison = this.comparisonService.comparisonData;
  readonly history = this.encountersService.patientHistory;
  readonly baseline = this.comparisonService.baselineEncounter;
  readonly immediate = this.comparisonService.immediatePreviousEncounter;

  readonly otherSessions = computed<EncounterInterface[]>(() => {
    const active = this.encountersService.activeEncounter();
    const list = this.history();
    const filtered = active ? list.filter((e) => e.enc_uuid !== active.enc_uuid) : list;
    return [...filtered].sort((a, b) => (b.enc_number ?? 0) - (a.enc_number ?? 0));
  });

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (typeof document !== 'undefined') {
        document.body.classList.toggle('comparison-modal-open', open);
      }
    });
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('comparison-modal-open');
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.close();
    }
  }

  close(): void {
    this.comparisonService.closeComparison();
  }

  selectPreviousSession(enc: EncounterInterface): void {
    this.comparisonService.selectPrevious(enc);
  }

  onSelectSessionChange(event: Event): void {
    const uuid = (event.target as HTMLSelectElement).value;
    const match = this.history().find((e) => e.enc_uuid === uuid);
    if (match) {
      this.selectPreviousSession(match);
    }
  }

  compareToBaseline(): void {
    const base = this.baseline();
    if (base) {
      this.comparisonService.selectPrevious(base);
    }
  }

  compareToImmediate(): void {
    const imm = this.immediate();
    if (imm) {
      this.comparisonService.selectPrevious(imm);
    }
  }
}

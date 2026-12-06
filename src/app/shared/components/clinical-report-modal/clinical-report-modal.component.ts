import { Component, HostListener, OnDestroy, computed, effect, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ClinicalReportService } from '@services/clinical-report.service';
import { TemplatesService } from '@services/templates.service';
import { DynamicFormComponent } from '@components/dynamic-form';
import { DynamicTemplateSchema } from '@interfaces/dynamic-form';

@Component({
  selector: 'app-clinical-report-modal',
  standalone: true,
  imports: [CommonModule, DatePipe, DynamicFormComponent],
  templateUrl: './clinical-report-modal.component.html',
  styleUrl: './clinical-report-modal.component.scss',
})
export class ClinicalReportModalComponent implements OnDestroy {
  readonly reportService = inject(ClinicalReportService);
  readonly templatesService = inject(TemplatesService);

  readonly labels = this.templatesService.activeTerminology;
  readonly isOpen = this.reportService.isReportModalOpen;
  readonly report = this.reportService.activeReportData;

  readonly activeTemplateSchema = computed<DynamicTemplateSchema | null>(() => {
    const schema = this.templatesService.activeTemplate()?.tpl_schema as any;
    return schema?.stages ? schema : null;
  });

  readonly hasCalculatedScores = computed<boolean>(() => {
    const scores = this.report()?.calculatedScores;
    if (!scores) return false;
    return (
      (scores['iciq_score'] !== null && scores['iciq_score'] !== undefined) ||
      (scores['oxford_grade'] !== null && scores['oxford_grade'] !== undefined) ||
      (scores['perfect_power'] !== null && scores['perfect_power'] !== undefined) ||
      (scores['bristol_type'] !== null && scores['bristol_type'] !== undefined) ||
      Boolean(scores['popq_stage']) ||
      Boolean(scores['caufriez_test']) ||
      (scores['avg_void_24h'] !== null && scores['avg_void_24h'] !== undefined) ||
      (scores['pgi_improvement'] !== null &&
        scores['pgi_improvement'] !== undefined &&
        scores['pgi_improvement'] !== '')
    );
  });

  getIciqSeverityLabel(): string {
    const severity = this.report()?.calculatedScores?.['iciq_severity'];
    if (typeof severity === 'string' && severity.trim().length > 0) {
      return severity;
    }
    if (
      severity &&
      typeof severity === 'object' &&
      typeof severity.label === 'string' &&
      severity.label.trim().length > 0
    ) {
      return severity.label;
    }
    return 'Score Total';
  }

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (typeof document !== 'undefined') {
        document.body.classList.toggle('report-modal-open', open);
      }
    });
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('report-modal-open');
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.close();
    }
  }

  close(): void {
    this.reportService.closeReport();
  }

  print(): void {
    this.reportService.printReport();
  }
}

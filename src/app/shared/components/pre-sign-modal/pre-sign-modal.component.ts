import { Component, HostListener, OnDestroy, effect, inject, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PreSignAuditService } from '@services/pre-sign-audit.service';
import { PreSignValidationItem } from '@interfaces/encounter';

@Component({
  selector: 'app-pre-sign-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pre-sign-modal.component.html',
  styleUrl: './pre-sign-modal.component.scss',
})
export class PreSignModalComponent implements OnDestroy {
  readonly auditService = inject(PreSignAuditService);

  readonly isOpen = this.auditService.isPreSignModalOpen;
  readonly report = this.auditService.auditReport;
  readonly context = this.auditService.currentContext;

  readonly stageNavigate = output<number>();

  constructor() {
    effect(() => {
      const open = this.isOpen();
      if (typeof document !== 'undefined') {
        document.body.classList.toggle('pre-sign-modal-open', open);
      }
    });
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('pre-sign-modal-open');
    }
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.close();
    }
  }

  close(): void {
    this.auditService.closePreSignModal();
  }

  confirm(): void {
    this.auditService.confirmSignature();
  }

  goToStage(stageId?: number): void {
    if (stageId !== undefined && stageId > 0) {
      this.stageNavigate.emit(stageId);
      this.close();
    }
  }

  getCategoryLabel(category: string): string {
    switch (category) {
      case 'LEGAL_ADMIN':
        return 'Requisitos Médico-Legales y Administrativos';
      case 'CLINICAL_CORE':
        return 'Conducta Clínica Fundamental';
      case 'CLINICAL_SCORES':
        return 'Escalas Clínicas y Evaluación Funcional';
      default:
        return 'Validaciones Generales';
    }
  }

  trackByItemId(_: number, item: PreSignValidationItem): string {
    return item.id;
  }
}

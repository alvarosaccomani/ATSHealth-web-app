import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { PreSignAuditReport, PreSignValidationItem } from '@interfaces/encounter';

export interface PreSignAuditContext {
  patient: any;
  practitioner: any;
  consultReason?: string | null;
  consultDate?: string | null;
  treatments?: any[];
  s1Data?: any;
  s2Data?: any;
  s3Data?: any;
  s4Data?: any;
  dynamicData?: Record<string, any>;
  isDynamicEngine?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class PreSignAuditService {
  readonly isPreSignModalOpen = signal<boolean>(false);
  readonly auditReport = signal<PreSignAuditReport | null>(null);
  readonly currentContext = signal<PreSignAuditContext | null>(null);

  readonly onConfirmedSignature$ = new Subject<void>();

  runAudit(ctx: PreSignAuditContext): PreSignAuditReport {
    this.currentContext.set(ctx);
    const items: PreSignValidationItem[] = [];

    // 1. REQUISITOS LEGALES / ADMINISTRATIVOS
    // Identificación del Paciente
    const hasPatientDoc = !!(ctx.patient?.pat_documentnumber && String(ctx.patient.pat_documentnumber).trim());
    items.push({
      id: 'patient_identity',
      label: 'Identificación fehaciente del paciente',
      category: 'LEGAL_ADMIN',
      stageId: 0,
      severity: hasPatientDoc ? 'valid' : 'warning',
      message: hasPatientDoc
        ? `Documento registrado: ${ctx.patient.pat_documentnumber}`
        : 'El paciente no posee número de documento registrado (se utilizará identificador del sistema).',
      isBlocking: false,
    });

    // Profesional Actuante Autenticado
    const hasPractitioner = !!(
      ctx.practitioner?.usr_uuid &&
      (ctx.practitioner?.usr_name || ctx.practitioner?.usr_surname)
    );
    items.push({
      id: 'practitioner_identity',
      label: 'Profesional firmante autenticado',
      category: 'LEGAL_ADMIN',
      stageId: 0,
      severity: hasPractitioner ? 'valid' : 'error',
      message: hasPractitioner
        ? `Firma acreditada por Lic. ${ctx.practitioner.usr_name || ''} ${ctx.practitioner.usr_surname || ''}`.trim()
        : 'No se detectó un usuario profesional autenticado en la sesión activa.',
      isBlocking: !hasPractitioner,
    });

    // 2. REQUISITOS CLÍNICOS FUNDAMENTALES (CLINICAL_CORE)
    // Motivo de Consulta
    const reason = (ctx.consultReason || '').trim();
    const hasReason = reason.length >= 3;
    items.push({
      id: 'consult_reason',
      label: 'Motivo de consulta registrado',
      category: 'CLINICAL_CORE',
      stageId: 0,
      severity: hasReason ? 'valid' : 'error',
      message: hasReason
        ? `Registrado: "${reason.length > 50 ? reason.slice(0, 47) + '...' : reason}"`
        : 'Es obligatorio asentar el motivo o síntoma principal que motivó la consulta médica/kinésica.',
      isBlocking: !hasReason,
    });

    // Plan de Tratamiento o Conducta Terapéutica
    const hasTreatments = Array.isArray(ctx.treatments) && ctx.treatments.length > 0;
    const hasStage3Objectives = !!(ctx.s3Data?.['therapeuticGoal'] || ctx.s3Data?.['homeIndications']);
    const hasPlan = hasTreatments || hasStage3Objectives;
    items.push({
      id: 'treatment_plan',
      label: 'Conducta terapéutica o plan de tratamiento',
      category: 'CLINICAL_CORE',
      stageId: 3,
      severity: hasPlan ? 'valid' : 'error',
      message: hasPlan
        ? hasTreatments
          ? `${ctx.treatments?.length} modalidad(es) o prescripción(es) registrada(s)`
          : 'Objetivos terapéuticos documentados'
        : 'No se definió ninguna indicación, prescripción o conducta terapéutica para esta sesión.',
      isBlocking: !hasPlan,
    });

    // 3. CONSISTENCIA DE ESCALAS Y EVALUACIÓN FÍSICA (CLINICAL_SCORES)
    // Evaluación Muscular / Oxford
    const oxford = ctx.s2Data?.['oxfordGrade'];
    const hasOxford = oxford !== undefined && oxford !== null && String(oxford).trim() !== '';
    items.push({
      id: 'oxford_grade',
      label: 'Graduación muscular suelo pélvico (Oxford)',
      category: 'CLINICAL_SCORES',
      stageId: 2,
      severity: hasOxford ? 'valid' : 'warning',
      message: hasOxford
        ? `Grado Oxford registrado: ${oxford}/5`
        : 'No se registró la graduación muscular de Oxford (recomendado para evaluación funcional).',
      isBlocking: false,
    });

    // Cuestionario de Incontinencia / ICIQ
    const iciqScore = ctx.s1Data?.['iciq']?.score;
    const hasIciq = iciqScore !== undefined && iciqScore !== null;
    items.push({
      id: 'iciq_score',
      label: 'Cuestionario de Severidad ICIQ-SF',
      category: 'CLINICAL_SCORES',
      stageId: 1,
      severity: hasIciq ? 'valid' : 'warning',
      message: hasIciq
        ? `Score ICIQ-SF computado: ${iciqScore} puntos`
        : 'El cuestionario de incontinencia urinaria no fue completado o no se computó puntaje.',
      isBlocking: false,
    });

    // Evolución SOAP / Cierre de Sesión
    const soapPlan = ctx.s4Data?.['soap']?.plan || ctx.s4Data?.['soap']?.assessment;
    const hasSoap = !!(soapPlan && String(soapPlan).trim().length > 0);
    items.push({
      id: 'evolution_soap',
      label: 'Evolución clínica o nota SOAP',
      category: 'CLINICAL_CORE',
      stageId: 4,
      severity: hasSoap ? 'valid' : 'warning',
      message: hasSoap
        ? 'Nota de evolución clínica debidamente documentada'
        : 'No se detalló evolución o síntesis SOAP para la sesión actual.',
      isBlocking: false,
    });

    const errorsCount = items.filter((it) => it.severity === 'error').length;
    const warningsCount = items.filter((it) => it.severity === 'warning').length;
    const passedCount = items.filter((it) => it.severity === 'valid').length;

    const report: PreSignAuditReport = {
      canSign: errorsCount === 0,
      errorsCount,
      warningsCount,
      passedCount,
      items,
      auditedAt: new Date().toISOString(),
    };

    this.auditReport.set(report);
    return report;
  }

  openPreSignModal(): void {
    this.isPreSignModalOpen.set(true);
  }

  closePreSignModal(): void {
    this.isPreSignModalOpen.set(false);
  }

  confirmSignature(): void {
    const report = this.auditReport();
    if (!report?.canSign) return;
    this.closePreSignModal();
    this.onConfirmedSignature$.next();
  }
}

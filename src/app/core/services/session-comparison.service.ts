import { Injectable, computed, inject, signal } from '@angular/core';
import { EncountersService } from '@services/encounters.service';
import {
  EncounterInterface,
  SessionComparisonData,
  SessionMetricDiff,
} from '@interfaces/encounter';

@Injectable({
  providedIn: 'root',
})
export class SessionComparisonService {
  private readonly encountersService = inject(EncountersService);

  readonly isComparisonModalOpen = signal<boolean>(false);
  readonly selectedPreviousEncounter = signal<EncounterInterface | null>(null);

  /**
   * @description Sesión inmediatamente anterior a la activa en el historial clínico.
   */
  readonly immediatePreviousEncounter = computed<EncounterInterface | null>(() => {
    const history = this.encountersService.patientHistory();
    const active = this.encountersService.activeEncounter();

    if (!history || history.length === 0) return null;

    if (!active) {
      // Si no hay activa, la primera del historial es la previa
      return history[0] || null;
    }

    // Buscar la sesión con enc_number inmediatamente menor o la subsiguiente cronológica
    const currentNum = active.enc_number;
    if (currentNum && currentNum > 1) {
      const match = history.find((e) => e.enc_number === currentNum - 1);
      if (match) return match;
    }

    // Si no coincide por número, buscar la que sigue en el listado excluyendo la activa
    return history.find((e) => e.enc_uuid !== active.enc_uuid) || null;
  });

  /**
   * @description Sesión basal (#1) del paciente, para comparativas a largo plazo.
   */
  readonly baselineEncounter = computed<EncounterInterface | null>(() => {
    const history = this.encountersService.patientHistory();
    if (!history || history.length === 0) return null;
    return history.find((e) => e.enc_number === 1) || history[history.length - 1] || null;
  });

  /**
   * @description Texto de lo planificado en la sesión previa ("nextSessionPlan") para la sesión actual.
   */
  readonly plannedForToday = computed<string | null>(() => {
    const prev = this.immediatePreviousEncounter();
    if (!prev) return null;
    const plan = prev.encounter_data?.encd_formdata?.['treatment_plan'];
    return (
      plan?.currentSession?.nextSessionPlan ||
      plan?.nextSessionPlan ||
      null
    );
  });

  /**
   * @description Sesión anterior efectiva a comparar (la seleccionada manualmente o por defecto la inmediata).
   */
  readonly activeComparisonPrevious = computed<EncounterInterface | null>(() => {
    return this.selectedPreviousEncounter() ?? this.immediatePreviousEncounter();
  });

  /**
   * @description Datos consolidados y métricas comparadas en paralelo.
   */
  readonly comparisonData = computed<SessionComparisonData | null>(() => {
    const prev = this.activeComparisonPrevious();
    const curr = this.encountersService.activeEncounter();

    if (!prev && !curr) {
      return null;
    }

    const prevScores = prev?.encounter_data?.encd_calculatedscores || {};
    const currScores = curr?.encounter_data?.encd_calculatedscores || {};

    const prevForm = prev?.encounter_data?.encd_formdata || {};
    const currForm = curr?.encounter_data?.encd_formdata || {};

    const prevPlan = prevForm['treatment_plan'] || {};
    const currPlan = currForm['treatment_plan'] || {};

    const metrics: SessionMetricDiff[] = [];

    // 1. Escala de Oxford (Fuerza muscular: 0 a 5, mayor es mejor)
    const prevOxford = prevScores['oxford_grade'] ?? prevForm['physical_exam']?.oxfordGrade ?? null;
    const currOxford = currScores['oxford_grade'] ?? currForm['physical_exam']?.oxfordGrade ?? null;
    if (prevOxford !== null || currOxford !== null) {
      const p = prevOxford !== null ? Number(prevOxford) : null;
      const c = currOxford !== null ? Number(currOxford) : null;
      let trend: 'improved' | 'worsened' | 'stable' | 'neutral' = 'neutral';
      let deltaText: string | undefined;

      if (p !== null && c !== null) {
        if (c > p) {
          trend = 'improved';
          deltaText = `+${c - p} grados (Mejoría motora)`;
        } else if (c < p) {
          trend = 'worsened';
          deltaText = `${c - p} grados (Fatiga/Disminución)`;
        } else {
          trend = 'stable';
          deltaText = 'Mantiene fuerza basal';
        }
      }

      metrics.push({
        key: 'oxford',
        label: 'Fuerza Muscular (Escala de Oxford)',
        previousValue: p !== null ? `Grado ${p} / 5` : 'No evaluado',
        currentValue: c !== null ? `Grado ${c} / 5` : 'En curso',
        trend,
        deltaText,
      });
    }

    // 2. Esquema PERFECT (Power, Endurance, Repetitions, Fast)
    const prevPerfect = prevScores['perfect_power'] ?? prevForm['physical_exam']?.perfect?.power ?? null;
    const currPerfect = currScores['perfect_power'] ?? currForm['physical_exam']?.perfect?.power ?? null;
    if (prevPerfect !== null || currPerfect !== null) {
      const p = prevPerfect !== null ? Number(prevPerfect) : null;
      const c = currPerfect !== null ? Number(currPerfect) : null;
      let trend: 'improved' | 'worsened' | 'stable' | 'neutral' = 'neutral';
      if (p !== null && c !== null) {
        trend = c > p ? 'improved' : (c < p ? 'worsened' : 'stable');
      }
      metrics.push({
        key: 'perfect_power',
        label: 'PERFECT - P (Power / Contracción máxima)',
        previousValue: p !== null ? `P: ${p}` : '-',
        currentValue: c !== null ? `P: ${c}` : '-',
        trend,
      });
    }

    // 3. ICIQ-UI SF (Incontinencia: 0 a 21, menor es mejor)
    const prevIciq = prevScores['iciq_score'] ?? prevForm['anamnesis']?.iciq?.score ?? null;
    const currIciq = currScores['iciq_score'] ?? currForm['anamnesis']?.iciq?.score ?? null;
    if (prevIciq !== null || currIciq !== null) {
      const p = prevIciq !== null ? Number(prevIciq) : null;
      const c = currIciq !== null ? Number(currIciq) : null;
      let trend: 'improved' | 'worsened' | 'stable' | 'neutral' = 'neutral';
      let deltaText: string | undefined;

      if (p !== null && c !== null) {
        const diff = p - c; // Disminuir score = mejoría
        if (diff > 0) {
          trend = 'improved';
          deltaText = `-${diff} pts (Reducción de severidad)`;
        } else if (diff < 0) {
          trend = 'worsened';
          deltaText = `+${Math.abs(diff)} pts (Incremento de escapes)`;
        } else {
          trend = 'stable';
          deltaText = 'Score idéntico';
        }
      }

      metrics.push({
        key: 'iciq',
        label: 'Cuestionario ICIQ-UI SF (Impacto Incontinencia)',
        previousValue: p !== null ? `${p} / 21` : '-',
        currentValue: c !== null ? `${c} / 21` : '-',
        trend,
        deltaText,
      });
    }

    // 4. Diario Miccional (Escapes registrados)
    const prevLeaks =
      prevScores['total_leaks_3days'] ??
      prevForm['anamnesis']?.diary?.globalSummary?.totalLeaks3Days ??
      prevForm['anamnesis']?.diary?.totals?.totalLeaks ??
      null;
    const currLeaks =
      currScores['total_leaks_3days'] ??
      currForm['anamnesis']?.diary?.globalSummary?.totalLeaks3Days ??
      currForm['anamnesis']?.diary?.totals?.totalLeaks ??
      null;
    if (prevLeaks !== null || currLeaks !== null) {
      const p = prevLeaks !== null ? Number(prevLeaks) : null;
      const c = currLeaks !== null ? Number(currLeaks) : null;
      let trend: 'improved' | 'worsened' | 'stable' | 'neutral' = 'neutral';
      if (p !== null && c !== null) {
        trend = c < p ? 'improved' : (c > p ? 'worsened' : 'stable');
      }
      metrics.push({
        key: 'leaks',
        label: 'Diario Miccional: Escapes en 3 días',
        previousValue: p !== null ? `${p} escapes` : '-',
        currentValue: c !== null ? `${c} escapes` : '-',
        trend,
        deltaText: p !== null && c !== null ? `${c - p > 0 ? '+' : ''}${c - p} escapes` : undefined,
      });
    }

    // 5. Test de Caufriez (Tono abdominal)
    const prevCaufriez = prevScores['caufriez_test'] ?? prevForm['physical_exam']?.posture?.caufriez ?? null;
    const currCaufriez = currScores['caufriez_test'] ?? currForm['physical_exam']?.posture?.caufriez ?? null;
    if (prevCaufriez || currCaufriez) {
      let trend: 'improved' | 'worsened' | 'stable' | 'neutral' = 'neutral';
      if (prevCaufriez === 'Positivo (Incompetente)' && currCaufriez === 'Negativo (Normotónico)') {
        trend = 'improved';
      }
      metrics.push({
        key: 'caufriez',
        label: 'Test de Caufriez (Sinergia Abdominal)',
        previousValue: prevCaufriez || 'No evaluado',
        currentValue: currCaufriez || 'No evaluado',
        trend,
      });
    }

    // 6. POP-Q Simplificado
    const prevPopq = prevScores['popq_stage'] ?? prevForm['physical_exam']?.prolapse?.globalStage ?? null;
    const currPopq = currScores['popq_stage'] ?? currForm['physical_exam']?.prolapse?.globalStage ?? null;
    if (prevPopq || currPopq) {
      metrics.push({
        key: 'popq',
        label: 'Cuantificación POP-Q (Prolapso)',
        previousValue: prevPopq || 'Sin prolapso',
        currentValue: currPopq || 'Sin prolapso',
        trend: 'neutral',
      });
    }

    // 7. Impresión Clínica Global (PGI-I)
    const currPgi = currScores['pgi_improvement'] ?? currForm['evolution']?.soap?.pgiImprovement ?? null;
    if (currPgi) {
      metrics.push({
        key: 'pgi',
        label: 'Escala PGI-I (Mejoría Subjetiva Global)',
        previousValue: 'Evaluación previa',
        currentValue: currPgi,
        trend: 'improved',
      });
    }

    return {
      previousEncounter: prev,
      currentEncounter: curr,
      previousSessionNumber: prev?.enc_number || 1,
      currentSessionNumber: curr?.enc_number || 2,
      previousDate: prev?.enc_date ? String(prev.enc_date).split('T')[0] : null,
      currentDate: curr?.enc_date ? String(curr.enc_date).split('T')[0] : new Date().toISOString().split('T')[0],
      workedInPreviousSession:
        prevPlan?.currentSession?.workedInSession || prevPlan?.workedInSession || null,
      plannedForCurrentSession:
        prevPlan?.currentSession?.nextSessionPlan || prevPlan?.nextSessionPlan || null,
      workedInCurrentSession:
        currPlan?.currentSession?.workedInSession || currPlan?.workedInSession || null,
      nextPlannedSession:
        currPlan?.currentSession?.nextSessionPlan || currPlan?.nextSessionPlan || null,
      metrics,
    };
  });

  openComparison(targetEncounter?: EncounterInterface | null): void {
    if (targetEncounter) {
      this.selectedPreviousEncounter.set(targetEncounter);
    } else {
      this.selectedPreviousEncounter.set(this.immediatePreviousEncounter());
    }
    this.isComparisonModalOpen.set(true);
  }

  closeComparison(): void {
    this.isComparisonModalOpen.set(false);
  }

  selectPrevious(enc: EncounterInterface): void {
    this.selectedPreviousEncounter.set(enc);
  }
}

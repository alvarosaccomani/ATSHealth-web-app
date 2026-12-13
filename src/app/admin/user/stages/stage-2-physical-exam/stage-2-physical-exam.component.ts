import { Component, input, output, signal, computed } from '@angular/core';
import { Clinical3dViewerComponent } from '@components/clinical-3d-viewer/clinical-3d-viewer.component';
import { EncounterStageContract, PerfectEntry, PhysicalExamFormData } from '@interfaces/encounter';
import {
  SelectedStructureEvent,
  SpecialtyAnatomyConfig,
} from '@interfaces/specialty-anatomy';

export interface OxfordItem {
  grade: number;
  label: string;
  desc: string;
}

const DEFAULT_POPQ_STAGE_0 = 'Estadio 0 (Sin prolapso)';

@Component({
  selector: 'app-stage-2-physical-exam',
  imports: [Clinical3dViewerComponent],
  templateUrl: './stage-2-physical-exam.component.html',
  styleUrl: './stage-2-physical-exam.component.scss',
})
export class Stage2PhysicalExamComponent implements EncounterStageContract<PhysicalExamFormData> {
  readonly isReadonly = input<boolean>(false);
  readonly prevStage = output<number>();
  readonly nextStage = output<number>();

  // Card A: Postural, Diaphragmatic & Abdominal Competence Evaluation
  readonly posturalEvaluation = signal<string>('');
  readonly breathingPattern = signal<string>('');
  readonly diastasisRecti = signal<string>('');
  readonly valsalvaResponse = signal<string>('');
  readonly caufriezTest = signal<string>('');
  readonly caufriezNotes = signal<string>('');

  // Card B: Palpation & Trigger Points
  readonly restingTone = signal<string>('');
  readonly triggerPoints = signal<string>('');

  // 3D Anatomical Viewer Configuration (temporarily disabled)
  readonly showPelvic3dViewer = signal<boolean>(false);
  readonly pelvic3dConfig: SpecialtyAnatomyConfig = {
    specialtyCode: 'PELVIC_FLOOR',
    modelUrl: '/assets/models/body_human.glb',
    camera: {
      position: { x: 0, y: 0.3, z: 2.2 },
      target: { x: 0, y: 0, z: 0 },
      fov: 45,
    },
    visibleMeshTokens: [
      'pubococcygeus',
      'iliococcygeus',
      'levator ani',
      'coccygeus',
      'obturator internus',
      'piriformis',
      'hip bone',
      'sacrum',
      'pelvic',
      'ilium',
      'pubis',
      'ischium',
    ],
    structures: [
      {
        meshId: 'Pubococcygeus muscle.l',
        label: 'M. Pubococcígeo Izq.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
      {
        meshId: 'Pubococcygeus muscle.r',
        label: 'M. Pubococcígeo Der.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
      {
        meshId: 'Iliococcygeus muscle.l',
        label: 'M. Iliococcígeo Izq.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
      {
        meshId: 'Iliococcygeus muscle.r',
        label: 'M. Iliococcígeo Der.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
      {
        meshId: 'Obturator internus.l',
        label: 'M. Obturador Interno Izq.',
        layerId: 'intermediate',
        evalType: 'EVA',
      },
      {
        meshId: 'Obturator internus.r',
        label: 'M. Obturador Interno Der.',
        layerId: 'intermediate',
        evalType: 'EVA',
      },
      {
        meshId: 'Coccygeus muscle.l',
        label: 'M. Coccígeo Izq.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
      {
        meshId: 'Coccygeus muscle.r',
        label: 'M. Coccígeo Der.',
        layerId: 'deep',
        evalType: 'OXFORD',
      },
    ],
    layers: [
      {
        id: 'bone',
        label: 'Plano Óseo (Pelvis)',
        defaultVisible: true,
        baseColor: '#e2dac7',
      },
      {
        id: 'intermediate',
        label: 'Plano Medio',
        defaultVisible: true,
        baseColor: '#d97706',
      },
      {
        id: 'deep',
        label: 'Plano Profundo (Elevador)',
        defaultVisible: true,
        baseColor: '#b85050',
      },
    ],
    palette: {
      bone: '#e2dac7',
      muscle: '#b85050',
      ligament: '#94a3b8',
    },
  };

  readonly active3dHighlights = signal<Record<string, string>>({});
  readonly selectedStructure = signal<SelectedStructureEvent | null>(null);

  onStructureClick(event: SelectedStructureEvent): void {
    this.selectedStructure.set(event);
  }

  // Oxford Scale
  readonly oxfordGrade = signal<number | null>(null);

  readonly oxfordGrades: OxfordItem[] = [
    { grade: 0, label: 'Grado 0', desc: 'Sin contracción' },
    { grade: 1, label: 'Grado 1', desc: 'Parpadeo / Esbozo' },
    { grade: 2, label: 'Grado 2', desc: 'Débil sin elevación' },
    { grade: 3, label: 'Grado 3', desc: 'Moderada con ascenso' },
    { grade: 4, label: 'Grado 4', desc: 'Buena contra resist.' },
    { grade: 5, label: 'Grado 5', desc: 'Fuerte / Potente' },
  ];

  // PERFECT Scheme
  readonly perfectP = signal<number | null>(null);
  readonly perfectE = signal<number | null>(null);
  readonly perfectR = signal<number | null>(null);
  readonly perfectF = signal<number | null>(null);
  readonly perfectObservations = signal<string>('');
  readonly perfectEntries = signal<PerfectEntry[]>([]);
  readonly perfectDate = signal<string>(new Date().toISOString().split('T')[0]);
  readonly perfectLabel = signal<string>('');
  readonly activePerfectId = signal<string | null>(null);

  readonly perfectSummary = computed(() => {
    const p = this.perfectP();
    const e = this.perfectE();
    const r = this.perfectR();
    const f = this.perfectF();
    if (p === null && e === null && r === null && f === null) {
      return '';
    }
    return `P:${p ?? '-'} / E:${e ?? '-'}s / R:${r ?? '-'} / F:${f ?? '-'}`;
  });

  // Pelvic Organ Prolapse Quantification (Simplified POP-Q)
  readonly hasProlapse = signal<boolean>(false);
  readonly popqAnterior = signal<string>(DEFAULT_POPQ_STAGE_0);
  readonly popqApical = signal<string>(DEFAULT_POPQ_STAGE_0);
  readonly popqPosterior = signal<string>(DEFAULT_POPQ_STAGE_0);
  readonly popqNotes = signal<string>('');

  setHasProlapse(val: boolean): void {
    this.hasProlapse.set(val);
    if (!val) {
      this.popqAnterior.set(DEFAULT_POPQ_STAGE_0);
      this.popqApical.set(DEFAULT_POPQ_STAGE_0);
      this.popqPosterior.set(DEFAULT_POPQ_STAGE_0);
      this.popqNotes.set('');
    }
  }

  readonly popqGlobalStage = computed(() => {
    if (!this.hasProlapse()) {
      return { stage: 'Estadio 0', desc: 'Sin descenso de órganos pélvicos', color: 'emerald' };
    }
    const stages = [this.popqAnterior(), this.popqApical(), this.popqPosterior()];
    if (stages.some((s) => s.includes('Estadio IV'))) {
      return { stage: 'Estadio IV', desc: 'Eversión total / Procidencia genital completa', color: 'rose' };
    }
    if (stages.some((s) => s.includes('Estadio III'))) {
      return { stage: 'Estadio III', desc: 'Descenso marcado (> 1 cm fuera del plano del himen)', color: 'amber' };
    }
    if (stages.some((s) => s.includes('Estadio II'))) {
      return { stage: 'Estadio II', desc: 'Llega al introito (± 1 cm del plano del himen)', color: 'amber' };
    }
    if (stages.some((s) => s.includes('Estadio I'))) {
      return { stage: 'Estadio I', desc: 'Descenso leve (> 1 cm sobre el plano del himen)', color: 'indigo' };
    }
    return { stage: 'Estadio 0', desc: 'Sin descenso clínico significativo', color: 'emerald' };
  });

  selectOxfordGrade(grade: number): void {
    this.oxfordGrade.set(grade);
    this.perfectP.set(grade);
  }

  private parseClampedInt(rawValue: string, min: number, max: number): number | null {
    const trimmed = rawValue.trim();
    if (trimmed === '') return null;
    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) return null;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  }

  setPerfectP(rawValue: string): void {
    const val = this.parseClampedInt(rawValue, 0, 5);
    this.perfectP.set(val);
    this.oxfordGrade.set(val);
  }

  setPerfectE(rawValue: string): void {
    this.perfectE.set(this.parseClampedInt(rawValue, 0, 10));
  }

  setPerfectR(rawValue: string): void {
    this.perfectR.set(this.parseClampedInt(rawValue, 0, 10));
  }

  setPerfectF(rawValue: string): void {
    this.perfectF.set(this.parseClampedInt(rawValue, 0, 10));
  }

  goToPrev(): void {
    this.prevStage.emit(1);
  }

  saveCurrentPerfectEntry(): void {
    if (this.isReadonly()) return;
    const id = this.activePerfectId() ?? 'perfect-' + Date.now();
    const label = this.perfectLabel().trim();
    const observations = this.perfectObservations().trim();
    const entry: PerfectEntry = {
      id,
      date: this.perfectDate() || new Date().toISOString().split('T')[0],
      ...(label ? { label } : {}),
      power: this.perfectP(),
      endurance: this.perfectE(),
      repetitions: this.perfectR(),
      fast: this.perfectF(),
      summary: this.perfectSummary(),
      ...(observations ? { observations } : {}),
    };

    const existing = this.perfectEntries();
    const idx = existing.findIndex((item) => item.id === id);
    if (idx >= 0) {
      const updated = [...existing];
      updated[idx] = entry;
      this.perfectEntries.set(updated);
    } else {
      this.perfectEntries.set([entry, ...existing]);
    }
    this.activePerfectId.set(id);
  }

  startNewPerfectEntry(): void {
    if (this.isReadonly()) return;
    this.activePerfectId.set(null);
    this.perfectDate.set(new Date().toISOString().split('T')[0]);
    this.perfectLabel.set('');
    this.perfectP.set(null);
    this.perfectE.set(null);
    this.perfectR.set(null);
    this.perfectF.set(null);
    this.perfectObservations.set('');
  }

  loadPerfectEntry(entry: PerfectEntry): void {
    this.activePerfectId.set(entry.id);
    this.perfectDate.set(entry.date || new Date().toISOString().split('T')[0]);
    this.perfectLabel.set(entry.label || '');
    this.perfectP.set(entry.power);
    this.perfectE.set(entry.endurance);
    this.perfectR.set(entry.repetitions);
    this.perfectF.set(entry.fast);
    this.perfectObservations.set(entry.observations || '');
    if (entry.power !== null) {
      this.oxfordGrade.set(entry.power);
    }
  }

  removePerfectEntry(id: string, event?: Event): void {
    event?.stopPropagation();
    if (this.isReadonly()) return;
    this.perfectEntries.update((entries) => entries.filter((item) => item.id !== id));
    if (this.activePerfectId() === id) {
      this.startNewPerfectEntry();
    }
  }

  goToNext(): void {
    this.nextStage.emit(3);
  }

  reset(): void {
    this.posturalEvaluation.set('');
    this.breathingPattern.set('');
    this.diastasisRecti.set('');
    this.valsalvaResponse.set('');
    this.caufriezTest.set('');
    this.caufriezNotes.set('');

    this.restingTone.set('');
    this.triggerPoints.set('');

    this.oxfordGrade.set(null);
    this.perfectP.set(null);
    this.perfectE.set(null);
    this.perfectR.set(null);
    this.perfectF.set(null);
    this.perfectObservations.set('');
    this.perfectEntries.set([]);
    this.perfectDate.set(new Date().toISOString().split('T')[0]);
    this.perfectLabel.set('');
    this.activePerfectId.set(null);

    this.hasProlapse.set(false);
    this.popqAnterior.set(DEFAULT_POPQ_STAGE_0);
    this.popqApical.set(DEFAULT_POPQ_STAGE_0);
    this.popqPosterior.set(DEFAULT_POPQ_STAGE_0);
    this.popqNotes.set('');

    this.active3dHighlights.set({});
    this.selectedStructure.set(null);
  }

  getData(): PhysicalExamFormData {
    const hasProlapse = this.hasProlapse();
    return {
      posture: {
        evaluation: this.posturalEvaluation(),
        breathing: this.breathingPattern(),
        diastasis: this.diastasisRecti(),
        valsalva: this.valsalvaResponse(),
        caufriez: this.caufriezTest(),
        caufriezNotes: this.caufriezNotes(),
      },
      palpation: {
        restingTone: this.restingTone(),
        triggerPoints: this.triggerPoints(),
      },
      oxfordGrade: this.oxfordGrade(),
      perfect: {
        power: this.perfectP(),
        endurance: this.perfectE(),
        repetitions: this.perfectR(),
        fast: this.perfectF(),
        summary: this.perfectSummary(),
        observations: this.perfectObservations(),
        entries: this.perfectEntries(),
      },
      prolapse: {
        present: hasProlapse,
        anterior: hasProlapse ? this.popqAnterior() : DEFAULT_POPQ_STAGE_0,
        apical: hasProlapse ? this.popqApical() : DEFAULT_POPQ_STAGE_0,
        posterior: hasProlapse ? this.popqPosterior() : DEFAULT_POPQ_STAGE_0,
        globalStage: hasProlapse ? this.popqGlobalStage().stage : 'Estadio 0',
        ...(hasProlapse && this.popqNotes() ? { notes: this.popqNotes() } : {}),
      },
      anatomical3d: {
        highlights: { ...this.active3dHighlights() },
        selectedStructure: this.selectedStructure()?.meshId ?? null,
      },
    };
  }

  hydrateData(data: Partial<PhysicalExamFormData> | Record<string, any> | null | undefined): void {
    this.reset();
    if (!data) return;

    const record = data as Record<string, any>;

    const posture = record['posture'] as Record<string, any> | undefined;
    if (posture && typeof posture === 'object') {
      if (typeof posture['evaluation'] === 'string') {
        this.posturalEvaluation.set(posture['evaluation']);
      }
      const breathing = posture['breathing'] ?? posture['breathingPattern'];
      if (typeof breathing === 'string') {
        this.breathingPattern.set(breathing);
      }
      const diastasis = posture['diastasis'] ?? posture['diastasisRecti'];
      if (typeof diastasis === 'string') {
        this.diastasisRecti.set(diastasis);
      }
      if (typeof posture['valsalva'] === 'string') {
        this.valsalvaResponse.set(posture['valsalva']);
      }
      if (typeof posture['caufriez'] === 'string') {
        this.caufriezTest.set(posture['caufriez']);
      }
      if (typeof posture['caufriezNotes'] === 'string') {
        this.caufriezNotes.set(posture['caufriezNotes']);
      }
    }

    const palpation = record['palpation'] as Record<string, any> | undefined;
    if (palpation && typeof palpation === 'object') {
      if (typeof palpation['restingTone'] === 'string') {
        this.restingTone.set(palpation['restingTone']);
      }
      if (typeof palpation['triggerPoints'] === 'string') {
        this.triggerPoints.set(palpation['triggerPoints']);
      }
    }

    if (typeof record['oxfordGrade'] === 'number' && !Number.isNaN(record['oxfordGrade'])) {
      this.oxfordGrade.set(record['oxfordGrade']);
    } else if (record['oxfordGrade'] === null) {
      this.oxfordGrade.set(null);
    }

    const perfect = record['perfect'] as Record<string, any> | undefined;
    if (perfect && typeof perfect === 'object') {
      if (typeof perfect['power'] === 'number' && !Number.isNaN(perfect['power'])) {
        this.perfectP.set(perfect['power']);
      } else if (perfect['power'] === null) {
        this.perfectP.set(null);
      }
      if (typeof perfect['endurance'] === 'number' && !Number.isNaN(perfect['endurance'])) {
        this.perfectE.set(perfect['endurance']);
      } else if (perfect['endurance'] === null) {
        this.perfectE.set(null);
      }
      if (typeof perfect['repetitions'] === 'number' && !Number.isNaN(perfect['repetitions'])) {
        this.perfectR.set(perfect['repetitions']);
      } else if (perfect['repetitions'] === null) {
        this.perfectR.set(null);
      }
      if (typeof perfect['fast'] === 'number' && !Number.isNaN(perfect['fast'])) {
        this.perfectF.set(perfect['fast']);
      } else if (perfect['fast'] === null) {
        this.perfectF.set(null);
      }
      if (typeof perfect['observations'] === 'string') {
        this.perfectObservations.set(perfect['observations']);
      }

      if (Array.isArray(perfect['entries'])) {
        const sanitizedEntries: PerfectEntry[] = perfect['entries']
          .filter((item: any): item is Record<string, any> => item && typeof item === 'object')
          .map((item: Record<string, any>, index: number) => {
            const p = typeof item['power'] === 'number' && !Number.isNaN(item['power']) ? item['power'] : null;
            const e = typeof item['endurance'] === 'number' && !Number.isNaN(item['endurance']) ? item['endurance'] : null;
            const r = typeof item['repetitions'] === 'number' && !Number.isNaN(item['repetitions']) ? item['repetitions'] : null;
            const f = typeof item['fast'] === 'number' && !Number.isNaN(item['fast']) ? item['fast'] : null;
            const summary =
              typeof item['summary'] === 'string' && item['summary']
                ? item['summary']
                : p === null && e === null && r === null && f === null
                  ? ''
                  : `P:${p ?? '-'} / E:${e ?? '-'}s / R:${r ?? '-'} / F:${f ?? '-'}`;
            return {
              id: typeof item['id'] === 'string' && item['id'] ? item['id'] : `perfect-${index}`,
              date: typeof item['date'] === 'string' && item['date'] ? item['date'] : new Date().toISOString().split('T')[0],
              ...(typeof item['label'] === 'string' && item['label'] ? { label: item['label'] } : {}),
              power: p,
              endurance: e,
              repetitions: r,
              fast: f,
              summary,
              ...(typeof item['observations'] === 'string' && item['observations'] ? { observations: item['observations'] } : {}),
            };
          });
        this.perfectEntries.set(sanitizedEntries);
        if (
          sanitizedEntries.length > 0 &&
          this.perfectP() === null &&
          this.perfectE() === null &&
          this.perfectR() === null &&
          this.perfectF() === null
        ) {
          this.loadPerfectEntry(sanitizedEntries[0]);
        }
      } else if (
        this.perfectP() !== null ||
        this.perfectE() !== null ||
        this.perfectR() !== null ||
        this.perfectF() !== null ||
        this.perfectObservations().trim().length > 0
      ) {
        const legacyObs = this.perfectObservations().trim();
        this.perfectEntries.set([
          {
            id: 'perfect-legacy',
            date: new Date().toISOString().split('T')[0],
            power: this.perfectP(),
            endurance: this.perfectE(),
            repetitions: this.perfectR(),
            fast: this.perfectF(),
            summary: this.perfectSummary(),
            ...(legacyObs ? { observations: legacyObs } : {}),
          },
        ]);
        this.activePerfectId.set('perfect-legacy');
      }
    }

    const prolapse = record['prolapse'] as Record<string, any> | undefined;
    if (prolapse && typeof prolapse === 'object') {
      if (typeof prolapse['present'] === 'boolean') {
        this.hasProlapse.set(prolapse['present']);
      }
      if (typeof prolapse['anterior'] === 'string') {
        this.popqAnterior.set(prolapse['anterior']);
      }
      if (typeof prolapse['apical'] === 'string') {
        const apical =
          prolapse['apical'] === 'Estadio 0 (Posición anatómica normal)'
            ? DEFAULT_POPQ_STAGE_0
            : prolapse['apical'];
        this.popqApical.set(apical);
      }
      if (typeof prolapse['posterior'] === 'string') {
        this.popqPosterior.set(prolapse['posterior']);
      }
      if (typeof prolapse['notes'] === 'string') {
        this.popqNotes.set(prolapse['notes']);
      }
    }

    const anatomical3d = record['anatomical3d'] as Record<string, any> | undefined;
    if (anatomical3d && typeof anatomical3d === 'object') {
      const highlights = anatomical3d['highlights'];
      if (highlights && typeof highlights === 'object' && !Array.isArray(highlights)) {
        const sanitized: Record<string, string> = {};
        for (const [key, value] of Object.entries(highlights)) {
          if (typeof value === 'string') {
            sanitized[key] = value;
          }
        }
        this.active3dHighlights.set(sanitized);
      }

      const selectedId = anatomical3d['selectedStructure'];
      if (typeof selectedId === 'string' && selectedId.trim()) {
        const match = this.pelvic3dConfig.structures.find(
          (s) => s.meshId === selectedId || s.label === selectedId
        );
        if (match) {
          this.selectedStructure.set({
            meshId: match.meshId,
            label: match.label,
            originalColor: 0,
            evalType: match.evalType,
            layerId: match.layerId,
          });
        }
      }
    }
  }
}

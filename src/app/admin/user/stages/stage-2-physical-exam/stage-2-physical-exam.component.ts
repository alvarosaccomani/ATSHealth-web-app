import { Component, input, output, signal, computed } from '@angular/core';
import { Clinical3dViewerComponent } from '@components/clinical-3d-viewer/clinical-3d-viewer.component';
import {
  SelectedStructureEvent,
  SpecialtyAnatomyConfig,
} from '@interfaces/specialty-anatomy';

export interface OxfordItem {
  grade: number;
  label: string;
  desc: string;
}

@Component({
  selector: 'app-stage-2-physical-exam',
  imports: [Clinical3dViewerComponent],
  templateUrl: './stage-2-physical-exam.component.html',
  styleUrl: './stage-2-physical-exam.component.scss',
})
export class Stage2PhysicalExamComponent {
  readonly isReadonly = input<boolean>(false);
  readonly prevStage = output<number>();
  readonly nextStage = output<number>();

  // Evaluación Postural, Diafragmática & Competencia Abdominal
  readonly posturalEvaluation = signal<string>(
    'Hiperlordosis lumbar compensatoria, anteversión pélvica moderada (~15°). Cierre costal inferior disminuido en espiración.'
  );
  readonly breathingPattern = signal<string>('Bloqueo inspiratorio / Hipertonía diafragmática');
  readonly diastasisRecti = signal<string>('2.5 cm supraumbilical / 1.8 cm infraumbilical (blandura de línea alba)');
  readonly valsalvaResponse = signal<string>('Incompetente (abombamiento perineal y escape visible)');
  readonly caufriezTest = signal<string>('Incompetente / Abombamiento (sinergia negativa, descenso perineal)');
  readonly caufriezNotes = signal<string>('Falta de co-activación refleja del transverso profundo durante el esfuerzo.');

  // Configuración de visor 3D para Suelo Pélvico con Universal Model y Mesh Whitelisting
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

  readonly active3dHighlights = signal<Record<string, string>>({
    'Pubococcygeus muscle.l': '#ef4444',
    'Obturator internus.l': '#f97316',
  });

  readonly selectedStructure = signal<SelectedStructureEvent | null>(null);

  onStructureClick(event: SelectedStructureEvent): void {
    this.selectedStructure.set(event);
  }

  // Escala Oxford
  readonly oxfordGrade = signal<number>(2);

  readonly oxfordGrades: OxfordItem[] = [
    { grade: 0, label: 'Grado 0', desc: 'Sin contracción' },
    { grade: 1, label: 'Grado 1', desc: 'Parpadeo / Esbozo' },
    { grade: 2, label: 'Grado 2', desc: 'Débil sin elevación' },
    { grade: 3, label: 'Grado 3', desc: 'Moderada con ascenso' },
    { grade: 4, label: 'Grado 4', desc: 'Buena contra resist.' },
    { grade: 5, label: 'Grado 5', desc: 'Fuerte / Potente' },
  ];

  // Esquema PERFECT
  readonly perfectP = signal<number>(2);
  readonly perfectE = signal<number>(4);
  readonly perfectR = signal<number>(3);
  readonly perfectF = signal<number>(4);

  // Estadificación de Prolapso de Órganos Pélvicos (POP-Q Simplificado)
  readonly hasProlapse = signal<boolean>(false);
  readonly popqAnterior = signal<string>('Estadio I (> 1 cm sobre el himen)');
  readonly popqApical = signal<string>('Estadio 0 (Posición anatómica normal)');
  readonly popqPosterior = signal<string>('Estadio 0 (Sin prolapso)');
  readonly popqNotes = signal<string>('');

  setHasProlapse(val: boolean): void {
    this.hasProlapse.set(val);
    if (!val) {
      this.popqAnterior.set('Estadio 0 (Sin prolapso)');
      this.popqApical.set('Estadio 0 (Posición anatómica normal)');
      this.popqPosterior.set('Estadio 0 (Sin prolapso)');
      this.popqNotes.set('');
    } else if (this.popqAnterior() === 'Estadio 0 (Sin prolapso)') {
      this.popqAnterior.set('Estadio I (> 1 cm sobre el himen)');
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

  goToPrev(): void {
    this.prevStage.emit(1);
  }

  goToNext(): void {
    this.nextStage.emit(3);
  }

  getData(): Record<string, any> {
    return {
      posture: {
        evaluation: this.posturalEvaluation(),
        breathingPattern: this.breathingPattern(),
        diastasisRecti: this.diastasisRecti(),
        valsalva: this.valsalvaResponse(),
        caufriez: this.caufriezTest(),
        caufriezNotes: this.caufriezNotes(),
      },
      oxfordGrade: this.oxfordGrade(),
      perfect: {
        power: this.perfectP(),
        endurance: this.perfectE(),
        repetitions: this.perfectR(),
        fast: this.perfectF(),
      },
      prolapse: {
        present: this.hasProlapse(),
        anterior: this.popqAnterior(),
        apical: this.popqApical(),
        posterior: this.popqPosterior(),
        globalStage: this.popqGlobalStage().stage,
        notes: this.popqNotes(),
      },
    };
  }

  hydrateData(data: Record<string, any>): void {
    if (!data) return;
    if (data['posture']) {
      const p = data['posture'];
      if (typeof p.evaluation === 'string') this.posturalEvaluation.set(p.evaluation);
      if (typeof p.breathingPattern === 'string') this.breathingPattern.set(p.breathingPattern);
      if (typeof p.diastasisRecti === 'string') this.diastasisRecti.set(p.diastasisRecti);
      if (typeof p.valsalva === 'string') this.valsalvaResponse.set(p.valsalva);
      if (typeof p.caufriez === 'string') this.caufriezTest.set(p.caufriez);
      if (typeof p.caufriezNotes === 'string') this.caufriezNotes.set(p.caufriezNotes);
    }
    if (data['prolapse']) {
      const pr = data['prolapse'];
      if (typeof pr.present === 'boolean') this.hasProlapse.set(pr.present);
      if (typeof pr.anterior === 'string') this.popqAnterior.set(pr.anterior);
      if (typeof pr.apical === 'string') this.popqApical.set(pr.apical);
      if (typeof pr.posterior === 'string') this.popqPosterior.set(pr.posterior);
      if (typeof pr.notes === 'string') this.popqNotes.set(pr.notes);
    }
    if (typeof data['oxfordGrade'] === 'number') {
      this.oxfordGrade.set(data['oxfordGrade']);
    }
    if (data['perfect']) {
      if (typeof data['perfect'].power === 'number') this.perfectP.set(data['perfect'].power);
      if (typeof data['perfect'].endurance === 'number') this.perfectE.set(data['perfect'].endurance);
      if (typeof data['perfect'].repetitions === 'number') this.perfectR.set(data['perfect'].repetitions);
      if (typeof data['perfect'].fast === 'number') this.perfectF.set(data['perfect'].fast);
    }
  }
}

export const PELVI_EVAL_V3_PRESET = {
  "templateId": "tpl_pelvic_floor_v2",
  "name": "Fisioterapia & Rehabilitación de Piso Pélvico",
  "code": "PELVI_EVAL",
  "specialty": "Uroginecología, Urología & Coloproctología",
  "version": "2.4.0",
  "icon": "fa-person-breastfeeding",
  "description": "Plantilla clínica integral de Piso Pélvico con anamnesis obstétrica/urológica, ICIQ-UI SF, Bristol, diario miccional, esquema PERFECT, visor 3D anatómico, modalidades de tratamiento y curvas evolutivas.",
  "terminology": {
    "encounterSingular": "Sesión",
    "encounterPlural": "Sesiones",
    "encounterGender": "f",
    "treatmentSingular": "Tratamiento",
    "treatmentPlural": "Tratamientos",
    "treatmentGender": "m"
  },
  "stages": [
    {
      "id": "stage_anamnesis",
      "stepNumber": 1,
      "title": "Anamnesis & Tests Validados",
      "description": "Comorbilidades, cuestionarios validados (ICIQ-UI SF, Bristol), diario miccional y consentimiento informado.",
      "sections": [
        {
          "id": "sec_patient_core",
          "title": "Filiación & Motivo Principal de Consulta",
          "icon": "fa-user-circle",
          "columns": 4,
          "fields": [
            {
              "id": "biological_sex",
              "label": "Sexo Biológico",
              "type": "select",
              "options": [
                {
                  "label": "Femenino (Perfil Gineco-Obstétrico)",
                  "value": "femenino"
                },
                {
                  "label": "Masculino (Perfil Urológico / Andrológico)",
                  "value": "masculino"
                }
              ],
              "defaultValue": "femenino"
            },
            {
              "id": "consult_reason",
              "label": "Motivo Principal de Consulta",
              "type": "text",
              "placeholder": "Ej: Pérdidas involuntarias de orina al toser...",
              "defaultValue": "Incontinencia urinaria de esfuerzo en el postparto."
            },
            {
              "id": "consult_job",
              "label": "Ocupación & Carga Física",
              "type": "text",
              "placeholder": "Ej: Docente, bipedestación prolongada...",
              "defaultValue": "Docente (bipedestación prolongada > 5h/día, esfuerzos vocales)."
            },
            {
              "id": "consult_goal",
              "label": "Expectativa / Objetivo del Paciente",
              "type": "text",
              "placeholder": "Ej: Retomar actividad deportiva sin escapes...",
              "defaultValue": "Retomar actividad física y deportiva sin escapes involuntarios."
            }
          ]
        },
        {
          "id": "sec_preexisting",
          "title": "Comorbilidades & Factores de Riesgo Sistémicos",
          "icon": "fa-notes-medical",
          "columns": 3,
          "fields": [
            {
              "id": "chk_diabetes",
              "label": "Diabetes Mellitus (I / II / Gestacional)",
              "type": "checkbox",
              "defaultValue": false
            },
            {
              "id": "chk_laxity",
              "label": "Hiperlaxitud Articular (Beighton ≥ 4)",
              "type": "checkbox",
              "defaultValue": true
            },
            {
              "id": "chk_obesity",
              "label": "Sobrepeso / Obesidad (IMC > 27)",
              "type": "checkbox",
              "defaultValue": true
            },
            {
              "id": "chk_respiratory",
              "label": "Asma / Tos Crónica de esfuerzo",
              "type": "checkbox",
              "defaultValue": false
            },
            {
              "id": "chk_spine",
              "label": "Lumbopelvialgia / Hernia Discal previa",
              "type": "checkbox",
              "defaultValue": true
            },
            {
              "id": "patient_meds",
              "label": "Fármacos con impacto en detrusor/colágeno",
              "type": "text",
              "defaultValue": "Levotiroxina 50mcg. Sin diuréticos."
            },
            {
              "id": "other_comorbidities",
              "type": "text",
              "label": "Otras Patologías o Factores de Riesgo (No listados previamente)",
              "placeholder": "Ej: Cardiopatías, esclerosis, cirrosis, prolapso previo, secuelas traumáticas...",
              "defaultValue": "",
              "colSpan": 3
            },
            {
              "id": "has_surgeries",
              "type": "boolean",
              "label": "¿Posee Antecedentes Quirúrgicos / Cirugías Previas?",
              "defaultValue": false,
              "colSpan": 3
            },
            {
              "id": "surgeries_detail",
              "type": "text",
              "label": "Detalle de Cirugías e Intervenciones",
              "placeholder": "Especificá tipo de cirugía, año o abordaje (ej. Cesárea 2018, Histerectomía laparoscópica 2021)...",
              "defaultValue": "",
              "colSpan": 3,
              "dependsOn": {
                "fieldId": "has_surgeries",
                "operator": "equals",
                "value": true
              }
            }
          ]
        },
        {
          "id": "sec_female_obs",
          "title": "Rama Obstétrica Femenina",
          "icon": "fa-baby",
          "condition": {
            "field": "biological_sex",
            "operator": "eq",
            "value": "femenino"
          },
          "columns": 4,
          "fields": [
            {
              "id": "obstetricPhase",
              "label": "Fase Obstétrica Actual",
              "type": "select",
              "options": [
                {
                  "label": "Postparto / Puerperio",
                  "value": "postparto"
                },
                {
                  "label": "Preparación al Parto (Preparto)",
                  "value": "preparto"
                },
                {
                  "label": "Ginecología General / Menopausia / No aplica",
                  "value": "no_aplica"
                }
              ],
              "defaultValue": "postparto"
            },
            {
              "id": "obs_parity",
              "label": "Partos Vaginales",
              "type": "number",
              "defaultValue": 1
            },
            {
              "id": "obs_cesarean",
              "label": "Cesáreas",
              "type": "number",
              "defaultValue": 0
            },
            {
              "id": "obs_tear",
              "label": "Trauma Perineal Previo",
              "type": "select",
              "options": [
                {
                  "label": "Episiotomía M-L",
                  "value": "episiotomy"
                },
                {
                  "label": "Desgarro Grado I / II",
                  "value": "tear_1_2"
                },
                {
                  "label": "Desgarro Grave III/IV (OASIS)",
                  "value": "oasis"
                },
                {
                  "label": "Periné Íntegro",
                  "value": "intact"
                }
              ],
              "defaultValue": "episiotomy"
            }
          ]
        },
        {
          "id": "sec_male_urology",
          "title": "Rama Urológica Masculina",
          "icon": "fa-mars",
          "condition": {
            "field": "biological_sex",
            "operator": "eq",
            "value": "masculino"
          },
          "columns": 3,
          "fields": [
            {
              "id": "male_surgery",
              "label": "Cirugía Prostática Previa",
              "type": "select",
              "options": [
                {
                  "label": "Prostatectomía Radical (da Vinci / Robótica)",
                  "value": "robotic"
                },
                {
                  "label": "Prostatectomía Abierta",
                  "value": "open"
                },
                {
                  "label": "RTU / Enucleación Láser HoLEP",
                  "value": "rtu"
                },
                {
                  "label": "Sin Cirugía (Vejiga hiperactiva / Dolor)",
                  "value": "none"
                }
              ],
              "defaultValue": "robotic"
            },
            {
              "id": "pad_test_24h",
              "label": "Pad Test 24 Horas (Gramos de pérdida)",
              "type": "number",
              "defaultValue": 85
            },
            {
              "id": "nih_cpsi_score",
              "label": "Score Dolor/Molestia NIH-CPSI (0-43)",
              "type": "number",
              "defaultValue": 14
            }
          ]
        },
        {
          "id": "sec_sexual_history",
          "title": "Esfera Sexual & Evaluación de Dispareunia",
          "icon": "fa-heart",
          "columns": 3,
          "fields": [
            {
              "id": "sexual_activity",
              "label": "Actividad Sexual Actual",
              "type": "select",
              "options": [
                {
                  "label": "Activa sin dolor (Eutímica)",
                  "value": "active_no_pain"
                },
                {
                  "label": "Activa con dolor (Dispareunia)",
                  "value": "active_pain"
                },
                {
                  "label": "Sin pareja actual / Inactiva",
                  "value": "inactive"
                }
              ],
              "defaultValue": "active_no_pain",
              "colSpan": 3
            },
            {
              "id": "sexual_pain_eva",
              "label": "Intensidad del Dolor (Escala EVA 0-10)",
              "type": "number",
              "defaultValue": 0,
              "dependsOn": {
                "fieldId": "sexual_activity",
                "operator": "equals",
                "value": "active_pain"
              }
            },
            {
              "id": "dyspareunia_location",
              "label": "Localización del Dolor",
              "type": "select",
              "options": [
                {
                  "label": "Superficial / Entrada vestibular",
                  "value": "superficial"
                },
                {
                  "label": "Profunda / Choque de cúpula",
                  "value": "deep"
                },
                {
                  "label": "Mixta (Superficial y profunda)",
                  "value": "mixed"
                }
              ],
              "defaultValue": "superficial",
              "dependsOn": {
                "fieldId": "sexual_activity",
                "operator": "equals",
                "value": "active_pain"
              }
            },
            {
              "id": "swab_test",
              "label": "Test de Hisopo / Algometría Vestibular",
              "type": "select",
              "options": [
                {
                  "label": "Negativo (Indoloro)",
                  "value": "negative"
                },
                {
                  "label": "Positivo (Alodinia vestibular)",
                  "value": "positive"
                }
              ],
              "defaultValue": "negative",
              "dependsOn": {
                "fieldId": "sexual_activity",
                "operator": "equals",
                "value": "active_pain"
              }
            }
          ]
        },
        {
          "id": "sec_iciq",
          "title": "Cuestionario Validado ICIQ-UI SF",
          "icon": "fa-square-poll-vertical",
          "type": "score_card",
          "scoreId": "iciq_score",
          "scoreName": "Score ICIQ-UI SF",
          "maxScore": 21,
          "columns": 3,
          "fields": [
            {
              "id": "iciq_freq",
              "label": "1. ¿Con qué frecuencia pierde orina?",
              "type": "radio",
              "options": [
                {
                  "label": "Nunca (0)",
                  "value": 0
                },
                {
                  "label": "1 vez a la semana o menos (1)",
                  "value": 1
                },
                {
                  "label": "2 o 3 veces a la semana (2)",
                  "value": 2
                },
                {
                  "label": "1 vez al día (3)",
                  "value": 3
                },
                {
                  "label": "Varias veces al día (4)",
                  "value": 4
                },
                {
                  "label": "Continuamente (5)",
                  "value": 5
                }
              ],
              "defaultValue": 2
            },
            {
              "id": "iciq_vol",
              "label": "2. ¿Qué cantidad de orina pierde habitualmente?",
              "type": "radio",
              "options": [
                {
                  "label": "No pierde nada (0)",
                  "value": 0
                },
                {
                  "label": "Cantidad pequeña / gotas (2)",
                  "value": 2
                },
                {
                  "label": "Cantidad moderada (4)",
                  "value": 4
                },
                {
                  "label": "Mucha cantidad / empapa ropa (6)",
                  "value": 6
                }
              ],
              "defaultValue": 2
            },
            {
              "id": "iciq_impact",
              "label": "3. Impacto en su vida cotidiana (0 a 10)",
              "type": "range",
              "min": 0,
              "max": 10,
              "defaultValue": 7
            }
          ],
          "severityCalculation": {
            "scale": [
              {
                "max": 0,
                "label": "Sin Incontinencia",
                "badgeClass": "bg-emerald-100 text-emerald-700"
              },
              {
                "max": 5,
                "label": "Impacto Leve",
                "badgeClass": "bg-teal-100 text-teal-700"
              },
              {
                "max": 12,
                "label": "Impacto Moderado",
                "badgeClass": "bg-blue-100 text-blue-700"
              },
              {
                "max": 18,
                "label": "Impacto Severo",
                "badgeClass": "bg-amber-100 text-amber-700"
              },
              {
                "max": 21,
                "label": "Impacto Muy Severo",
                "badgeClass": "bg-rose-100 text-rose-700"
              }
            ]
          }
        },
        {
          "id": "sec_bristol_bowel",
          "title": "Función Intestinal & Escala de Bristol",
          "icon": "fa-apple-whole",
          "columns": 2,
          "fields": [
            {
              "id": "bristol_scale",
              "label": "Tipo en la Escala Visual de Bristol",
              "type": "visual_bristol",
              "defaultValue": 2,
              "options": [
                {
                  "type": 1,
                  "emoji": "🌰",
                  "title": "Tipo 1",
                  "desc": "Bolas duras separadas (nuez)",
                  "badge": "Estreñimiento Severo",
                  "badgeClass": "text-rose-600 dark:text-rose-400"
                },
                {
                  "type": 2,
                  "emoji": "🥔",
                  "title": "Tipo 2",
                  "desc": "Salchicha grumosa apelmazada",
                  "badge": "Estreñimiento Leve",
                  "badgeClass": "text-amber-600 dark:text-amber-400"
                },
                {
                  "type": 3,
                  "emoji": "🥖",
                  "title": "Tipo 3",
                  "desc": "Salchicha con grietas",
                  "badge": "Normal / Aceptable",
                  "badgeClass": "text-emerald-600 dark:text-emerald-400"
                },
                {
                  "type": 4,
                  "emoji": "🐍",
                  "title": "Tipo 4",
                  "desc": "Salchicha suave y lisa",
                  "badge": "Ideal / Óptimo",
                  "badgeClass": "text-emerald-600 dark:text-emerald-400"
                },
                {
                  "type": 5,
                  "emoji": "🥟",
                  "title": "Tipo 5",
                  "desc": "Trozos blandos con bordes claros",
                  "badge": "Falta de fibra",
                  "badgeClass": "text-slate-400 dark:text-slate-500"
                },
                {
                  "type": 6,
                  "emoji": "🥣",
                  "title": "Tipo 6",
                  "desc": "Fragmentos pastosos deshechos",
                  "badge": "Diarrea Ligera",
                  "badgeClass": "text-amber-600 dark:text-amber-400"
                },
                {
                  "type": 7,
                  "emoji": "🌊",
                  "title": "Tipo 7",
                  "desc": "Totalmente líquida sin sólidos",
                  "badge": "Diarrea Severa",
                  "badgeClass": "text-rose-600 dark:text-rose-400"
                }
              ]
            },
            {
              "id": "constipation_straining",
              "label": "Esfuerzo defecatorio excesivo (>25% tiempo)",
              "type": "select",
              "options": [
                {
                  "label": "Sí (Pujo intenso habitual)",
                  "value": "yes"
                },
                {
                  "label": "No (Evacuación fisiológica sin esfuerzo)",
                  "value": "no"
                }
              ],
              "defaultValue": "yes"
            }
          ]
        },
        {
          "id": "sec_bladder_diary",
          "title": "Diario Miccional Registrado (Balance Hídrico)",
          "icon": "fa-glass-water-droplet",
          "type": "table_dynamic",
          "columns": [
            {
              "key": "time",
              "label": "Hora",
              "type": "text"
            },
            {
              "key": "intakeVol",
              "label": "Ingesta (ml)",
              "type": "number"
            },
            {
              "key": "intakeType",
              "label": "Tipo de Bebida",
              "type": "text"
            },
            {
              "key": "voidVol",
              "label": "Diuresis / Volumen (ml)",
              "type": "number"
            },
            {
              "key": "urgency",
              "label": "Urgencia (0 a 3)",
              "type": "text"
            },
            {
              "key": "leak",
              "label": "¿Escape involuntario?",
              "type": "checkbox"
            },
            {
              "key": "activity",
              "label": "Actividad al escape",
              "type": "text"
            }
          ],
          "defaultRows": [
            {
              "time": "07:30",
              "intakeVol": 300,
              "intakeType": "Café con leche",
              "voidVol": 350,
              "urgency": "0 (Sin urgencia)",
              "leak": false,
              "activity": "Reposo al despertar"
            },
            {
              "time": "11:15",
              "intakeVol": 500,
              "intakeType": "Agua mineral",
              "voidVol": 200,
              "urgency": "1 (Leve)",
              "leak": true,
              "activity": "Subiendo escaleras"
            },
            {
              "time": "15:45",
              "intakeVol": 450,
              "intakeType": "Infusión / Té verde",
              "voidVol": 250,
              "urgency": "2 (Moderada)",
              "leak": true,
              "activity": "Tos repetida"
            },
            {
              "time": "19:30",
              "intakeVol": 700,
              "intakeType": "Agua con limón",
              "voidVol": 300,
              "urgency": "1 (Leve)",
              "leak": true,
              "activity": "Cargando compras"
            }
          ]
        },
        {
          "id": "sec_consent_upload",
          "title": "Consentimiento Informado & Archivos Adjuntos",
          "icon": "fa-file-signature",
          "type": "file_attachment",
          "legalScope": "Autorización para palpación intracavitaria, biofeedback y electroestimulación.",
          "fields": [
            {
              "id": "consentStatus",
              "label": "Estado Médico-Legal",
              "type": "select",
              "options": [
                {
                  "label": "Firmado en consulta presencial",
                  "value": "signed"
                },
                {
                  "label": "Firma digital verificada",
                  "value": "digital"
                },
                {
                  "label": "Pendiente de firma",
                  "value": "pending"
                },
                {
                  "label": "Revocado / No autorizado",
                  "value": "revoked"
                }
              ],
              "defaultValue": "signed"
            },
            {
              "id": "consent_date",
              "label": "Fecha de Firma",
              "type": "date",
              "defaultValue": "2026-10-22"
            }
          ]
        }
      ]
    },
    {
      "id": "stage_exam",
      "stepNumber": 2,
      "title": "Examen Físico Funcional & Perineal",
      "description": "Evaluación abdominopélvica, esquema PERFECT (Laycock), diástasis y visor 3D anatómico.",
      "sections": [
        {
          "id": "sec_abdomino_pelvic",
          "title": "Evaluación Abdominopélvica & Sinergia Diafragmática",
          "icon": "fa-child-reaching",
          "columns": 4,
          "fields": [
            {
              "id": "diastasis_supra",
              "label": "Diástasis Supraumbilical (cm)",
              "type": "number",
              "step": "0.1",
              "defaultValue": 2.5
            },
            {
              "id": "diastasis_umbilical",
              "label": "Diástasis Umbilical (cm)",
              "type": "number",
              "step": "0.1",
              "defaultValue": 2
            },
            {
              "id": "diastasis_infra",
              "label": "Diástasis Infraumbilical (cm)",
              "type": "number",
              "step": "0.1",
              "defaultValue": 1.2
            },
            {
              "id": "valsalva_response",
              "label": "Respuesta al Esfuerzo / Maniobra de Valsalva",
              "type": "select",
              "options": [
                {
                  "label": "Incompetente (abombamiento perineal y escape)",
                  "value": "incompetent"
                },
                {
                  "label": "Competente (pre-contracción refleja / The Knack)",
                  "value": "competent"
                },
                {
                  "label": "Inversión de comando motor",
                  "value": "inverted"
                }
              ],
              "defaultValue": "incompetent",
              "colSpan": 4
            },
            {
              "id": "postural_evaluation",
              "label": "Evaluación Postural & Estática Lumbo-Pélvica",
              "type": "textarea",
              "placeholder": "Registrá hallazgos posturales, hiperlordosis lumbar, anteversión pélvica, apoyo podal, etc...",
              "defaultValue": "",
              "colSpan": 4
            },
            {
              "id": "caufriez_test",
              "label": "Test de Caufriez (Competencia Abdominal)",
              "type": "select",
              "options": [
                {
                  "label": "Negativo (Normotónico / Reflejo Conservado)",
                  "value": "negative"
                },
                {
                  "label": "Positivo (Incompetente / Hipotonía Abdominal)",
                  "value": "positive"
                }
              ],
              "defaultValue": "negative",
              "colSpan": 2
            },
            {
              "id": "caufriez_notes",
              "label": "Observaciones Test de Caufriez",
              "type": "text",
              "placeholder": "Déficit de coactivación del transverso profundo, etc...",
              "defaultValue": "",
              "colSpan": 2
            }
          ]
        },
        {
          "id": "sec_oxford_scale",
          "title": "Fuerza Muscular del Suelo Pélvico (Escala de Oxford Modificada)",
          "icon": "fa-hand-dots",
          "columns": 1,
          "fields": [
            {
              "id": "oxfordGrade",
              "label": "Grado Oxford Basal",
              "type": "select",
              "options": [
                {
                  "label": "Grado 0: Sin contracción perceptible",
                  "value": 0
                },
                {
                  "label": "Grado 1: Fasciculación / Contracción débil",
                  "value": 1
                },
                {
                  "label": "Grado 2: Contracción débil sin elevación",
                  "value": 2
                },
                {
                  "label": "Grado 3: Contracción moderada con elevación",
                  "value": 3
                },
                {
                  "label": "Grado 4: Contracción buena contra resistencia",
                  "value": 4
                },
                {
                  "label": "Grado 5: Contracción fuerte y sostenida",
                  "value": 5
                }
              ],
              "defaultValue": 3
            }
          ]
        },
        {
          "id": "sec_perfect_scheme",
          "title": "Palpación Intracavitaria: Esquema PERFECT (Laycock)",
          "icon": "fa-hand-holding-medical",
          "type": "score_card",
          "scoreId": "perfect_power",
          "scoreName": "Power Oxford Basal",
          "maxScore": 5,
          "columns": 4,
          "fields": [
            {
              "id": "perfect_p",
              "key": "power",
              "label": "P - Power (Escala Oxford 0-5)",
              "type": "number",
              "min": 0,
              "max": 5,
              "defaultValue": 3
            },
            {
              "id": "perfect_e",
              "key": "endurance",
              "label": "E - Endurance (Resistencia en segundos)",
              "type": "number",
              "min": 0,
              "max": 10,
              "defaultValue": 6
            },
            {
              "id": "perfect_r",
              "key": "repetitions",
              "label": "R - Repetitions (Repeticiones mantenidas)",
              "type": "number",
              "min": 0,
              "max": 10,
              "defaultValue": 4
            },
            {
              "id": "perfect_f",
              "key": "fast",
              "label": "F - Fast (Contracciones rápidas de 1s)",
              "type": "number",
              "min": 0,
              "max": 10,
              "defaultValue": 5
            }
          ]
        },
        {
          "id": "sec_popq",
          "title": "Estadificación de Prolapso (POP-Q Simplificado)",
          "icon": "fa-layer-group",
          "columns": 3,
          "fields": [
            {
              "id": "popq_has_prolapse",
              "label": "Estado de Prolapso de Órganos Pélvicos",
              "type": "select",
              "options": [
                {
                  "label": "Sin Prolapso (Examen normal / Piso pélvico continente)",
                  "value": "none"
                },
                {
                  "label": "Con Prolapso (Requiere estadificación POP-Q)",
                  "value": "prolapse"
                }
              ],
              "defaultValue": "none",
              "colSpan": 3
            },
            {
              "id": "popq_anterior",
              "label": "Pared Anterior (Cistocele)",
              "type": "select",
              "options": [
                {
                  "label": "Estadio 0 (Sin descenso)",
                  "value": "0"
                },
                {
                  "label": "Estadio I (>1 cm sobre himen)",
                  "value": "I"
                },
                {
                  "label": "Estadio II (a nivel del himen ±1cm)",
                  "value": "II"
                },
                {
                  "label": "Estadio III (exteriorizado >1cm)",
                  "value": "III"
                }
              ],
              "defaultValue": "0",
              "dependsOn": {
                "fieldId": "popq_has_prolapse",
                "operator": "equals",
                "value": "prolapse"
              }
            },
            {
              "id": "popq_apical",
              "label": "Compartimento Apical (Útero/Cúpula)",
              "type": "select",
              "options": [
                {
                  "label": "Estadio 0 (Normal)",
                  "value": "0"
                },
                {
                  "label": "Estadio I",
                  "value": "I"
                },
                {
                  "label": "Estadio II",
                  "value": "II"
                }
              ],
              "defaultValue": "0",
              "dependsOn": {
                "fieldId": "popq_has_prolapse",
                "operator": "equals",
                "value": "prolapse"
              }
            },
            {
              "id": "popq_posterior",
              "label": "Pared Posterior (Rectocele)",
              "type": "select",
              "options": [
                {
                  "label": "Estadio 0 (Normal)",
                  "value": "0"
                },
                {
                  "label": "Estadio I (Descenso leve)",
                  "value": "I"
                },
                {
                  "label": "Estadio II",
                  "value": "II"
                }
              ],
              "defaultValue": "0",
              "dependsOn": {
                "fieldId": "popq_has_prolapse",
                "operator": "equals",
                "value": "prolapse"
              }
            },
            {
              "id": "popq_notes",
              "label": "Observaciones Clínicas / POP-Q",
              "type": "textarea",
              "placeholder": "Detallá sintomatología de bulto, pesantez, reducción manual...",
              "defaultValue": "",
              "colSpan": 3,
              "dependsOn": {
                "fieldId": "popq_has_prolapse",
                "operator": "equals",
                "value": "prolapse"
              }
            }
          ]
        },
        {
          "id": "sec_3d_anatomy",
          "title": "Visor 3D Anatómico Interactivo & Cartografía Perineal",
          "icon": "fa-cubes",
          "type": "anatomy_3d_viewer",
          "config": {
            "specialtyCode": "PELVIC_FLOOR",
            "modelUrl": "/assets/models/body_human.glb",
            "camera": {
              "position": {
                "x": 0,
                "y": 0.3,
                "z": 2.2
              },
              "target": {
                "x": 0,
                "y": 0,
                "z": 0
              },
              "fov": 45
            },
            "structures": [
              {
                "meshId": "Pubococcygeus muscle.l",
                "label": "M. Pubococcígeo Izquierdo",
                "evalType": "OXFORD"
              },
              {
                "meshId": "Pubococcygeus muscle.r",
                "label": "M. Pubococcígeo Derecho",
                "evalType": "OXFORD"
              },
              {
                "meshId": "Iliococcygeus muscle.l",
                "label": "M. Iliococcígeo Izquierdo",
                "evalType": "OXFORD"
              },
              {
                "meshId": "Iliococcygeus muscle.r",
                "label": "M. Iliococcígeo Derecho",
                "evalType": "OXFORD"
              },
              {
                "meshId": "Puborectalis muscle",
                "label": "M. Puborrectal (Cincha Urogenital)",
                "evalType": "OXFORD"
              },
              {
                "meshId": "Urethral sphincter",
                "label": "Esfínter Uretra / Compresor Uretral",
                "evalType": "OXFORD"
              }
            ]
          }
        }
      ]
    },
    {
      "id": "stage_treatment",
      "stepNumber": 3,
      "title": "Plan de Tratamiento & Modalidades",
      "description": "Prescripciones estandarizadas (Kegel, electro, biofeedback) y constructor de modalidades ad-hoc.",
      "sections": [
        {
          "id": "sec_session_log",
          "title": "Bitácora de Sesión Kinésica & Plan de Trabajo",
          "icon": "fa-clipboard-list",
          "columns": 3,
          "fields": [
            {
              "id": "session_number",
              "label": "Número de Sesión",
              "type": "number",
              "defaultValue": 1,
              "colSpan": 1
            },
            {
              "id": "session_date",
              "label": "Fecha de la Sesión",
              "type": "date",
              "defaultValue": "2026-11-14",
              "colSpan": 1
            },
            {
              "id": "patient_tolerance",
              "label": "Tolerancia del Paciente",
              "type": "select",
              "options": [
                {
                  "label": "Excelente",
                  "value": "excelente"
                },
                {
                  "label": "Buena",
                  "value": "buena"
                },
                {
                  "label": "Regular / Fatiga moderada",
                  "value": "regular"
                },
                {
                  "label": "Mala / Molestia o dolor",
                  "value": "mala"
                }
              ],
              "defaultValue": "buena",
              "colSpan": 1
            },
            {
              "id": "worked_in_session",
              "label": "Lo trabajado en esta sesión",
              "type": "textarea",
              "placeholder": "Detallá las técnicas, ejercicios, cargas y respuesta del paciente durante esta consulta...",
              "defaultValue": "Educación en activación abdominoperineal sin compensaciones. Biofeedback EMG para toma de conciencia.",
              "colSpan": 3
            },
            {
              "id": "next_session_plan",
              "label": "Lo próximo a trabajar",
              "type": "textarea",
              "placeholder": "Objetivos, progresiones de carga o modificaciones terapéuticas para la siguiente cita...",
              "defaultValue": "Progresar contracciones en bipedestación activa e integrar cono vaginal liviano.",
              "colSpan": 3
            }
          ]
        },
        {
          "id": "sec_modalities",
          "title": "Modalidades Terapéuticas Estandarizadas",
          "icon": "fa-wand-magic-sparkles",
          "type": "treatment_builder",
          "standardOptions": [
            {
              "id": "kegel",
              "code": "kegel",
              "kind": "STANDARD_MODALITY",
              "name": "Cinesiterapia del Suelo Pélvico (Kegel)",
              "category": "Cinesiterapia",
              "fields": [
                {
                  "key": "kegelContract",
                  "label": "Contracción (s)",
                  "type": "number",
                  "defaultValue": 5
                },
                {
                  "key": "kegelRest",
                  "label": "Reposo (s)",
                  "type": "number",
                  "defaultValue": 10
                },
                {
                  "key": "kegelSets",
                  "label": "Series al día",
                  "type": "number",
                  "defaultValue": 3
                }
              ],
              "frequency": "Diario",
              "checked": true
            },
            {
              "id": "electro",
              "code": "electro",
              "kind": "STANDARD_MODALITY",
              "name": "Electroestimulación Uroginecológica",
              "category": "Electroterapia",
              "fields": [
                {
                  "key": "electroHz",
                  "label": "Frecuencia (Hz)",
                  "type": "number",
                  "defaultValue": 35
                },
                {
                  "key": "electroUs",
                  "label": "Ancho de Pulso (µs)",
                  "type": "number",
                  "defaultValue": 250
                },
                {
                  "key": "electroMin",
                  "label": "Duración (min)",
                  "type": "number",
                  "defaultValue": 20
                }
              ],
              "frequency": "2 a 3 sesiones/semana",
              "checked": true
            },
            {
              "id": "biofeedback",
              "code": "biofeedback",
              "kind": "STANDARD_MODALITY",
              "name": "Biofeedback EMG de Piso Pélvico",
              "category": "Biofeedback",
              "dosageParameters": "EMG intracavitario / Objetivo reposo ≤ 2µV, pico contracción ≥ 18µV",
              "frequency": "1 a 2 sesiones/semana",
              "checked": true
            },
            {
              "id": "home_kegel",
              "code": "home_kegel",
              "kind": "STANDARD_MODALITY",
              "name": "Pauta Domiciliaria / Conos Vaginales",
              "category": "Domiciliario",
              "dosageParameters": "Cono vaginal #2 (35g) 10 min en bipedestación activa",
              "frequency": "Diario en domicilio",
              "checked": true
            }
          ],
          "customTreatmentsDefault": [
            {
              "id": "tx-1",
              "title": "Diatermia profunda / Radiofrecuencia (Tecarterapia pelviana)",
              "technique": "Radiofrecuencia capacitiva y resistiva intracavitaria",
              "category": "Tecnología Electrofísica / Diatermia",
              "zone": "Cicatriz de episiotomía y ligamento sacroespinoso",
              "parameters": "448 kHz, Modo Capacitivo 40% (10m) + Resistivo 30% (8m)",
              "frequency": "1 sesión por semana (4 sesiones totales)",
              "goal": "Incrementar viscoelasticidad, elastina y desensibilizar foco de fibrosis doloroso.",
              "homeCare": "Evitar esfuerzos con Valsalva 24h posteriores."
            }
          ]
        }
      ]
    },
    {
      "id": "stage_evolution",
      "stepNumber": 4,
      "title": "Evolución, SOAP & Analítica Visual",
      "description": "Notas SOAP estructuradas, radar biomecánico y curva de descenso ICIQ-UI SF.",
      "sections": [
        {
          "id": "sec_soap",
          "title": "Evolución Clínica Estructurada (Estándar SOAP)",
          "icon": "fa-clipboard-check",
          "columns": 2,
          "fields": [
            {
              "id": "soap_s",
              "label": "S - Subjetivo (Sensaciones y reporte semanal del paciente)",
              "type": "textarea",
              "defaultValue": "Paciente refiere franca mejoría. Solo 1 escape leve al estornudar fuerte. Sin pesadez ni dolor perineal."
            },
            {
              "id": "soap_o",
              "label": "O - Objetivo (Reevaluación PERFECT, Biofeedback & Diástasis)",
              "type": "textarea",
              "defaultValue": "Oxford Grado 3 (+1 respecto al basal). Sostiene 7 segundos continuos. Diástasis supraumbilical se reduce a 2.1 cm."
            },
            {
              "id": "soap_a",
              "label": "A - Análisis / Apreciación Diagnóstica",
              "type": "textarea",
              "defaultValue": "Evolución favorable. Reducción clínica del 65% en severidad de IUE. Cicatriz perineal eutrófica e indolora."
            },
            {
              "id": "soap_p",
              "label": "P - Plan / Progresión de Cargas & Próxima Cita",
              "type": "textarea",
              "defaultValue": "Progresar contracciones en bipedestación activa con impacto leve. Añadir cono vaginal #3 (50g). Cita en 7 días."
            },
            {
              "id": "pgi_improvement",
              "label": "Escala PGI-I (Impresión Clínica Global de Mejoría)",
              "type": "select",
              "options": [
                {
                  "label": "1 - Muchísimo mejor",
                  "value": "1 - Muchísimo mejor"
                },
                {
                  "label": "2 - Mucho mejor",
                  "value": "2 - Mucho mejor"
                },
                {
                  "label": "3 - Un poco mejor",
                  "value": "3 - Un poco mejor"
                },
                {
                  "label": "4 - Sin cambios",
                  "value": "4 - Sin cambios"
                },
                {
                  "label": "5 - Un poco peor",
                  "value": "5 - Un poco peor"
                },
                {
                  "label": "6 - Mucho peor",
                  "value": "6 - Mucho peor"
                },
                {
                  "label": "7 - Muchísimo peor",
                  "value": "7 - Muchísimo peor"
                }
              ],
              "defaultValue": "2 - Mucho mejor",
              "colSpan": 2
            }
          ]
        },
        {
          "id": "sec_charts",
          "title": "Gráficos Biomecánicos & Curvas de Recuperación",
          "icon": "fa-chart-pie",
          "type": "charts_dashboard",
          "charts": [
            {
              "id": "radar_perfect",
              "type": "radar",
              "title": "Radar Biomecánico PERFECT (Basal vs Actual)",
              "dimensions": [
                "Power (Fuerza)",
                "Endurance (Resistencia)",
                "Repetitions (Repeticiones)",
                "Fast (Rápidas)",
                "Elevación Refleja"
              ],
              "scaleMin": 0,
              "scaleMax": 10
            },
            {
              "id": "line_iciq",
              "type": "line",
              "title": "Curva de Descenso ICIQ-UI SF (0 a 21)",
              "scaleMin": 0,
              "scaleMax": 21,
              "timeline": [
                "Semana 0",
                "Semana 2",
                "Semana 4",
                "Semana 6 (Actual)"
              ]
            }
          ]
        }
      ]
    }
  ]
};

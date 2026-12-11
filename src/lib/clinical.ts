export function checkInteractions(medications: { name: string }[]) {
  const names = medications.map((item) => item.name.toLocaleLowerCase("fr").trim());
  const pairs = [
    { a: "warfarine", b: "aspirine", warning: "Warfarine et aspirine : risque accru de saignement. Vérifiez la prescription." },
    { a: "warfarine", b: "ibuprofène", warning: "Warfarine et ibuprofène : risque accru de saignement. Vérifiez la prescription." },
    { a: "warfarine", b: "métronidazole", warning: "Warfarine et métronidazole : potentialisation de l’effet anticoagulant (risque hémorragique)." },
    { a: "aspirine", b: "ibuprofène", warning: "Aspirine et ibuprofène : interaction possible (risque digestif et réduction de l’effet antiplaquettaire). Vérifiez les doses et horaires." },
    { a: "losartan", b: "spironolactone", warning: "Losartan et spironolactone : surveillez la kaliémie et la fonction rénale." },
    { a: "losartan", b: "ibuprofène", warning: "Losartan et ibuprofène : l’AINS peut diminuer l’effet antihypertenseur et affecter la fonction rénale." },
    { a: "amlodipine", b: "simvastatine", warning: "Amlodipine et simvastatine : limiter la simvastatine selon le schéma posologique." },
    { a: "amoxicilline", b: "méthotrexate", warning: "Amoxicilline et méthotrexate : toxicité potentiellement augmentée." },
    { a: "ciprofloxacine", b: "ibuprofène", warning: "Ciprofloxacine et AINS : prudence accrue (risque neurosensoriel)." },
    { a: "artéméther", b: "érythromycine", warning: "Artéméther-luméfantrine et macrolide : surveillez le risque d’allongement de l’intervalle QT." },
    { a: "artéméther", b: "ciprofloxacine", warning: "Artéméther-luméfantrine et fluoroquinolone : attention au risque d’allongement de l’intervalle QT." },
  ];
  return pairs.filter((pair) => names.some((name) => name.includes(pair.a)) && names.some((name) => name.includes(pair.b))).map((pair) => pair.warning);
}

export type SymptomAssessment = {
  level: "urgence" | "rapide" | "conseil";
  title: string;
  summary: string;
  recommendations: string[];
  recommendedSpecialty?: string;
};

export function assessSymptoms(input: string): SymptomAssessment {
  const text = input.toLocaleLowerCase("fr");
  if (/douleur thoracique|mal à la poitrine|difficulté.*respir|ne respire|perte de connaissance|inconscient|convulsion|saignement abondant|paralysie|avc|suicide/.test(text)) {
    return {
      level: "urgence",
      title: "Une prise en charge urgente est recommandée",
      summary: "Certains symptômes décrits peuvent nécessiter une évaluation immédiate. Cette orientation automatique ne constitue pas un diagnostic.",
      recommendations: [
        "Appelez immédiatement les secours (SAMU : 112 / 118).",
        "Ne vous déplacez pas seul(e) si vous vous sentez faible.",
        "Préparez votre NPI et les informations sur vos traitements en cours.",
      ],
      recommendedSpecialty: "Urgences médicales",
    };
  }
  if (/fièvre|fievre|frisson|paludisme|vomissement|douleur intense|vertige|infection|essoufflement|diarrhée|maux de tête sévères|maux de tete severes/.test(text)) {
    const specialty = /essoufflement|palpitation|tension/.test(text)
      ? "Cardiologie / Médecine générale"
      : /enceinte|grossesse|saignement gynéco/.test(text)
        ? "Gynécologie-Obstétrique"
        : /enfant|bébé|nourrisson/.test(text)
          ? "Pédiatrie"
          : "Médecine générale";
    return {
      level: "rapide",
      title: "Un avis médical est conseillé rapidement",
      summary: "Vos symptômes méritent une discussion avec un professionnel de santé (et un test rapide si fièvre), surtout s’ils persistent ou s’aggravent.",
      recommendations: [
        "Prenez rendez-vous avec un médecin dans les prochaines 24 à 48 heures.",
        "Hydratez-vous régulièrement et notez l’évolution de votre température ou de vos symptômes.",
        "Évitez l’automédication avant avis médical ; en cas d’aggravation soudaine, contactez les urgences.",
      ],
      recommendedSpecialty: specialty,
    };
  }
  const specialty = /peau|éruption|bouton|démangeaison/.test(text)
    ? "Dermatologie"
    : /oeil|œil|vision|yeux/.test(text)
      ? "Ophtalmologie"
      : /dent|gencive/.test(text)
        ? "Odontostomatologie"
        : /ventre|estomac|digestion|nausée/.test(text)
          ? "Médecine générale / Gastro-entérologie"
          : "Médecine générale";
  return {
    level: "conseil",
    title: "Échangez avec un professionnel de santé",
    summary: "Les informations fournies ne permettent pas d’établir un diagnostic. Un professionnel pourra vous orienter selon votre situation.",
    recommendations: [
      "Décrivez depuis quand les symptômes ont commencé.",
      "Notez leur fréquence, leur intensité et vos traitements en cours.",
      "Prenez rendez-vous si les symptômes persistent ou vous inquiètent.",
    ],
    recommendedSpecialty: specialty,
  };
}

export function clinicalSuggestions(input: string) {
  const text = input.toLocaleLowerCase("fr");
  const suggestions: string[] = [];
  if (/tension|hypertension|céphalée|maux de tête/.test(text)) suggestions.push("Pensez à contrôler la tension artérielle aux deux bras et à revoir les antécédents cardiovasculaires.");
  if (/fièvre|fievre|paludisme|infection|frisson/.test(text)) suggestions.push("Recherchez les signes de gravité et envisagez un TDR paludisme / bilan infectieux selon l’examen clinique.");
  if (/douleur thoracique|poitrine/.test(text)) suggestions.push("Évaluez les signes d’urgence cardiovasculaire et envisagez un ECG si indiqué.");
  if (/diabète|glycémie|glycemie/.test(text)) suggestions.push("Vérifiez la glycémie capillaire, l’HbA1c récente et l’observance des traitements.");
  if (/toux|respir|asthme|bronch/.test(text)) suggestions.push("Contrôlez la fréquence respiratoire, l’auscultation pulmonaire et la saturation si disponible.");
  if (/diarrhée|vomissement|gastro|déshydratation/.test(text)) suggestions.push("Évaluez l’état d’hydratation et prévoyez une réhydratation orale (SRO) si nécessaire.");
  return suggestions.length ? suggestions : ["Documentez les signes vitaux, les antécédents et l’examen clinique avant de conclure."];
}

export function analyzeVitals(vitals: { bloodPressure?: string; heartRate?: string; temperature?: string; weightKg?: string; heightCm?: string }) {
  const alerts: string[] = [];
  let bmi: number | null = null;
  let bmiLabel = "";

  const bp = (vitals.bloodPressure || "").trim();
  const bpMatch = bp.match(/^(\d{2,3})\s*[/\\-]\s*(\d{2,3})$/);
  if (bpMatch) {
    const sys = Number(bpMatch[1]);
    const dia = Number(bpMatch[2]);
    // Support both mmHg (e.g. 140/90) and cmHg (e.g. 14/9)
    const sysMm = sys < 35 ? sys * 10 : sys;
    const diaMm = dia < 25 ? dia * 10 : dia;
    if (sysMm >= 180 || diaMm >= 110) alerts.push(`Tension très élevée (${bp}) : évaluez une crise hypertensive.`);
    else if (sysMm >= 140 || diaMm >= 90) alerts.push(`Tension élevée (${bp}) : contrôle à prévoir.`);
    else if (sysMm < 90 || diaMm < 60) alerts.push(`Tension basse (${bp}) : vérifiez la tolérance clinique.`);
  }

  const hr = Number(vitals.heartRate);
  if (Number.isFinite(hr) && hr > 0) {
    if (hr > 100) alerts.push(`Tachycardie (${hr} bpm).`);
    else if (hr < 50) alerts.push(`Bradycardie (${hr} bpm).`);
  }

  const temp = Number(vitals.temperature);
  if (Number.isFinite(temp) && temp > 0) {
    if (temp >= 38.5) alerts.push(`Fièvre marquée (${temp} °C).`);
    else if (temp >= 37.8) alerts.push(`Fébricule (${temp} °C).`);
    else if (temp < 35.5) alerts.push(`Hypothermie (${temp} °C).`);
  }

  const weight = Number(vitals.weightKg);
  const height = Number(vitals.heightCm);
  if (Number.isFinite(weight) && weight > 0 && Number.isFinite(height) && height >= 40 && height <= 250) {
    bmi = Math.round((weight / ((height / 100) ** 2)) * 10) / 10;
    bmiLabel = bmi < 18.5 ? "Insuffisance pondérale" : bmi < 25 ? "Corpulence normale" : bmi < 30 ? "Surpoids" : "Obésité";
  }

  return { alerts, bmi, bmiLabel };
}

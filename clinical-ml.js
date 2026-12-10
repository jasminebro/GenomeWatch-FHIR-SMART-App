"use strict";

const ClinicalML = (() => {
  const example = {
    a1c: 6.1,
    calcium: 10.4,
    totalCholesterol: 300,
    hdl: 61,
    ldl: 207,
    systolic: 142,
    bmi: 31,
    smokes: false
  };

  const heartInputs = patient => [
    (patient.age - 45) / 10,
    (patient.ldl - 125) / 40,
    (patient.hdl - 50) / 15,
    (patient.systolic - 120) / 20,
    Number(patient.smokes)
  ];
  const diabetesInputs = patient => [
    (patient.age - 45) / 10,
    (patient.a1c - 5.5) / 0.5,
    (patient.bmi - 25) / 5
  ];
  const sigmoid = value => 1 / (1 + Math.exp(-value));
  const score = (weights, inputs) => sigmoid(inputs.reduce(
    (sum, value, index) => sum + value * weights[index + 1], weights[0]));

  function syntheticCohort() {
    // Fixed seed and invented outcome rates make the example reproducible.
    let seed = 983;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const range = (min, max) => min + random() * (max - min);
    return Array.from({ length: 1800 }, () => {
      const patient = {
        age: range(30, 80),
        ldl: range(70, 240),
        hdl: range(30, 85),
        systolic: range(100, 180),
        smokes: random() < 0.2,
        a1c: range(4.8, 6.4),
        bmi: range(19, 39)
      };
      const heart = heartInputs(patient);
      const diabetes = diabetesInputs(patient);
      return {
        heart: { inputs: heart, event: Number(random() < score([-3.5, 0.45, 1, -0.25, 0.55, 0.65], heart)) },
        diabetes: { inputs: diabetes, event: Number(random() < score([-3.7, 0.2, 1.4, 0.45], diabetes)) }
      };
    });
  }

  function fit(samples) {
    const weights = Array(samples[0].inputs.length + 1).fill(0);
    // Batch gradient descent minimizes binary cross-entropy on the synthetic labels.
    for (let iteration = 0; iteration < 400; iteration++) {
      const gradient = weights.map(() => 0);
      for (const { inputs, event } of samples) {
        const error = score(weights, inputs) - event;
        gradient[0] += error;
        inputs.forEach((value, index) => { gradient[index + 1] += error * value; });
      }
      weights.forEach((value, index) => { weights[index] = value - 0.3 * gradient[index] / samples.length; });
    }
    return weights;
  }

  function category(probability) {
    if (probability >= 0.15) return "Elevated";
    if (probability >= 0.05) return "Moderate";
    return "Lower";
  }

  function renderDemo() {
    const byId = id => document.getElementById(id);
    const age = Number.parseInt(byId("age").textContent, 10);
    const patient = { ...example, age };
    const values = [
      ["A1c", patient.a1c + "%"],
      ["Calcium", patient.calcium + " mg/dL"],
      ["Total cholesterol", patient.totalCholesterol + " mg/dL"],
      ["HDL cholesterol", patient.hdl + " mg/dL"],
      ["LDL cholesterol", patient.ldl + " mg/dL"],
      ["Age", age + " years"],
      ["Systolic blood pressure", patient.systolic + " mmHg"],
      ["BMI", patient.bmi + " kg/m²"],
      ["Current smoking", patient.smokes ? "Yes" : "No"]
    ];
    byId("clinical-ml-inputs").replaceChildren(...values.map(([label, value]) => {
      const group = document.createElement("div");
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = value;
      group.append(term, definition);
      return group;
    }));

    const cohort = syntheticCohort();
    const heart = fit(cohort.map(patient => patient.heart));
    const diabetes = fit(cohort.map(patient => patient.diabetes));
    byId("heart-risk").textContent = category(score(heart, heartInputs(patient)));
    byId("diabetes-risk").textContent = category(score(diabetes, diabetesInputs(patient)));
    byId("clinical-ml-live").hidden = true;
    byId("clinical-ml-demo").hidden = false;
  }

  return { renderDemo };
})();

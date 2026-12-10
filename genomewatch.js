"use strict";

const GenomeWatch = (() => {
  const loinc = "http://loinc.org";
  const byId = id => document.getElementById(id);
  const concept = value => value?.text || value?.coding?.find(coding => coding.display)?.display
    || value?.coding?.[0]?.code;
  const coding = (codeable, pattern) => codeable?.coding?.find(item => pattern.test(item.code));
  const mondoCode = value => coding(value, /^MONDO:\d+$/i)?.code;
  const hpoCode = value => coding(value, /^HP:\d+$/i)?.code;
  const fromCode = (resource, code) => resource.code?.coding?.some(item => item.system === loinc && item.code === code);
  const date = value => value?.split("T")[0];
  const recorded = value => value ?? "Not recorded";

  function observationValue(observation) {
    return concept(observation?.valueCodeableConcept) || observation?.valueString;
  }

  function component(observation, code) {
    return observation?.component?.find(item => fromCode(item, code));
  }

  function referenceId(reference) {
    return reference?.reference?.match(/(?:^|\/)Observation\/([A-Za-z0-9.-]+)(?:\/_history\/[A-Za-z0-9.-]+)?$/)?.[1];
  }

  function fields(id, entries) {
    const list = document.createElement("dl");
    list.className = "case-fields";
    for (const [label, value] of entries) {
      const group = document.createElement("div");
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = recorded(value);
      group.append(term, definition);
      list.append(group);
    }
    byId(id).replaceChildren(list);
  }

  function message(id, value) {
    const paragraph = document.createElement("p");
    paragraph.textContent = value;
    byId(id).replaceChildren(paragraph);
  }

  function items(container, values) {
    container.replaceChildren(...values.map(value => {
      const item = document.createElement("li");
      item.textContent = value;
      return item;
    }));
  }

  function link(id, href) {
    const element = byId(id);
    try {
      const url = new URL(href);
      if (url.protocol !== "https:") throw new Error("Unsupported link protocol");
      element.href = url.href;
      element.hidden = false;
    } catch {
      element.removeAttribute("href");
      element.hidden = true;
    }
  }

  function reportResults(report, observations, includeDerived = true) {
    const observationsById = new Map(observations.map(item => [item.id, item]));
    const contained = new Map(report.contained?.filter(item => item.resourceType === "Observation")
      .map(item => ["#" + item.id, item]));
    const results = new Set();
    function addResult(reference) {
      const resource = contained.get(reference.reference) || observationsById.get(referenceId(reference));
      if (!resource || results.has(resource)) return;
      results.add(resource);
      resource.hasMember?.forEach(addResult);
      if (includeDerived) resource.derivedFrom?.forEach(addResult);
    }
    report.result?.forEach(addResult);
    return [...results];
  }

  function newestReports(reports) {
    return [...reports].sort((a, b) =>
      (b.issued || b.effectiveDateTime || "").localeCompare(a.issued || a.effectiveDateTime || ""));
  }

  function findResult({ reports, observations }) {
    const reportOrder = newestReports(reports);
    for (const report of reportOrder) {
      const results = reportResults(report, observations, false);
      const variant = results.find(item => fromCode(item, "69548-6") && observationValue(item) !== "Absent");
      if (variant) return { report, variant, related: [...new Set([...results, ...observations])] };
    }
    const variant = observations.find(item => fromCode(item, "69548-6") && observationValue(item) !== "Absent");
    const report = reportOrder.find(item => item.meta?.profile?.some(profile => profile.includes("/genomic-report")));
    return { variant, report, related: observations };
  }

  function renderReport(report, server) {
    if (!report) {
      message("genetic-test", "No genomic test report is available.");
      return;
    }
    fields("genetic-test", [
      ["Test", concept(report.code)],
      ["Report date", date(report.issued || report.effectiveDateTime)],
      ["Status", report.status],
      ["Conclusion", report.conclusion || report.conclusionCode?.map(concept).filter(Boolean).join(", ") || undefined]
    ]);
    const attachment = report.presentedForm?.find(item => /^https:\/\//i.test(item.url || ""));
    const resourceUrl = server && report.id && /^[A-Za-z0-9.-]+$/.test(report.id)
      ? new URL("DiagnosticReport/" + report.id, server.replace(/\/?$/, "/")).href : undefined;
    link("report-link", attachment?.url || resourceUrl);
    byId("report-details").hidden = false;
    byId("report-text").textContent = report.text?.status === "empty"
      ? recorded(report.conclusion) : recorded(report.conclusion || "See the source report for the complete record.");
  }

  function renderVariant(variant, implication) {
    if (!variant) {
      message("genomic-finding", "No primary genomic finding is available.");
      return undefined;
    }
    const gene = component(variant, "48018-6");
    const hgvs = observationValue(component(variant, "48004-6"));
    const transcript = observationValue(component(variant, "51958-7")) || hgvs?.match(/^([^:]+):c\./)?.[1];
    const significance = component(implication, "53037-8") || component(variant, "53037-8") || implication;
    fields("genomic-finding", [
      ["Gene", concept(gene?.valueCodeableConcept) || gene?.valueString],
      ["Transcript", transcript],
      ["HGVS c. notation", hgvs],
      ["Protein consequence", observationValue(component(variant, "48005-3"))],
      ["Zygosity", observationValue(component(variant, "53034-5"))],
      ["Classification", observationValue(significance) || concept(variant.interpretation?.[0])],
      ["Interpretation date", significance ? date(implication?.effectiveDateTime || implication?.issued || variant.effectiveDateTime) : undefined]
    ]);
    return gene?.valueCodeableConcept || (gene?.valueString ? { text: gene.valueString } : undefined);
  }

  function renderPhenotypes(observations) {
    const phenotypes = observations.flatMap(item => {
      const value = hpoCode(item.code) ? item.code : item.valueCodeableConcept;
      const code = hpoCode(value);
      if (!code) return [];
      const status = item.valueBoolean === true ? "Present" : item.valueBoolean === false ? "Absent"
        : hpoCode(item.code) ? observationValue(item) : undefined;
      const onset = item.effectiveDateTime || item.effectivePeriod?.start;
      return [{ label: concept(value), code, status, onset: date(onset) }];
    });
    if (!phenotypes.length) {
      message("phenotypes", "No HPO-coded phenotypes are available.");
      return;
    }
    const list = document.createElement("ul");
    items(list, phenotypes.map(({ label, code, status }) => [label + " (" + code + ")", status].filter(Boolean).join(" · ")));
    byId("phenotypes").replaceChildren(list);
    byId("phenotype-details").hidden = false;
    items(byId("phenotype-detail-list"), phenotypes.map(({ label, code, status, onset }) =>
      label + " (" + code + ") · " + (status || "Presence not recorded") + " · Onset: " + recorded(onset)));
  }

  function clinicalOnset(condition) {
    const age = condition.onsetAge;
    return date(condition.onsetDateTime || condition.onsetPeriod?.start)
      || condition.onsetString || (age?.value == null ? undefined : [age.value, age.unit || age.code].filter(Boolean).join(" "));
  }

  function renderContext(conditions, histories, implication, relatedOmim) {
    const diseases = [
      ...(implication?.component || []).map(item => item.valueCodeableConcept),
      ...conditions.map(item => item.code)
    ].filter(Boolean);
    const disease = diseases.find(mondoCode);
    const omim = diseases.map(item => item.coding?.find(code =>
      /omim/i.test(code.system || "") && /^(?:OMIM:)?\d{6}$/i.test(code.code))).find(Boolean) || relatedOmim;
    const recordedConditions = conditions.map(item =>
      [concept(item.code), concept(item.clinicalStatus), clinicalOnset(item)].filter(Boolean).join(" · "));
    const familyHistory = histories.flatMap(history => (history.condition || []).map(item =>
      [concept(history.relationship), concept(item.code), clinicalOnset(item)].filter(Boolean).join(" · ")));
    fields("clinical-context", [
      ["Disease", disease && [concept(disease), mondoCode(disease)].join(" · ")],
      ["Recorded conditions", recordedConditions.filter(Boolean).join("; ") || undefined],
      ["Family history", familyHistory.filter(Boolean).join("; ") || undefined]
    ]);
    if (omim) {
      const identifier = omim.code.replace(/^OMIM:/i, "");
      byId("omim-link").textContent = ["OMIM " + identifier, omim.display].filter(Boolean).join(" · ");
      link("omim-link", "https://omim.org/entry/" + identifier);
    }
    return disease;
  }

  function curatedEntries(csv) {
    // ClinGen exports include a preamble and quoted fields, including embedded commas.
    const rows = [[]];
    let field = "";
    let quoted = false;
    for (let index = 0; index < csv.length; index++) {
      const char = csv[index];
      if (char === '"') {
        if (quoted && csv[index + 1] === '"') {
          field += char;
          index++;
        } else {
          quoted = !quoted;
        }
      } else if (!quoted && (char === "," || char === "\n")) {
        rows.at(-1).push(field.trim());
        field = "";
        if (char === "\n") rows.push([]);
      } else {
        field += char;
      }
    }
    if (quoted) throw new Error("Unclosed CSV field");
    rows.at(-1).push(field.trim());

    const headerIndex = rows.findIndex(row =>
      row.some(value => /^(gene )?hgnc id$/i.test(value)) && row.some(value => /^mondo id$/i.test(value)));
    if (headerIndex < 0) throw new Error("ClinGen headers missing");
    const headers = rows[headerIndex].map(value => value.toLowerCase());
    const column = pattern => headers.findIndex(value => pattern.test(value));
    const hgnc = column(/^(gene )?hgnc id$/);
    const mondo = column(/^mondo id$/);
    const classification = column(/^classification$/);
    const panel = column(/^(gcep|expert panel|contributor)$/);
    const evaluated = column(/^(classification date|evaluation date|date)$/);
    const source = column(/^(online report|url|source link)$/);
    if ([classification, panel, evaluated].includes(-1)) throw new Error("ClinGen evidence columns missing");
    return rows.slice(headerIndex + 1).filter(row => row[classification]).map(row => ({
      geneId: row[hgnc],
      diseaseId: row[mondo],
      classification: row[classification],
      panel: row[panel],
      date: row[evaluated],
      source: row[source]
    }));
  }

  function renderEvidence(gene, disease, evidence) {
    const geneName = concept(gene);
    const geneId = coding(gene, /^HGNC:\d+$/i)?.code;
    const diseaseId = mondoCode(disease);
    if (!geneName || !diseaseId) {
      message("clingen-evidence", "A gene and MONDO-coded disease are needed to match ClinGen evidence.");
      return;
    }
    const input = byId("clingen-file");
    const status = byId("clingen-import-status");
    const source = geneId ? "https://search.clinicalgenome.org/kb/genes/" + geneId
      : "https://search.clinicalgenome.org/kb/gene-validity";
    const matchesPair = entry => entry?.geneId === geneId && entry?.diseaseId === diseaseId;
    function show(entry) {
      fields("clingen-evidence", [
        ["Gene–disease pair", geneName + " — " + concept(disease)],
        ["Validity classification", entry?.classification || "No curated entry loaded"],
        ["Expert panel", entry?.panel],
        ["Evaluation date", entry?.date]
      ]);
      if (entry?.synthetic) {
        const note = document.createElement("p");
        note.textContent = "Illustrative evidence metadata for the synthetic case.";
        byId("clingen-evidence").append(note);
      }
      const entrySource = /^https:\/\/(?:search\.)?clinicalgenome\.org(?:\/|$)/i.test(entry?.source || "")
        ? entry.source : source;
      link("clingen-link", entrySource);
    }

    show(matchesPair(evidence) ? evidence : undefined);
    byId("clingen-import").hidden = Boolean(evidence) || !geneId;
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      try {
        const matching = curatedEntries(await file.text()).filter(matchesPair)
          .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
        show(matching[0]);
        status.textContent = matching.length ? "Matched by HGNC and MONDO identifiers."
          : "The selected file has no matching gene–disease entry.";
      } catch {
        status.textContent = "Could not read this file as a ClinGen gene–disease validity CSV.";
      } finally {
        input.value = "";
      }
    };
  }

  function listOrMessage(id, values, empty) {
    if (!values.length) {
      message(id, empty);
      return;
    }
    const list = document.createElement("ul");
    items(list, values);
    byId(id).replaceChildren(list);
  }

  function validResult(resource) {
    return !["entered-in-error", "cancelled"].includes(resource.status);
  }

  function geneAndFinding(observation) {
    return [observationValue(component(observation, "48018-6")),
      observationValue(component(observation, "48004-6")) || observationValue(observation)].filter(Boolean).join(" · ");
  }

  function renderCancerReports(reports, observations, unavailable) {
    const cancerReports = newestReports(reports).filter(report => validResult(report) &&
      [report.code?.text, ...(report.code?.coding || []).map(item => item.display)].some(label =>
        /hereditary.*(?:cancer|tumou?r)|(?:cancer|oncology).*(?:germline|predisposition)|germline.*(?:cancer|oncology)|lynch syndrome|brca[12]?.*(?:test|panel|analysis)/i.test(label || "")));
    const container = byId("cancer-results");
    if (!cancerReports.length) {
      message("cancer-results", unavailable.includes("DiagnosticReport")
        ? "Hereditary cancer reports could not be retrieved." : "No hereditary cancer test reports were identified.");
      return;
    }

    container.replaceChildren(...cancerReports.map(report => {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = [concept(report.code), date(report.issued || report.effectiveDateTime), report.status]
        .filter(Boolean).join(" · ");
      details.append(summary);
      const conclusion = document.createElement("p");
      conclusion.textContent = report.conclusion || report.conclusionCode?.map(concept).filter(Boolean).join("; ")
        || "No overall conclusion was recorded.";
      details.append(conclusion);
      const results = reportResults(report, observations).filter(validResult);
      const variants = results.filter(item => fromCode(item, "69548-6"));
      const list = document.createElement("ul");
      items(list, variants.map(variant => {
        const implication = variant.id && results.find(item =>
          (fromCode(item, "53037-8") || component(item, "53037-8")) &&
          item.derivedFrom?.some(reference => referenceId(reference) === variant.id ||
            reference.reference === "#" + variant.id));
        const classification = observationValue(component(implication, "53037-8")) ||
          observationValue(implication) || observationValue(component(variant, "53037-8")) ||
          concept(variant.interpretation?.[0]);
        return [geneAndFinding(variant), observationValue(component(variant, "48005-3")),
          observationValue(component(variant, "53034-5")), classification].filter(Boolean).join(" · ") ||
          "Variant details not provided";
      }));
      if (variants.length) {
        details.append(list);
      } else {
        const note = document.createElement("p");
        note.textContent = unavailable.includes("Observation") || report.result?.length
          ? "No linked variant details are available."
          : "The report contains no linked variant results.";
        details.append(note);
      }
      const attachment = report.presentedForm?.find(item => /^https:\/\//i.test(item.url || ""));
      if (attachment) {
        const source = document.createElement("a");
        source.href = attachment.url;
        source.textContent = "Open source lab report";
        details.append(source);
      }
      return details;
    }));
    container.firstElementChild.open = true;
  }

  function renderDrugEffects(reports, observations, unavailable) {
    const groups = [
      { results: observations },
      ...reports.filter(validResult).map(report => ({ report, results: reportResults(report, observations) }))
    ];
    const effects = new Map();
    for (const { report, results } of groups) {
      for (const effect of results.filter(validResult)) {
        const therapeuticCode = concept => concept?.coding?.some(code => code.code === "therapeutic-implication");
        const interpretations = (effect.component || []).filter(item => therapeuticCode(item.code));
        if (!interpretations.length && !therapeuticCode(effect.code) &&
          !effect.meta?.profile?.some(profile => /\/therapeutic-implication(?:\||$)/.test(profile))) continue;
        const drugNames = (effect.component || []).filter(item => fromCode(item, "51963-7"))
          .map(observationValue).filter(Boolean);
        const description = [...interpretations.map(observationValue), observationValue(effect),
          ...(effect.note || []).map(note => note.text)].filter(Boolean).join(" · ");
        if (!drugNames.length || !description) continue;
        const findings = (effect.derivedFrom || []).flatMap(reference => {
          const local = reference.reference?.match(/^#(.+)$/)?.[1];
          const remote = referenceId(reference);
          const finding = local
            ? report?.contained?.find(item => item.resourceType === "Observation" && item.id === local)
            : remote && observations.find(item => item.id === remote);
          return finding && validResult(finding) ? [geneAndFinding(finding)] : [];
        }).filter(Boolean);
        const entry = [drugNames.join(", "), description, ...findings,
          date(effect.effectiveDateTime || effect.issued), effect.status].filter(Boolean).join(" — ");
        effects.set(effect, entry);
      }
    }
    listOrMessage("pgx-effects", [...new Set(effects.values())], unavailable.includes("Observation")
      ? "Pharmacogenomic observations could not be retrieved."
      : "No gene–drug effects were reported in the available results.");
  }

  async function loadMedicationStatements(client) {
    if (!client.patient.id) return undefined;
    try {
      const query = new URLSearchParams({ patient: client.patient.id });
      const resources = await client.request("MedicationStatement?" + query, { flat: true, pageLimit: 0 });
      return resources.filter(resource => resource.resourceType === "MedicationStatement");
    } catch {
      return undefined;
    }
  }

  function renderMedicationContext(requests, allergies, statements) {
    const current = (statements || []).filter(item => item.status === "active");
    const orders = (requests || []).filter(item => item.status === "active" && item.intent === "order");
    const reported = new Set(current.map(medicationName));
    const medications = [
      ...[...reported].map(name => name + " · Reported in use"),
      ...orders.map(medicationName).filter(name => !reported.has(name)).map(name => name + " · Active order")
    ];
    if (!statements) medications.push("Reported medication use was unavailable.");
    if (!requests) medications.push("Medication orders were unavailable.");
    listOrMessage("pgx-medications", [...new Set(medications)], "No current medication records found.");

    const medicationAllergies = (allergies || []).filter(item => item.category?.includes("medication") &&
      !item.verificationStatus?.coding?.some(code => ["refuted", "entered-in-error"].includes(code.code)) &&
      !item.clinicalStatus?.coding?.some(code => ["inactive", "resolved"].includes(code.code)));
    listOrMessage("pgx-allergies", medicationAllergies.map(item => {
      const reactions = (item.reaction || []).flatMap(reaction => (reaction.manifestation || []).map(concept));
      return [allergyName(item), item.type === "intolerance" ? "Intolerance" : undefined,
        ...new Set(reactions.filter(Boolean))].filter(Boolean).join(" · ");
    }), allergies ? "No active medication allergies or intolerances recorded." : "Allergy records were unavailable.");
  }

  function render(data) {
    const { report, variant, related } = findResult(data);
    const implication = variant?.id && related.find(item =>
      (fromCode(item, "53037-8") || component(item, "53037-8")) &&
      item.derivedFrom?.some(reference => referenceId(reference) === variant.id ||
        reference.reference === "#" + variant.id));
    renderReport(report, data.server);
    const gene = renderVariant(variant, implication);
    renderPhenotypes(data.observations);
    const disease = renderContext(data.conditions, data.histories, implication, data.relatedOmim);
    renderEvidence(gene, disease, data.evidence);
    renderCancerReports(data.reports, data.observations, data.unavailable || []);
    renderDrugEffects(data.reports, data.observations, data.unavailable || []);
    if (data === demo) renderMedicationContext([], demo.allergies, demo.medications);
  }

  async function load(client) {
    const status = byId("case-status");
    status.textContent = "Loading genomic case data…";
    const types = ["DiagnosticReport", "Observation", "Condition", "FamilyMemberHistory"];
    if (!client.patient.id) {
      status.textContent = "The SMART launch did not supply a patient context.";
      return;
    }
    const query = new URLSearchParams({ patient: client.patient.id });
    const responses = await Promise.allSettled(types.map(async type => {
      const resources = await client.request(type + "?" + query, { flat: true, pageLimit: 0 });
      return resources.filter(resource => resource.resourceType === type);
    }));
    const [reports, observations, conditions, histories] = responses.map(result =>
      result.status === "fulfilled" ? result.value : []);
    const unavailable = types.filter((_, index) => responses[index].status === "rejected");
    try {
      render({ reports, observations, conditions, histories, unavailable, server: client.state?.serverUrl });
      status.textContent = unavailable.length
        ? "Could not retrieve: " + unavailable.join(", ") + ". Available case data is shown below."
        : "";
      return { conditions: unavailable.includes("Condition") ? undefined : conditions };
    } catch {
      status.textContent = "The genomic case data could not be displayed.";
    }
  }

  const code = (system, id, display) => ({ coding: [{ system, code: id, display }] });
  const observationCode = id => code(loinc, id);
  const componentValue = (id, valueString) => ({ code: observationCode(id), valueString });
  const hgnc = code("http://www.genenames.org/geneId", "HGNC:9588", "PTEN");
  const mondo = code("http://purl.obolibrary.org/obo/mondo.owl", "MONDO:0017623", "PTEN hamartoma tumor syndrome");

  const demo = {
    patient: {
      resourceType: "Patient",
      name: [{ text: "Jordan Williams" }],
      birthDate: "1982-03-18",
      gender: "female"
    },
    medications: [{
      resourceType: "MedicationStatement",
      status: "active",
      medicationCodeableConcept: { text: "Lisinopril" }
    }],
    allergies: [{
      resourceType: "AllergyIntolerance",
      category: ["medication"],
      code: { text: "Amoxicillin" },
      reaction: [{ manifestation: [{ text: "Hives" }] }]
    }],
    reports: [{
      resourceType: "DiagnosticReport",
      code: { text: "Hereditary Cancer Panel" },
      issued: "2026-10-12T12:00:00Z",
      status: "final",
      conclusion: "This fictional report records a heterozygous PTEN finding classified as pathogenic.",
      result: [{ reference: "Observation/demo-variant" }]
    }, {
      resourceType: "DiagnosticReport",
      code: { text: "Pharmacogenomic Panel" },
      issued: "2026-10-10T12:00:00Z",
      status: "final",
      result: [{ reference: "Observation/demo-drug-effect" }]
    }],
    observations: [{
      resourceType: "Observation",
      id: "demo-drug-effect",
      status: "final",
      code: code("http://hl7.org/fhir/uv/genomics-reporting/CodeSystem/tbd-codes-cs", "therapeutic-implication"),
      derivedFrom: [{ reference: "Observation/demo-dpyd" }],
      component: [{ code: observationCode("51963-7"), valueCodeableConcept: { text: "Capecitabine" } }],
      note: [{ text: "Illustrative lab interpretation: reduced DPD activity is associated with increased risk of severe fluoropyrimidine toxicity." }]
    }, {
      resourceType: "Observation",
      id: "demo-dpyd",
      status: "final",
      code: observationCode("84413-4"),
      valueString: "*1 / *2A",
      component: [componentValue("48018-6", "DPYD")]
    }, {
      resourceType: "Observation",
      id: "demo-variant",
      code: observationCode("69548-6"),
      valueString: "Present",
      component: [
        { code: observationCode("48018-6"), valueCodeableConcept: hgnc },
        componentValue("48004-6", "NM_000314.8:c.697C>T"),
        componentValue("48005-3", "p.Arg233*"),
        componentValue("53034-5", "Heterozygous")
      ]
    }, {
      resourceType: "Observation",
      code: observationCode("53037-8"),
      derivedFrom: [{ reference: "Observation/demo-variant" }],
      effectiveDateTime: "2026-10-12",
      component: [componentValue("53037-8", "Pathogenic")]
    }, {
      resourceType: "Observation",
      code: code("http://human-phenotype-ontology.org", "HP:0000256", "Macrocephaly"),
      valueBoolean: true
    }],
    conditions: [{
      resourceType: "Condition",
      code: mondo
    }, {
      resourceType: "Condition",
      code: { text: "Breast cancer" }
    }],
    histories: [{
      resourceType: "FamilyMemberHistory",
      relationship: { text: "Mother" },
      condition: [{ code: { text: "Breast cancer" } }]
    }, {
      resourceType: "FamilyMemberHistory",
      relationship: { text: "Maternal aunt" },
      condition: [{ code: { text: "Thyroid cancer" } }]
    }],
    relatedOmim: { code: "158350", display: "Related condition: Cowden syndrome 1" },
    evidence: {
      synthetic: true,
      geneId: "HGNC:9588",
      diseaseId: "MONDO:0017623",
      classification: "Definitive (illustrative)",
      panel: "Hereditary Cancer Expert Panel (illustrative)",
      date: "2026-10-12 (synthetic)"
    }
  };

  return { demo, load, render, loadMedicationStatements, renderMedicationContext };
})();

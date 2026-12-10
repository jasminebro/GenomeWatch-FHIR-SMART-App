"use strict";

const ShareSummary = (() => {
  const loinc = "http://loinc.org";
  const supplementalSystem = "https://jasminebro.github.io/GenomeWatch-FHIR-SMART-App/CodeSystem/summary-sections";
  const xhtml = "http://www.w3.org/1999/xhtml";

  function narrative(lines, status = "additional") {
    const div = document.createElementNS(xhtml, "div");
    for (const line of lines) {
      const paragraph = document.createElementNS(xhtml, "p");
      paragraph.textContent = line;
      div.append(paragraph);
    }
    return { status, div: new XMLSerializer().serializeToString(div) };
  }

  function dashboardLines(ids) {
    return ids.flatMap(id => {
      const root = document.getElementById(id);
      if (!root || root.closest("[hidden]")) return [];
      const selector = "p, li, dt, h3, h4, summary, a";
      const elements = root.matches(selector) ? [root] : [...root.querySelectorAll(selector)];
      const lines = elements
        .filter(element => !element.closest("[hidden]") && !element.parentElement.closest("p, li"))
        .map(element => {
          if (element.tagName === "DT") {
            return [element.textContent, element.nextElementSibling?.textContent].join(": ");
          }
          if (element.tagName === "A") {
            return element.protocol === "https:" ? element.textContent + ": " + element.href : "";
          }
          return element.textContent;
        })
        .map(line => line.trim()).filter(Boolean);
      return lines.length ? lines : [root.textContent.trim()].filter(Boolean);
    });
  }

  function supplement(title, code, ids) {
    const lines = dashboardLines(ids);
    return lines.length ? [{
      title,
      code: { coding: [{ system: supplementalSystem, code }] },
      text: narrative(lines)
    }] : [];
  }

  function assemble(patient, sections, synthetic) {
    const timestamp = new Date().toISOString();
    const uuid = () => "urn:uuid:" + crypto.randomUUID();
    const patientUrl = uuid();
    const authorUrl = uuid();
    const subject = { reference: patientUrl };
    const entries = [];
    const patientFields = new Set(["AllergyIntolerance", "Immunization", "FamilyMemberHistory"]);
    const compositionSections = sections.map(({ title, sectionCode, resources }) => {
      const section = { title, code: { coding: [{ system: loinc, code: sectionCode }] } };
      if (resources?.length) {
        section.entry = resources.map(resource => {
          const fullUrl = uuid();
          const patientField = patientFields.has(resource.resourceType) ? "patient" : "subject";
          entries.push({ fullUrl, resource: { ...resource, [patientField]: subject } });
          return { reference: fullUrl };
        });
      } else {
        section.text = narrative([
          resources ? "No entries were returned." : "This information could not be retrieved."
        ], "generated");
        section.emptyReason = {
          coding: [{ system: "http://terminology.hl7.org/CodeSystem/list-empty-reason", code: "unavailable" }]
        };
      }
      return section;
    });

    compositionSections.push(
      ...supplement("Genomic findings and hereditary cancer tests", "genomic-findings",
        ["genetic-test", "report-details", "genomic-finding", "cancer-results"]),
      ...supplement("Phenotype, disease and family history", "phenotype-context",
        ["phenotypes", "phenotype-details", "clinical-context", "omim-link"]),
      ...supplement("ClinGen evidence", "clingen-evidence", ["clingen-evidence", "clingen-link"]),
      ...supplement("Pharmacogenomics", "pharmacogenomics",
        ["pgx-medications", "pgx-allergies", "pgx-effects"]),
      ...(synthetic ? supplement("Simulated Clinical ML assessment", "synthetic-clinical-ml",
        ["clinical-ml-demo"]) : [])
    );
    // The first entry of a FHIR document Bundle is its Composition.
    return {
      resourceType: "Bundle",
      type: "document",
      identifier: { system: "urn:ietf:rfc:3986", value: uuid() },
      timestamp,
      entry: [
        {
          fullUrl: uuid(),
          resource: {
            resourceType: "Composition",
            status: "final",
            type: { coding: [{ system: loinc, code: "60591-5" }] },
            subject,
            date: timestamp,
            author: [{ reference: authorUrl, display: "GenomeWatch" }],
            title: synthetic ? "GenomeWatch synthetic summary" : "GenomeWatch sandbox summary",
            section: compositionSections
          }
        },
        { fullUrl: patientUrl, resource: patient },
        { fullUrl: authorUrl, resource: { resourceType: "Device", deviceName: [{ name: "GenomeWatch", type: "user-friendly-name" }] } },
        ...entries
      ]
    };
  }

  return { assemble };
})();

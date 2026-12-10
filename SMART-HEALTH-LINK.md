# How the SMART Health Link works

**Create health link** packages the available dashboard information into an encrypted snapshot. The QR code opens the same link as **Open shared summary**. A compatible viewer retrieves and decrypts the document after the recipient opens the link.

## Sequence diagram

```mermaid
sequenceDiagram
    actor Patient
    participant App as GenomeWatch in the browser
    participant FHIR as SMART Health IT FHIR sandbox
    participant Host as SMART Health Link demo host
    participant Viewer as Compatible viewer

    Patient->>App: 1. Open the synthetic case or sign in to the sandbox
    alt Signed-in sandbox case
        App->>FHIR: Read authorized patient data
        FHIR-->>App: Return patient-scoped FHIR resources
    else Synthetic case
        App->>App: Load the fictional record
    end
    Patient->>App: Select Create health link
    App->>App: 2. Assemble an IPS-style FHIR document Bundle
    App->>App: 3. Generate a random key and encrypt the Bundle
    App->>Host: 4. Create a manifest and upload the ciphertext
    Host-->>App: Confirm the upload
    App-->>Patient: 5. Show the SMART Health Link and QR code
    Patient->>Viewer: Open the link or scan the QR code
    Viewer->>Host: Request the manifest and encrypted file
    Host-->>Viewer: Return the manifest and ciphertext
    Viewer->>Viewer: Decrypt with the key from the link and display the summary
```

## Follow the numbered steps

1. **Retrieve.** The signed-in app reads the authorized Patient and requests the available patient-scoped resources from the sandbox. This happens as the dashboard loads, before the share button is enabled. The synthetic mode loads fictional data locally instead. If the patient imports a matching ClinGen CSV, GenomeWatch reads it locally and the displayed match is included when the button is selected.
2. **Assemble.** GenomeWatch creates a FHIR R4 document Bundle with a patient-summary Composition first. Its core sections cover problems, medication, and allergies, with immunizations and selected results when available. Structured entries use Bundle-local references. Supplemental sections carry the displayed genomic, hereditary cancer, phenotype and disease context, family history, pharmacogenomics, and ClinGen details as readable FHIR narrative. The demo adds its simulated Clinical ML results, actions, and disclaimer. The document follows the IPS structure used in this exercise and has not undergone formal IPS profile validation.
3. **Encrypt.** The browser creates a fresh random 256-bit key and encrypts the FHIR JSON using compact JWE with AES-256-GCM. The unencrypted summary and key stay in the browser during upload.
4. **Upload.** The app asks the public demo service to create a manifest, then uses the returned management token to upload the encrypted file. The management token is used for upload only and is absent from the QR code and shared link.
5. **Share.** After the upload succeeds, the app builds the SMART Health Link payload from the manifest address and decryption key. It places the payload in the viewer URL fragment and encodes that URL in the QR code. The viewer reads the payload, fetches the manifest and encrypted file, and decrypts the Bundle locally. Viewer layouts can differ, so look for the supplemental section titles or open the underlying FHIR document if your viewer offers that option.

The link contains the key needed to open this snapshot. Share it only with the intended recipient. Use only fictional or sandbox records with the public demo service. The app enables upload in its fictional mode and for supported SMART Health IT sandbox origins.

## Demonstrate it aloud

> GenomeWatch gets the sandbox patient’s information and puts it into a FHIR patient summary. It encrypts the summary in the browser and sends the encrypted file to a hosting service. The QR code carries the link and key, so the viewer can retrieve and unlock the summary.

For the credential demo, open the synthetic case and create a link. Scan it or open it from the same browser. Point to one finding in the dashboard, such as the DPYD–capecitabine interpretation, and find it again under **Pharmacogenomics** in the viewer. Then explain the five steps without reading the script.

[SMART Health Links specification](https://hl7.org/fhir/uv/smart-health-cards-and-links/links-specification.html) · [International Patient Summary implementation guide](https://hl7.org/fhir/uv/ips/)

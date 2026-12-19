// Fictional opportunities for the demo, not open solicitations.
window.GF_DATA = {
  profile: { name: 'Northstar Materials', state: 'Michigan', focus: 'Manufacturing, materials' },
  opportunities: [
    ['o1', 'Advanced manufacturing feasibility', 'NSF', 'Research award', 'Manufacturing, materials, robotics', 'Test the feasibility of a novel manufacturing process before scale-up.', 'https://seedfund.nsf.gov/', 45],
    ['o2', 'Industrial energy efficiency pilot', 'DOE', 'Research award', 'Energy, manufacturing, efficiency', 'Evaluate energy savings in a representative industrial workflow.', 'https://www.energy.gov/sbir/small-business-innovation-research-and-small-business-technology-transfer', 32],
    ['o3', 'Accessible health IT prototype', 'NIH', 'Research award', 'Health IT, accessibility, software', 'Evaluate an accessibility improvement for a non-clinical health information workflow.', 'https://seed.nih.gov/small-business-funding/find-funding/sbir-sttr-funding-opportunities', 63],
    ['o4', 'Clean water monitoring prototype', 'EPA', 'Research award', 'Water, sensors, environment', 'Evaluate a prototype for routine environmental monitoring.', 'https://www.epa.gov/sbir', 78],
    ['o5', 'Rural equipment modernization', 'USDA', 'Technical assistance', 'Rural, equipment, operations', 'Explore support for modernizing equipment at a rural business.', 'https://www.rd.usda.gov/programs-services', 99],
    ['o6', 'Commercialization readiness study', 'NSF', 'Research award', 'Software, manufacturing, commercialization', 'Validate demand and document an adoption plan for a new product.', 'https://seedfund.nsf.gov/', 110],
  ].map(([id, title, agency, type, tags, summary, resource, days]) => ({ id, title, agency, type, tags, summary, resource, days })),
  stages: ['Saved', 'Evaluating', 'Drafting', 'Review', 'Submitted'],
  requirements: ['Check the official notice and applicant eligibility', 'Confirm the deadline and submission portal', 'Collect project scope and budget', 'Review the application before submission'],
  readiness: [
    ['sam', 'Entity registration', 'Confirm whether the opportunity requires active SAM.gov registration and a Unique Entity ID.', 'https://sam.gov/entity-registration'],
    ['account', 'Submission access', 'Confirm who is authorized to submit and which portal the agency uses.', 'https://www.grants.gov/applicants/applicant-registration'],
    ['documents', 'Application documents', 'Use the official notice to confirm forms, supporting documents, and signatures.', 'https://www.grants.gov/applicants/apply-for-grants'],
  ],
  sections: ['Project summary', 'Approach', 'Budget notes'],
};

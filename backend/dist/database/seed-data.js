import { supabaseAdmin } from '../services/supabaseAdmin.js';
// Sample clinical trials data
export const sampleTrials = [
    {
        nct_id: 'NCT05123456',
        title: 'Phase III Study of Novel Immunotherapy in Advanced Melanoma',
        status: 'RECRUITING',
        conditions: ['Melanoma', 'Skin Cancer', 'Advanced Melanoma'],
        interventions: ['Drug: Pembrolizumab', 'Drug: Novel Immunotherapy Agent'],
        eligibility_criteria: `
      Inclusion Criteria:
      - Age 18 years or older
      - Histologically confirmed advanced melanoma
      - ECOG performance status 0-1
      - Adequate organ function
      - Life expectancy > 3 months

      Exclusion Criteria:
      - Prior immunotherapy with PD-1/PD-L1 inhibitors
      - Active autoimmune disease
      - Pregnancy or nursing
      - Severe cardiovascular disease
    `,
        locations: [
            {
                facility: 'MD Anderson Cancer Center',
                city: 'Houston',
                state: 'Texas',
                country: 'United States',
                status: 'RECRUITING'
            },
            {
                facility: 'Memorial Sloan Kettering',
                city: 'New York',
                state: 'New York',
                country: 'United States',
                status: 'RECRUITING'
            }
        ],
        sponsors: [
            { name: 'Bristol Myers Squibb', type: 'lead' },
            { name: 'National Cancer Institute', type: 'collaborator' }
        ],
        study_type: 'INTERVENTIONAL',
        phase: 'PHASE3',
        enrollment: 500,
        url: 'https://clinicaltrials.gov/study/NCT05123456',
        structured_criteria: {
            inclusion_criteria: [
                {
                    criterion: 'Age 18 years or older',
                    category: 'age',
                    operator: '>=',
                    value: 18,
                    unit: 'years'
                },
                {
                    criterion: 'Histologically confirmed advanced melanoma',
                    category: 'condition',
                    operator: 'contains',
                    value: 'melanoma'
                },
                {
                    criterion: 'ECOG performance status 0-1',
                    category: 'performance',
                    operator: '<=',
                    value: 1
                }
            ],
            exclusion_criteria: [
                {
                    criterion: 'Prior immunotherapy with PD-1/PD-L1 inhibitors',
                    category: 'treatment',
                    operator: 'contains',
                    value: 'PD-1'
                },
                {
                    criterion: 'Active autoimmune disease',
                    category: 'condition',
                    operator: 'contains',
                    value: 'autoimmune'
                }
            ],
            key_biomarkers: ['PD-L1', 'BRAF', 'NRAS'],
            age_requirements: {
                min_age: 18,
                max_age: null,
                age_unit: 'years'
            },
            performance_status: {
                ecog_max: 1,
                karnofsky_min: 80
            }
        }
    },
    {
        nct_id: 'NCT05234567',
        title: 'CAR-T Cell Therapy for Relapsed B-Cell Lymphoma',
        status: 'RECRUITING',
        conditions: ['B-Cell Lymphoma', 'Non-Hodgkin Lymphoma', 'Relapsed Lymphoma'],
        interventions: ['Biological: CAR-T Cell Infusion', 'Drug: Lymphodepletion Chemotherapy'],
        eligibility_criteria: `
      Inclusion Criteria:
      - Age 18-75 years
      - Relapsed or refractory B-cell lymphoma
      - CD19+ tumor cells
      - ECOG performance status 0-2
      - Adequate cardiac function (LVEF ≥ 45%)
      - Adequate pulmonary function

      Exclusion Criteria:
      - CNS involvement
      - Active hepatitis B or C
      - HIV infection
      - Severe organ dysfunction
      - Concurrent malignancy
    `,
        locations: [
            {
                facility: 'University of Pennsylvania',
                city: 'Philadelphia',
                state: 'Pennsylvania',
                country: 'United States',
                status: 'RECRUITING'
            },
            {
                facility: 'Stanford University',
                city: 'Palo Alto',
                state: 'California',
                country: 'United States',
                status: 'RECRUITING'
            }
        ],
        sponsors: [
            { name: 'Novartis', type: 'lead' },
            { name: 'University of Pennsylvania', type: 'collaborator' }
        ],
        study_type: 'INTERVENTIONAL',
        phase: 'PHASE2',
        enrollment: 150,
        url: 'https://clinicaltrials.gov/study/NCT05234567'
    },
    {
        nct_id: 'NCT05345678',
        title: 'Precision Medicine Approach in HER2+ Breast Cancer',
        status: 'RECRUITING',
        conditions: ['Breast Cancer', 'HER2-Positive Breast Cancer', 'Metastatic Breast Cancer'],
        interventions: ['Drug: Trastuzumab', 'Drug: Pertuzumab', 'Drug: Novel HER2 ADC'],
        eligibility_criteria: `
      Inclusion Criteria:
      - Female, age 18 years or older
      - HER2-positive breast cancer (IHC 3+ or FISH amplified)
      - Metastatic or locally advanced disease
      - ECOG performance status 0-1
      - Adequate hematologic function
      - No prior HER2-targeted therapy

      Exclusion Criteria:
      - Pregnancy or breastfeeding
      - Known brain metastases
      - Severe cardiac dysfunction (LVEF < 50%)
      - Active infection
      - Other invasive malignancy within 5 years
    `,
        locations: [
            {
                facility: 'Dana-Farber Cancer Institute',
                city: 'Boston',
                state: 'Massachusetts',
                country: 'United States',
                status: 'RECRUITING'
            }
        ],
        sponsors: [
            { name: 'Roche', type: 'lead' }
        ],
        study_type: 'INTERVENTIONAL',
        phase: 'PHASE2',
        enrollment: 200,
        url: 'https://clinicaltrials.gov/study/NCT05345678'
    },
    {
        nct_id: 'NCT05456789',
        title: 'Alzheimer\'s Disease Prevention Trial with Novel Tau Inhibitor',
        status: 'RECRUITING',
        conditions: ['Alzheimer Disease', 'Mild Cognitive Impairment', 'Dementia'],
        interventions: ['Drug: Novel Tau Inhibitor', 'Drug: Placebo'],
        eligibility_criteria: `
      Inclusion Criteria:
      - Age 60-85 years
      - Mild cognitive impairment or early Alzheimer's disease
      - Positive amyloid PET scan
      - MMSE score 20-26
      - Stable medications for 3 months

      Exclusion Criteria:
      - Other causes of dementia
      - Significant psychiatric illness
      - Unstable medical conditions
      - Use of investigational drugs within 30 days
      - MRI contraindications
    `,
        locations: [
            {
                facility: 'Mayo Clinic',
                city: 'Rochester',
                state: 'Minnesota',
                country: 'United States',
                status: 'RECRUITING'
            },
            {
                facility: 'Johns Hopkins University',
                city: 'Baltimore',
                state: 'Maryland',
                country: 'United States',
                status: 'RECRUITING'
            }
        ],
        sponsors: [
            { name: 'National Institute on Aging', type: 'lead' },
            { name: 'Biogen', type: 'collaborator' }
        ],
        study_type: 'INTERVENTIONAL',
        phase: 'PHASE3',
        enrollment: 800,
        url: 'https://clinicaltrials.gov/study/NCT05456789'
    },
    {
        nct_id: 'NCT05567890',
        title: 'Type 2 Diabetes Prevention with Lifestyle Intervention',
        status: 'RECRUITING',
        conditions: ['Type 2 Diabetes', 'Prediabetes', 'Insulin Resistance'],
        interventions: ['Behavioral: Lifestyle Intervention', 'Behavioral: Standard Care'],
        eligibility_criteria: `
      Inclusion Criteria:
      - Age 18-70 years
      - BMI 25-40 kg/m²
      - Prediabetes (HbA1c 5.7-6.4%)
      - Ability to participate in physical activity
      - Informed consent

      Exclusion Criteria:
      - Type 1 or Type 2 diabetes
      - Pregnancy
      - Severe cardiovascular disease
      - Active substance abuse
      - Inability to comply with protocol
    `,
        locations: [
            {
                facility: 'Harvard School of Public Health',
                city: 'Boston',
                state: 'Massachusetts',
                country: 'United States',
                status: 'RECRUITING'
            }
        ],
        sponsors: [
            { name: 'Harvard University', type: 'lead' },
            { name: 'National Institute of Diabetes and Digestive and Kidney Diseases', type: 'collaborator' }
        ],
        study_type: 'INTERVENTIONAL',
        phase: null,
        enrollment: 1000,
        url: 'https://clinicaltrials.gov/study/NCT05567890'
    }
];
// Sample knowledge graph nodes
export const sampleKnowledgeNodes = [
    {
        node_type: 'condition',
        label: 'Melanoma',
        properties: {
            description: 'A type of skin cancer that develops from melanocytes',
            prevalence: 'Affects about 100,000 people per year in the US',
            risk_factors: ['UV exposure', 'fair skin', 'family history'],
            typical_age: '55-65 years',
            biomarkers: ['BRAF', 'NRAS', 'KIT', 'PD-L1']
        }
    },
    {
        node_type: 'treatment',
        label: 'Pembrolizumab',
        properties: {
            description: 'PD-1 checkpoint inhibitor immunotherapy',
            mechanism: 'Blocks PD-1 receptor to enhance T-cell response',
            approved_indications: ['melanoma', 'lung cancer', 'head and neck cancer'],
            common_side_effects: ['fatigue', 'rash', 'diarrhea'],
            contraindications: ['autoimmune disease', 'organ transplant']
        }
    },
    {
        node_type: 'biomarker',
        label: 'PD-L1',
        properties: {
            description: 'Programmed death-ligand 1 expression',
            test_method: 'Immunohistochemistry',
            clinical_significance: 'Predicts response to PD-1/PD-L1 inhibitors',
            cutoff_values: ['1%', '5%', '50%'],
            associated_cancers: ['lung', 'melanoma', 'bladder', 'kidney']
        }
    },
    {
        node_type: 'criterion',
        label: 'ECOG Performance Status',
        properties: {
            description: 'Eastern Cooperative Oncology Group performance status scale',
            scale: '0-5 (0=fully active, 5=dead)',
            clinical_use: 'Assess patient functional status in cancer trials',
            interpretation: {
                '0': 'Fully active',
                '1': 'Restricted in strenuous activity',
                '2': 'Ambulatory but unable to work',
                '3': 'Limited self-care',
                '4': 'Completely disabled'
            }
        }
    },
    {
        node_type: 'condition',
        label: 'B-Cell Lymphoma',
        properties: {
            description: 'Cancer of B-lymphocytes',
            subtypes: ['DLBCL', 'Follicular', 'Marginal zone', 'Mantle cell'],
            typical_age: '60-70 years',
            biomarkers: ['CD19', 'CD20', 'Ki-67'],
            staging: 'Ann Arbor staging system'
        }
    },
    {
        node_type: 'treatment',
        label: 'CAR-T Cell Therapy',
        properties: {
            description: 'Chimeric Antigen Receptor T-cell therapy',
            mechanism: 'Genetically modified T-cells to target cancer cells',
            targets: ['CD19', 'CD22', 'BCMA'],
            manufacturing_time: '2-4 weeks',
            side_effects: ['cytokine release syndrome', 'neurotoxicity']
        }
    },
    {
        node_type: 'condition',
        label: 'HER2-Positive Breast Cancer',
        properties: {
            description: 'Breast cancer with HER2 protein overexpression',
            prevalence: '15-20% of breast cancers',
            prognosis: 'Historically aggressive, but improved with targeted therapy',
            testing: 'IHC and/or FISH',
            targeted_therapies: ['trastuzumab', 'pertuzumab', 'T-DM1']
        }
    },
    {
        node_type: 'biomarker',
        label: 'HER2',
        properties: {
            description: 'Human epidermal growth factor receptor 2',
            testing_methods: ['IHC', 'FISH', 'ISH'],
            positive_criteria: 'IHC 3+ or FISH ratio ≥2.0',
            clinical_significance: 'Predicts response to HER2-targeted therapy',
            associated_cancers: ['breast', 'gastric', 'lung']
        }
    },
    {
        node_type: 'condition',
        label: 'Alzheimer Disease',
        properties: {
            description: 'Progressive neurodegenerative disease',
            prevalence: '6.5 million Americans',
            risk_factors: ['age', 'genetics', 'cardiovascular disease'],
            biomarkers: ['amyloid', 'tau', 'neurodegeneration'],
            diagnosis: 'Clinical assessment + biomarkers'
        }
    },
    {
        node_type: 'criterion',
        label: 'MMSE Score',
        properties: {
            description: 'Mini-Mental State Examination',
            scale: '0-30 points',
            interpretation: {
                '24-30': 'Normal',
                '18-23': 'Mild cognitive impairment',
                '12-17': 'Moderate cognitive impairment',
                '0-11': 'Severe cognitive impairment'
            },
            domains: ['orientation', 'registration', 'attention', 'recall', 'language']
        }
    }
];
// Sample knowledge graph edges
export const sampleKnowledgeEdges = [
    {
        relationship_type: 'treats',
        weight: 0.9,
        properties: {
            evidence_level: 'FDA approved',
            efficacy: 'high',
            response_rate: '35-45%'
        }
    },
    {
        relationship_type: 'predicts_response',
        weight: 0.8,
        properties: {
            correlation: 'positive',
            evidence: 'multiple clinical trials'
        }
    },
    {
        relationship_type: 'requires_for_eligibility',
        weight: 1.0,
        properties: {
            requirement_type: 'inclusion_criterion',
            frequency: 'always'
        }
    },
    {
        relationship_type: 'associated_with',
        weight: 0.7,
        properties: {
            association_type: 'pathological',
            strength: 'strong'
        }
    },
    {
        relationship_type: 'targets',
        weight: 0.95,
        properties: {
            mechanism: 'direct_binding',
            specificity: 'high'
        }
    }
];
// Function to seed the database
export async function seedDatabase() {
    try {
        console.log('🌱 Starting database seeding...');
        // Seed clinical trials
        console.log('📊 Seeding clinical trials...');
        for (const trial of sampleTrials) {
            try {
                const { data, error } = await supabaseAdmin
                    .from('clinical_trials')
                    .upsert(trial, { onConflict: 'nct_id' })
                    .select()
                    .single();
                if (error) {
                    console.error(`Error seeding trial ${trial.nct_id}:`, error);
                }
                else {
                    console.log(`✅ Seeded trial: ${trial.title}`);
                }
            }
            catch (error) {
                console.error(`Failed to seed trial ${trial.nct_id}:`, error);
            }
        }
        // Seed knowledge graph nodes
        console.log('🧠 Seeding knowledge graph nodes...');
        const nodeIds = [];
        for (const node of sampleKnowledgeNodes) {
            try {
                const { data, error } = await supabaseAdmin
                    .from('knowledge_nodes')
                    .insert(node)
                    .select()
                    .single();
                if (error) {
                    console.error('Error seeding knowledge node:', error);
                }
                else {
                    console.log(`✅ Seeded node: ${node.label}`);
                    nodeIds.push(data.id);
                }
            }
            catch (error) {
                console.error(`Failed to seed node ${node.label}:`, error);
            }
        }
        // Seed knowledge graph edges (with actual node IDs)
        console.log('🔗 Seeding knowledge graph edges...');
        if (nodeIds.length >= 2) {
            // Create some sample relationships between nodes
            const edgeRelationships = [
                { source: 0, target: 1, type: 'treats' }, // Melanoma -> Pembrolizumab
                { source: 1, target: 2, type: 'targets' }, // Pembrolizumab -> PD-L1
                { source: 0, target: 3, type: 'requires_for_eligibility' }, // Melanoma -> ECOG
                { source: 4, target: 5, type: 'treated_with' }, // B-Cell Lymphoma -> CAR-T
                { source: 6, target: 7, type: 'expresses' }, // HER2+ Breast Cancer -> HER2
                { source: 8, target: 9, type: 'assessed_by' } // Alzheimer's -> MMSE
            ];
            for (let i = 0; i < Math.min(edgeRelationships.length, sampleKnowledgeEdges.length); i++) {
                const relationship = edgeRelationships[i];
                const edgeData = sampleKnowledgeEdges[i];
                if (relationship.source < nodeIds.length && relationship.target < nodeIds.length) {
                    const edge = {
                        ...edgeData,
                        source_id: nodeIds[relationship.source],
                        target_id: nodeIds[relationship.target],
                        relationship_type: relationship.type
                    };
                    try {
                        const { data, error } = await supabaseAdmin
                            .from('knowledge_edges')
                            .insert(edge)
                            .select()
                            .single();
                        if (error) {
                            console.error('Error seeding knowledge edge:', error);
                        }
                        else {
                            console.log(`✅ Seeded edge: ${relationship.type}`);
                        }
                    }
                    catch (error) {
                        console.error(`Failed to seed edge ${relationship.type}:`, error);
                    }
                }
            }
        }
        console.log('🎉 Database seeding completed successfully!');
    }
    catch (error) {
        console.error('❌ Database seeding failed:', error);
        throw error;
    }
}
// Function to clear all seed data (useful for testing)
export async function clearSeedData() {
    try {
        console.log('🧹 Clearing seed data...');
        // Delete in reverse order due to foreign key constraints
        await supabaseAdmin.from('knowledge_edges').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabaseAdmin.from('knowledge_nodes').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabaseAdmin.from('matching_results').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabaseAdmin.from('clinical_trials').delete().like('nct_id', 'NCT05%');
        console.log('✅ Seed data cleared successfully!');
    }
    catch (error) {
        console.error('❌ Failed to clear seed data:', error);
        throw error;
    }
}
// CLI interface if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const command = process.argv[2];
    switch (command) {
        case 'seed':
            await seedDatabase();
            break;
        case 'clear':
            await clearSeedData();
            break;
        case 'reset':
            await clearSeedData();
            await seedDatabase();
            break;
        default:
            console.log('Usage: tsx seed-data.ts [seed|clear|reset]');
            break;
    }
    process.exit(0);
}

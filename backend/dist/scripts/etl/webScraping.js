import axios from 'axios';
import * as cheerio from 'cheerio';
export class MedicalWebScraper {
    userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36';
    requestDelay = 2000; // 2 seconds between requests
    async scrapeTrialsFromSource(sourceConfig, condition, maxResults = 50) {
        const results = [];
        try {
            console.log(`🔍 Scraping trials from ${sourceConfig.name} for condition: ${condition}`);
            // Build search URL
            const searchParams = new URLSearchParams({
                ...sourceConfig.searchParams,
                q: condition,
                condition: condition
            });
            const searchUrl = `${sourceConfig.baseUrl}${sourceConfig.searchEndpoint}?${searchParams}`;
            const response = await this.makeRequest(searchUrl);
            const $ = cheerio.load(response);
            const trialElements = $(sourceConfig.selectors.trialContainer);
            console.log(`Found ${trialElements.length} trial elements`);
            for (let i = 0; i < Math.min(trialElements.length, maxResults); i++) {
                const element = trialElements.eq(i);
                try {
                    const trialData = {
                        source: sourceConfig.name,
                        title: this.extractText($, element, sourceConfig.selectors.title),
                        nct_id: this.extractText($, element, sourceConfig.selectors.nctId),
                        description: this.extractText($, element, sourceConfig.selectors.description),
                        conditions: this.extractArray($, element, sourceConfig.selectors.conditions),
                        inclusion_criteria: [],
                        exclusion_criteria: [],
                        phase: this.extractText($, element, sourceConfig.selectors.phase),
                        status: this.extractText($, element, sourceConfig.selectors.status),
                        sponsor: this.extractText($, element, sourceConfig.selectors.sponsor),
                        locations: this.extractLocations($, element, sourceConfig.selectors.location),
                        url: this.extractUrl($, element, sourceConfig.selectors.detailsLink, sourceConfig.baseUrl),
                        last_updated: new Date().toISOString()
                    };
                    // Fetch detailed information if details link is available
                    if (trialData.url && trialData.url !== sourceConfig.baseUrl) {
                        const detailedData = await this.scrapeTrialDetails(trialData.url, sourceConfig);
                        Object.assign(trialData, detailedData);
                    }
                    results.push(trialData);
                    // Rate limiting
                    await new Promise(resolve => setTimeout(resolve, this.requestDelay));
                }
                catch (error) {
                    console.error(`Error processing trial element ${i}:`, error);
                }
            }
            console.log(`✅ Scraped ${results.length} trials from ${sourceConfig.name}`);
            return results;
        }
        catch (error) {
            console.error(`Error scraping from ${sourceConfig.name}:`, error);
            return results;
        }
    }
    async scrapeTrialDetails(url, sourceConfig) {
        try {
            const response = await this.makeRequest(url);
            const $ = cheerio.load(response);
            // Extract detailed eligibility criteria
            const inclusionText = this.extractText($, $('body'), '.inclusion-criteria, .eligibility-inclusion, #inclusion');
            const exclusionText = this.extractText($, $('body'), '.exclusion-criteria, .eligibility-exclusion, #exclusion');
            return {
                inclusion_criteria: inclusionText ? this.parseList(inclusionText) : [],
                exclusion_criteria: exclusionText ? this.parseList(exclusionText) : [],
                description: this.extractText($, $('body'), '.detailed-description, .study-description, #description') || undefined
            };
        }
        catch (error) {
            console.error(`Error scraping trial details from ${url}:`, error);
            return {};
        }
    }
    async makeRequest(url) {
        try {
            const response = await axios.get(url, {
                timeout: 15000,
                headers: {
                    'User-Agent': this.userAgent,
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                    'Accept-Encoding': 'gzip, deflate',
                    'DNT': '1',
                    'Connection': 'keep-alive'
                }
            });
            return response.data;
        }
        catch (error) {
            if (axios.isAxiosError(error)) {
                console.error(`HTTP request failed for ${url}:`, {
                    status: error.response?.status,
                    statusText: error.response?.statusText
                });
            }
            throw error;
        }
    }
    extractText($, element, selector) {
        if (!selector)
            return '';
        try {
            const found = element.find(selector).first();
            return found.length > 0 ? found.text().trim() : '';
        }
        catch (error) {
            return '';
        }
    }
    extractArray($, element, selector) {
        if (!selector)
            return [];
        try {
            const text = this.extractText($, element, selector);
            return text ? this.parseList(text) : [];
        }
        catch (error) {
            return [];
        }
    }
    extractLocations($, element, selector) {
        if (!selector)
            return [];
        try {
            const locationText = this.extractText($, element, selector);
            if (!locationText)
                return [];
            // Basic parsing - can be enhanced based on specific website formats
            const parts = locationText.split(',').map(s => s.trim());
            return [{
                    facility: parts[0] || '',
                    city: parts[1] || '',
                    country: parts[parts.length - 1] || ''
                }];
        }
        catch (error) {
            return [];
        }
    }
    extractUrl($, element, selector, baseUrl) {
        if (!selector || !baseUrl)
            return baseUrl || '';
        try {
            const href = element.find(selector).first().attr('href');
            if (!href)
                return baseUrl;
            // Handle relative URLs
            if (href.startsWith('http')) {
                return href;
            }
            else if (href.startsWith('/')) {
                return baseUrl + href;
            }
            else {
                return baseUrl + '/' + href;
            }
        }
        catch (error) {
            return baseUrl || '';
        }
    }
    parseList(text) {
        return text
            .split(/[;•·\n]/)
            .map(item => item.trim())
            .filter(item => item.length > 0)
            .slice(0, 10); // Limit to 10 items
    }
}
// Website configurations for different clinical trial sources
export const TRIAL_SOURCES = {
    // European Medicines Agency Clinical Data Publication Policy
    ema: {
        name: 'EMA Clinical Trials',
        baseUrl: 'https://www.ema.europa.eu',
        searchEndpoint: '/en/human-regulatory/research-development/clinical-trials/clinical-data-publication-policy',
        selectors: {
            trialContainer: '.clinical-trial-item',
            title: '.trial-title',
            description: '.trial-summary',
            conditions: '.conditions',
            phase: '.phase',
            status: '.status',
            sponsor: '.sponsor',
            location: '.location',
            detailsLink: 'a.details-link'
        },
        searchParams: {}
    },
    // WHO International Clinical Trials Registry Platform
    whoIctrp: {
        name: 'WHO ICTRP',
        baseUrl: 'https://www.who.int',
        searchEndpoint: '/clinical-trials-registry-platform/the-ictrp-search-portal',
        selectors: {
            trialContainer: '.trial-record',
            title: '.trial-title',
            nctId: '.trial-id',
            description: '.brief-summary',
            conditions: '.health-condition',
            phase: '.phase',
            status: '.recruitment-status',
            sponsor: '.primary-sponsor',
            location: '.location',
            detailsLink: 'a.full-record'
        },
        searchParams: {}
    },
    // National Cancer Institute Clinical Trials
    nciTrials: {
        name: 'NCI Clinical Trials',
        baseUrl: 'https://www.cancer.gov',
        searchEndpoint: '/about-cancer/treatment/clinical-trials/search',
        selectors: {
            trialContainer: '.clinical-trial',
            title: '.trial-title',
            nctId: '.nct-id',
            description: '.brief-summary',
            conditions: '.cancer-types',
            phase: '.trial-phase',
            status: '.trial-status',
            location: '.trial-locations',
            contact: '.contact-info',
            detailsLink: 'a.view-trial'
        },
        searchParams: {
            format: 'html'
        }
    }
};
export class SyntheticDataGenerator {
    generateSyntheticFHIRPatient() {
        const firstNames = ['John', 'Jane', 'Michael', 'Sarah', 'David', 'Lisa', 'Robert', 'Emily', 'James', 'Ashley'];
        const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez'];
        const birthDate = new Date();
        birthDate.setFullYear(birthDate.getFullYear() - (Math.floor(Math.random() * 60) + 20)); // Age 20-80
        return {
            resourceType: 'Patient',
            id: `synthetic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            identifier: [{
                    system: 'http://clara-synthetic-data.org/patient-id',
                    value: `SYN-${Math.random().toString(36).substr(2, 9).toUpperCase()}`
                }],
            name: [{
                    family: lastNames[Math.floor(Math.random() * lastNames.length)],
                    given: [firstNames[Math.floor(Math.random() * firstNames.length)]]
                }],
            gender: Math.random() > 0.5 ? 'male' : 'female',
            birthDate: birthDate.toISOString().split('T')[0],
            address: [{
                    city: 'Synthetic City',
                    state: 'SC',
                    country: 'US',
                    postalCode: '12345'
                }],
            extension: [{
                    url: 'http://clara-platform.org/synthetic-flag',
                    valueBoolean: true
                }]
        };
    }
    generateSyntheticCondition(patientId, conditionCode, conditionName) {
        const onsetDate = new Date();
        onsetDate.setMonth(onsetDate.getMonth() - Math.floor(Math.random() * 24)); // 0-24 months ago
        return {
            resourceType: 'Condition',
            id: `synthetic-condition-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            subject: {
                reference: `Patient/${patientId}`
            },
            code: {
                coding: [{
                        system: 'http://snomed.info/sct',
                        code: conditionCode,
                        display: conditionName
                    }]
            },
            clinicalStatus: {
                coding: [{
                        system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
                        code: 'active'
                    }]
            },
            onsetDateTime: onsetDate.toISOString(),
            extension: [{
                    url: 'http://clara-platform.org/synthetic-flag',
                    valueBoolean: true
                }]
        };
    }
    generateSyntheticObservation(patientId, observationType) {
        const observationTypes = {
            'hemoglobin': {
                code: '718-7',
                display: 'Hemoglobin [Mass/volume] in Blood',
                value: Math.random() * 6 + 8, // 8-14 g/dL
                unit: 'g/dL'
            },
            'platelet-count': {
                code: '777-3',
                display: 'Platelets [#/volume] in Blood',
                value: Math.random() * 300000 + 150000, // 150k-450k
                unit: '/uL'
            },
            'white-blood-cell': {
                code: '6690-2',
                display: 'Leukocytes [#/volume] in Blood',
                value: Math.random() * 7000 + 4000, // 4k-11k
                unit: '/uL'
            }
        };
        const obs = observationTypes[observationType];
        return {
            resourceType: 'Observation',
            id: `synthetic-obs-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            status: 'final',
            subject: {
                reference: `Patient/${patientId}`
            },
            code: {
                coding: [{
                        system: 'http://loinc.org',
                        code: obs.code,
                        display: obs.display
                    }]
            },
            valueQuantity: {
                value: Math.round(obs.value * 100) / 100,
                unit: obs.unit,
                system: 'http://unitsofmeasure.org'
            },
            effectiveDateTime: new Date().toISOString(),
            extension: [{
                    url: 'http://clara-platform.org/synthetic-flag',
                    valueBoolean: true
                }]
        };
    }
}
export const CANCER_CONDITION_CODES = {
    'breast-cancer': { code: '254837009', name: 'Malignant neoplasm of breast' },
    'lung-cancer': { code: '363358000', name: 'Malignant tumor of lung' },
    'colorectal-cancer': { code: '363406005', name: 'Malignant tumor of colon' },
    'prostate-cancer': { code: '126906006', name: 'Neoplasm of prostate' },
    'melanoma': { code: '372244006', name: 'Malignant melanoma' },
    'glioblastoma': { code: '63634009', name: 'Glioblastoma multiforme' },
    'pancreatic-cancer': { code: '372142009', name: 'Malignant tumor of pancreas' },
    'ovarian-cancer': { code: '363443007', name: 'Malignant tumor of ovary' }
};

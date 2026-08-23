import { supabase } from '../config/supabase.js';
export class ClinicalTrialMatcher {
    /**
     * Find matching clinical trials based on parsed medical conditions
     */
    static async findMatchingTrials(parsedCondition, extractedData, maxResults = 10) {
        const startTime = Date.now();
        console.log('🔍 Searching for matching clinical trials...');
        try {
            // Step 1: Get candidate trials from database
            const candidateTrials = await this.searchDatabase(parsedCondition);
            console.log(`📊 Found ${candidateTrials.length} candidate trials in database`);
            if (candidateTrials.length === 0) {
                return {
                    totalMatches: 0,
                    trials: [],
                    searchMetadata: {
                        searchTermsUsed: parsedCondition.searchTerms,
                        databaseQueriesRun: 1,
                        processingTime: Date.now() - startTime,
                        confidence: 0
                    }
                };
            }
            // Step 2: Score and rank trials
            const scoredTrials = await this.scoreTrials(candidateTrials, parsedCondition, extractedData);
            // Step 3: Filter and sort by score
            const matchedTrials = scoredTrials
                .filter(trial => trial.matchScore > 30) // Only include reasonable matches
                .sort((a, b) => b.matchScore - a.matchScore)
                .slice(0, maxResults);
            const processingTime = Date.now() - startTime;
            console.log(`✅ Found ${matchedTrials.length} matching trials in ${processingTime}ms`);
            return {
                totalMatches: matchedTrials.length,
                trials: matchedTrials,
                searchMetadata: {
                    searchTermsUsed: parsedCondition.searchTerms,
                    databaseQueriesRun: 1,
                    processingTime,
                    confidence: this.calculateSearchConfidence(matchedTrials, parsedCondition)
                }
            };
        }
        catch (error) {
            console.error('❌ Clinical trial matching failed:', error);
            return {
                totalMatches: 0,
                trials: [],
                searchMetadata: {
                    searchTermsUsed: parsedCondition.searchTerms,
                    databaseQueriesRun: 0,
                    processingTime: Date.now() - startTime,
                    confidence: 0
                }
            };
        }
    }
    /**
     * Search database for candidate trials
     */
    static async searchDatabase(parsedCondition) {
        console.log('🔎 Searching database with terms:', parsedCondition.searchTerms.slice(0, 5));
        try {
            // Build the search query
            let query = supabase
                .from('clinical_trials')
                .select('*')
                .eq('overall_status', 'RECRUITING')
                .limit(100);
            // Create search filters based on condition
            const searchFilters = [];
            // Primary condition-based search - use correct column names
            for (const term of parsedCondition.searchTerms.slice(0, 10)) { // Limit search terms
                searchFilters.push(`title.ilike.%${term}%`);
                searchFilters.push(`condition.ilike.%${term}%`);
                searchFilters.push(`intervention.ilike.%${term}%`);
                searchFilters.push(`keywords.ilike.%${term}%`);
                searchFilters.push(`summary.ilike.%${term}%`);
            }
            // Apply OR filter for any matching terms
            if (searchFilters.length > 0) {
                query = query.or(searchFilters.join(','));
            }
            const { data: trials, error } = await query;
            if (error) {
                console.error('Database search error:', error);
                return [];
            }
            console.log(`📋 Database returned ${trials?.length || 0} trials`);
            return trials || [];
        }
        catch (error) {
            console.error('Database search failed:', error);
            return [];
        }
    }
    /**
     * Score trials based on how well they match the patient
     */
    static async scoreTrials(candidateTrials, parsedCondition, extractedData) {
        console.log('🎯 Scoring trials for patient match...');
        const scoredTrials = [];
        for (const trial of candidateTrials) {
            try {
                const matchedTrial = await this.scoreSingleTrial(trial, parsedCondition, extractedData);
                scoredTrials.push(matchedTrial);
            }
            catch (error) {
                console.warn(`Failed to score trial ${trial.nct_id}:`, error.message);
            }
        }
        return scoredTrials;
    }
    /**
     * Score a single trial against patient data
     */
    static async scoreSingleTrial(trial, parsedCondition, extractedData) {
        let score = 0;
        const matchReasons = [];
        const keyRequirements = [];
        // Text fields to search in
        const trialText = [
            trial.brief_title || '',
            trial.condition || '',
            trial.intervention || '',
            trial.brief_summary || '',
            trial.detailed_description || '',
            trial.keywords || '',
            trial.eligibility || ''
        ].join(' ').toLowerCase();
        // Score based on condition match
        const conditionScore = this.scoreConditionMatch(trialText, parsedCondition);
        score += conditionScore.score;
        if (conditionScore.score > 0) {
            matchReasons.push(...conditionScore.reasons);
        }
        // Score based on biomarker match
        const biomarkerScore = this.scoreBiomarkerMatch(trialText, extractedData.biomarkers);
        score += biomarkerScore.score;
        const biomarkerMatch = biomarkerScore.score > 0;
        if (biomarkerScore.score > 0) {
            matchReasons.push(...biomarkerScore.reasons);
        }
        // Score based on stage match
        const stageScore = this.scoreStageMatch(trialText, parsedCondition);
        score += stageScore.score;
        const stageMatch = stageScore.score > 0;
        if (stageScore.score > 0) {
            matchReasons.push(...stageScore.reasons);
        }
        // Score based on age match
        const ageScore = this.scoreAgeMatch(trial.eligibility || '', extractedData.patientInfo.age);
        score += ageScore.score;
        const ageMatch = ageScore.score >= 0; // 0 or positive means eligible
        if (ageScore.reasons.length > 0) {
            matchReasons.push(...ageScore.reasons);
        }
        // Score based on performance status
        const performanceScore = this.scorePerformanceStatus(trial.eligibility || '', extractedData.performanceStatus);
        score += performanceScore.score;
        const performanceStatusMatch = performanceScore.score >= 0;
        if (performanceScore.reasons.length > 0) {
            matchReasons.push(...performanceScore.reasons);
        }
        // Determine eligibility status
        const eligibilityStatus = this.determineEligibilityStatus(score, {
            biomarkerMatch,
            stageMatch,
            ageMatch,
            performanceStatusMatch
        });
        // Extract key requirements
        keyRequirements.push(...this.extractKeyRequirements(trial, parsedCondition));
        return {
            nctId: trial.nct_id || trial.id || 'Unknown',
            title: trial.title || trial.brief_title || trial.official_title || 'Title not available',
            phase: trial.phase || 'Unknown',
            status: trial.status || trial.overall_status || 'Unknown',
            condition: trial.condition || 'Not specified',
            intervention: trial.intervention || 'Not specified',
            location: this.extractLocation(trial),
            sponsor: trial.sponsor || trial.lead_sponsor || 'Not specified',
            briefSummary: trial.summary || trial.brief_summary || '',
            detailedDescription: trial.description || trial.detailed_description || '',
            eligibilityCriteria: trial.eligibility || 'Not available',
            inclusionCriteria: this.extractInclusionCriteria(trial.eligibility || ''),
            exclusionCriteria: this.extractExclusionCriteria(trial.eligibility || ''),
            matchScore: Math.round(score),
            matchReasons,
            eligibilityStatus,
            keyRequirements,
            biomarkerMatch,
            stageMatch,
            ageMatch,
            performanceStatusMatch
        };
    }
    /**
     * Score condition match
     */
    static scoreConditionMatch(trialText, parsedCondition) {
        let score = 0;
        const reasons = [];
        // Check for cancer type match
        if (parsedCondition.cancerType && trialText.includes(parsedCondition.cancerType)) {
            score += 40;
            reasons.push(`Matches ${parsedCondition.cancerType} cancer`);
        }
        // Check for search terms
        for (const term of parsedCondition.searchTerms.slice(0, 5)) {
            if (trialText.includes(term.toLowerCase())) {
                score += 5;
                reasons.push(`Matches "${term}"`);
            }
        }
        // Check for histology match
        if (parsedCondition.histology && trialText.includes(parsedCondition.histology.toLowerCase())) {
            score += 15;
            reasons.push(`Matches histology: ${parsedCondition.histology}`);
        }
        return { score: Math.min(score, 60), reasons }; // Cap at 60 points
    }
    /**
     * Score biomarker match
     */
    static scoreBiomarkerMatch(trialText, biomarkers) {
        let score = 0;
        const reasons = [];
        for (const biomarker of biomarkers) {
            const biomarkerName = biomarker.name.toLowerCase();
            if (trialText.includes(biomarkerName)) {
                score += 20;
                reasons.push(`Requires ${biomarker.name} testing`);
                // Check for status-specific requirements
                if (biomarker.status === 'positive' && trialText.includes('positive')) {
                    score += 15;
                    reasons.push(`Matches ${biomarker.name} positive status`);
                }
                else if (biomarker.status === 'negative' && trialText.includes('negative')) {
                    score += 15;
                    reasons.push(`Matches ${biomarker.name} negative status`);
                }
            }
        }
        return { score: Math.min(score, 50), reasons }; // Cap at 50 points
    }
    /**
     * Score stage match
     */
    static scoreStageMatch(trialText, parsedCondition) {
        let score = 0;
        const reasons = [];
        if (!parsedCondition.stage) {
            return { score: 0, reasons: ['Stage not specified'] };
        }
        const stage = parsedCondition.stage.toLowerCase();
        // Check for metastatic/advanced disease
        if (stage.includes('iv') || stage.includes('metastatic')) {
            if (trialText.includes('metastatic') || trialText.includes('advanced') || trialText.includes('stage iv')) {
                score += 30;
                reasons.push('Matches metastatic/advanced disease');
            }
        }
        // Check for early stage
        if (stage.includes('i') && !stage.includes('ii') && !stage.includes('iii') && !stage.includes('iv')) {
            if (trialText.includes('early') || trialText.includes('stage i') || trialText.includes('adjuvant')) {
                score += 25;
                reasons.push('Matches early stage disease');
            }
        }
        // Check for locally advanced
        if (stage.includes('iii')) {
            if (trialText.includes('locally advanced') || trialText.includes('stage iii') || trialText.includes('neoadjuvant')) {
                score += 25;
                reasons.push('Matches locally advanced disease');
            }
        }
        return { score, reasons };
    }
    /**
     * Score age match
     */
    static scoreAgeMatch(eligibilityText, age) {
        const reasons = [];
        if (!age) {
            return { score: 0, reasons: ['Age not specified'] };
        }
        const lowerEligibility = eligibilityText.toLowerCase();
        // Check for age restrictions
        const agePatterns = [
            { pattern: /18\s*years?\s*and\s*older/i, min: 18, max: null },
            { pattern: /(\d+)\s*to\s*(\d+)\s*years?/i, min: null, max: null },
            { pattern: /minimum\s*age\s*(\d+)/i, min: null, max: null },
            { pattern: /maximum\s*age\s*(\d+)/i, min: null, max: null }
        ];
        for (const agePattern of agePatterns) {
            const match = lowerEligibility.match(agePattern.pattern);
            if (match) {
                if (agePattern.pattern.source.includes('18.*older') && age >= 18) {
                    reasons.push('Meets minimum age requirement (18+)');
                    return { score: 10, reasons };
                }
                if (agePattern.pattern.source.includes('to')) {
                    const minAge = parseInt(match[1]);
                    const maxAge = parseInt(match[2]);
                    if (age >= minAge && age <= maxAge) {
                        reasons.push(`Meets age range requirement (${minAge}-${maxAge})`);
                        return { score: 10, reasons };
                    }
                    else {
                        reasons.push(`Outside age range (${minAge}-${maxAge})`);
                        return { score: -20, reasons };
                    }
                }
            }
        }
        // Default: assume eligible if no specific restrictions found
        return { score: 0, reasons: ['No specific age restrictions identified'] };
    }
    /**
     * Score performance status match
     */
    static scorePerformanceStatus(eligibilityText, performanceStatus) {
        const reasons = [];
        const lowerEligibility = eligibilityText.toLowerCase();
        // Check for ECOG requirements
        if (lowerEligibility.includes('ecog')) {
            if (performanceStatus.ecog !== null) {
                const ecogMatch = lowerEligibility.match(/ecog.*?(\d+)/);
                if (ecogMatch) {
                    const requiredEcog = parseInt(ecogMatch[1]);
                    if (performanceStatus.ecog <= requiredEcog) {
                        reasons.push(`Meets ECOG requirement (≤${requiredEcog})`);
                        return { score: 15, reasons };
                    }
                    else {
                        reasons.push(`Does not meet ECOG requirement (${performanceStatus.ecog} > ${requiredEcog})`);
                        return { score: -15, reasons };
                    }
                }
            }
            else {
                reasons.push('ECOG status required but not documented');
                return { score: -5, reasons };
            }
        }
        // Check for Karnofsky requirements
        if (lowerEligibility.includes('karnofsky')) {
            if (performanceStatus.karnofsky !== null) {
                const karnofMatch = lowerEligibility.match(/karnofsky.*?(\d+)/);
                if (karnofMatch) {
                    const requiredKarnof = parseInt(karnofMatch[1]);
                    if (performanceStatus.karnofsky >= requiredKarnof) {
                        reasons.push(`Meets Karnofsky requirement (≥${requiredKarnof})`);
                        return { score: 15, reasons };
                    }
                    else {
                        reasons.push(`Does not meet Karnofsky requirement (${performanceStatus.karnofsky} < ${requiredKarnof})`);
                        return { score: -15, reasons };
                    }
                }
            }
            else {
                reasons.push('Karnofsky status required but not documented');
                return { score: -5, reasons };
            }
        }
        return { score: 0, reasons: ['No specific performance status requirements identified'] };
    }
    /**
     * Determine overall eligibility status
     */
    static determineEligibilityStatus(score, matches) {
        // Strong negative indicators
        if (!matches.ageMatch || !matches.performanceStatusMatch) {
            return 'not_eligible';
        }
        // High score with good matches
        if (score >= 80 && matches.biomarkerMatch && matches.stageMatch) {
            return 'eligible';
        }
        // Moderate score
        if (score >= 60) {
            return 'potentially_eligible';
        }
        // Low score
        if (score >= 40) {
            return 'needs_review';
        }
        return 'not_eligible';
    }
    /**
     * Extract key requirements from trial
     */
    static extractKeyRequirements(trial, parsedCondition) {
        const requirements = [];
        // Add basic requirements
        requirements.push('Histologically confirmed diagnosis');
        requirements.push('Adequate organ function');
        requirements.push('Signed informed consent');
        // Add condition-specific requirements
        if (parsedCondition.cancerType) {
            requirements.push(`Confirmed ${parsedCondition.cancerType} cancer`);
        }
        // Add biomarker requirements if mentioned in trial
        const trialText = (trial.eligibility || '').toLowerCase();
        const biomarkerTerms = ['her2', 'er', 'pr', 'ki-67', 'brca', 'pik3ca'];
        for (const term of biomarkerTerms) {
            if (trialText.includes(term)) {
                requirements.push(`${term.toUpperCase()} testing required`);
            }
        }
        return requirements.slice(0, 5); // Limit to 5 key requirements
    }
    /**
     * Extract inclusion criteria
     */
    static extractInclusionCriteria(eligibilityText) {
        const criteria = [];
        // Look for inclusion section
        const inclusionMatch = eligibilityText.match(/inclusion criteria?[:\s]*(.*?)(?=exclusion criteria?|$)/si);
        if (inclusionMatch) {
            const inclusionText = inclusionMatch[1];
            // Split by common delimiters
            const lines = inclusionText.split(/[\n\r•\-\d+\.\s]+/).filter(line => line.trim().length > 10);
            criteria.push(...lines.slice(0, 5)); // Limit to 5 criteria
        }
        return criteria;
    }
    /**
     * Extract exclusion criteria
     */
    static extractExclusionCriteria(eligibilityText) {
        const criteria = [];
        // Look for exclusion section
        const exclusionMatch = eligibilityText.match(/exclusion criteria?[:\s]*(.*?)$/si);
        if (exclusionMatch) {
            const exclusionText = exclusionMatch[1];
            // Split by common delimiters
            const lines = exclusionText.split(/[\n\r•\-\d+\.\s]+/).filter(line => line.trim().length > 10);
            criteria.push(...lines.slice(0, 5)); // Limit to 5 criteria
        }
        return criteria;
    }
    /**
     * Extract location from trial
     */
    static extractLocation(trial) {
        if (trial.location_countries) {
            return Array.isArray(trial.location_countries)
                ? trial.location_countries.join(', ')
                : trial.location_countries;
        }
        if (trial.location) {
            return trial.location;
        }
        return 'Location not specified';
    }
    /**
     * Calculate search confidence
     */
    static calculateSearchConfidence(trials, parsedCondition) {
        if (trials.length === 0)
            return 0;
        const avgScore = trials.reduce((sum, trial) => sum + trial.matchScore, 0) / trials.length;
        const eligibleCount = trials.filter(t => t.eligibilityStatus === 'eligible').length;
        const biomarkerMatches = trials.filter(t => t.biomarkerMatch).length;
        let confidence = Math.min(avgScore, 100);
        // Boost confidence if we have good eligible matches
        if (eligibleCount > 0)
            confidence += 10;
        if (biomarkerMatches > 0)
            confidence += 10;
        if (parsedCondition.cancerType)
            confidence += 5;
        return Math.min(Math.round(confidence), 100);
    }
}
export default ClinicalTrialMatcher;

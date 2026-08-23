import { DataTypes, Model } from 'sequelize';
export class MatchingResult extends Model {
    id;
    patient_id;
    trial_id;
    confidence_score;
    matching_criteria;
    excluded_criteria;
    ai_explanation;
    recommendation;
    temporal_factors;
    missing_data_analysis;
    risk_assessment;
    contact_information;
    created_at;
    updated_at;
}
export const initMatchingResultModel = (sequelize) => {
    MatchingResult.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        patient_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'patients',
                key: 'id',
            },
        },
        trial_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'clinical_trials',
                key: 'id',
            },
        },
        confidence_score: {
            type: DataTypes.FLOAT,
            allowNull: false,
            validate: {
                min: 0.0,
                max: 1.0,
            },
        },
        matching_criteria: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        excluded_criteria: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        ai_explanation: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        recommendation: {
            type: DataTypes.ENUM('highly_suitable', 'suitable', 'marginal', 'not_suitable'),
            allowNull: false,
        },
        temporal_factors: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                urgency_score: 0.5,
                timeline_compatibility: true,
            },
        },
        missing_data_analysis: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                critical_missing: [],
                recommended_tests: [],
                confidence_impact: 0,
            },
        },
        risk_assessment: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                eligibility_risk: 'medium',
                safety_considerations: [],
                contraindications: [],
            },
        },
        contact_information: {
            type: DataTypes.JSON,
            allowNull: true,
        },
    }, {
        sequelize,
        modelName: 'MatchingResult',
        tableName: 'matching_results',
        indexes: [
            {
                fields: ['patient_id'],
            },
            {
                fields: ['trial_id'],
            },
            {
                fields: ['confidence_score'],
            },
            {
                fields: ['recommendation'],
            },
        ],
    });
};

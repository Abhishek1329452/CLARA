import { DataTypes, Model } from 'sequelize';
export class ClinicalTrial extends Model {
    id;
    nct_id;
    title;
    brief_summary;
    detailed_description;
    status;
    phase;
    study_type;
    conditions;
    interventions;
    eligibility_criteria;
    structured_criteria;
    locations;
    sponsors;
    primary_outcomes;
    secondary_outcomes;
    enrollment;
    start_date;
    completion_date;
    last_update_date;
    url;
    source;
    keywords;
    cancer_specific;
    created_at;
    updated_at;
}
export const initClinicalTrialModel = (sequelize) => {
    ClinicalTrial.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        nct_id: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
        },
        title: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        brief_summary: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        detailed_description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        status: {
            type: DataTypes.ENUM('NOT_YET_RECRUITING', 'RECRUITING', 'ACTIVE_NOT_RECRUITING', 'COMPLETED', 'SUSPENDED', 'TERMINATED', 'WITHDRAWN'),
            allowNull: false,
        },
        phase: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        study_type: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        conditions: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        interventions: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        eligibility_criteria: {
            type: DataTypes.JSON,
            allowNull: false,
        },
        structured_criteria: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        locations: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        sponsors: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        primary_outcomes: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        secondary_outcomes: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        enrollment: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        start_date: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        completion_date: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        last_update_date: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        url: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        source: {
            type: DataTypes.ENUM('clinicaltrials.gov', 'manual', 'other'),
            allowNull: false,
            defaultValue: 'clinicaltrials.gov',
        },
        keywords: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        cancer_specific: {
            type: DataTypes.JSON,
            allowNull: true,
        },
    }, {
        sequelize,
        modelName: 'ClinicalTrial',
        tableName: 'clinical_trials',
    });
};

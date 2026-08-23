import { DataTypes, Model } from 'sequelize';
export class SyntheaPatient extends Model {
    id;
    fhir_id;
    source;
    demographics;
    conditions;
    observations;
    medications;
    procedures;
    encounters;
    synthetic_markers;
    import_metadata;
    created_at;
    updated_at;
}
export const initSyntheaPatientModel = (sequelize) => {
    SyntheaPatient.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        fhir_id: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
        },
        source: {
            type: DataTypes.ENUM('synthea_fhir', 'synthea_bulk'),
            allowNull: false,
        },
        demographics: {
            type: DataTypes.JSON,
            allowNull: false,
        },
        conditions: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        observations: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        medications: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        procedures: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        encounters: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        synthetic_markers: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                is_cancer_patient: false,
                realistic_score: 0,
                data_completeness_score: 0,
                clinical_relevance_score: 0,
            },
        },
        import_metadata: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                validation_status: 'pending',
            },
        },
    }, {
        sequelize,
        modelName: 'SyntheaPatient',
        tableName: 'synthea_patients',
        indexes: [
            {
                fields: ['fhir_id'],
            },
            {
                fields: ['source'],
            },
            {
                fields: ['synthetic_markers'],
                using: 'gin', // For JSON searches
            },
        ],
    });
};

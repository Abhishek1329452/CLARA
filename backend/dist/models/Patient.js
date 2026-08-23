import { DataTypes, Model } from 'sequelize';
export class Patient extends Model {
    id;
    user_id;
    patient_id;
    demographics;
    medical_history;
    lab_results;
    medications;
    imaging_data;
    genomic_data;
    consent_status;
    created_at;
    updated_at;
}
export const initPatientModel = (sequelize) => {
    Patient.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        user_id: {
            type: DataTypes.UUID,
            allowNull: false,
            references: {
                model: 'users',
                key: 'id',
            },
        },
        patient_id: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
        },
        demographics: {
            type: DataTypes.JSON,
            allowNull: false,
        },
        medical_history: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                conditions: [],
                surgeries: [],
                allergies: [],
                family_history: [],
            },
        },
        lab_results: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        medications: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        imaging_data: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        genomic_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        consent_status: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                research_participation: false,
                data_sharing: false,
                contact_permission: false,
                updated_at: new Date().toISOString(),
            },
        },
    }, {
        sequelize,
        modelName: 'Patient',
        tableName: 'patients',
    });
};

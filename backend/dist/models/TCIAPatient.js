import { DataTypes, Model } from 'sequelize';
export class TCIAPatient extends Model {
    id;
    tcia_patient_id;
    collection;
    patient_info;
    studies;
    series_data;
    clinical_data;
    cancer_type;
    imaging_summary;
    data_quality;
    training_value;
    import_metadata;
    created_at;
    updated_at;
}
export const initTCIAPatientModel = (sequelize) => {
    TCIAPatient.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        tcia_patient_id: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        collection: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        patient_info: {
            type: DataTypes.JSON,
            allowNull: false,
        },
        studies: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        series_data: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        clinical_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        cancer_type: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        imaging_summary: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                total_studies: 0,
                total_series: 0,
                total_images: 0,
                modalities: [],
                body_parts_examined: [],
            },
        },
        data_quality: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                completeness_score: 0,
                biomarker_availability: [],
                clinical_data_richness: 0,
                imaging_data_quality: 0,
            },
        },
        training_value: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {
                high_priority: false,
                biomarker_rich: false,
                complete_clinical_data: false,
                rare_cancer_type: false,
                unique_characteristics: [],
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
        modelName: 'TCIAPatient',
        tableName: 'tcia_patients',
        indexes: [
            {
                fields: ['tcia_patient_id', 'collection'],
                unique: true,
            },
            {
                fields: ['collection'],
            },
            {
                fields: ['cancer_type'],
            },
            {
                fields: ['training_value'],
                using: 'gin', // For JSON searches
            },
            {
                fields: ['clinical_data'],
                using: 'gin', // For biomarker searches
            },
        ],
    });
};

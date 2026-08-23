import { DataTypes, Model } from 'sequelize';
export class UploadedFile extends Model {
    id;
    patient_id;
    filename;
    original_name;
    file_type;
    file_size;
    mime_type;
    file_path;
    upload_date;
    processing_status;
    extracted_data;
    confidence_score;
    extraction_errors;
    processing_result;
    metadata;
    fhir_data;
    pathology_data;
    prescription_data;
    created_at;
    updated_at;
}
export const initUploadedFileModel = (sequelize) => {
    UploadedFile.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        patient_id: {
            type: DataTypes.UUID,
            allowNull: true,
            references: {
                model: 'patients',
                key: 'id',
            },
        },
        filename: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        original_name: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        file_type: {
            type: DataTypes.ENUM('fhir_json', 'fhir_xml', 'pdf_pathology_report', 'handwritten_prescription', 'pdf_medical_record', 'image_document', 'dicom', 'lab_report', 'genomic_data'),
            allowNull: true,
        },
        upload_date: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        extracted_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        confidence_score: {
            type: DataTypes.FLOAT,
            allowNull: true,
        },
        extraction_errors: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        file_size: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        mime_type: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        file_path: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        processing_status: {
            type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
            allowNull: false,
            defaultValue: 'pending',
        },
        processing_result: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        metadata: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: {
                upload_source: 'api_upload',
                user_annotations: [],
            },
        },
        fhir_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        pathology_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        prescription_data: {
            type: DataTypes.JSON,
            allowNull: true,
        },
    }, {
        sequelize,
        modelName: 'UploadedFile',
        tableName: 'uploaded_files',
        indexes: [
            {
                fields: ['patient_id'],
            },
            {
                fields: ['file_type'],
            },
            {
                fields: ['processing_status'],
            },
        ],
    });
};

import { DataTypes, Model } from 'sequelize';
export class DataSource extends Model {
    id;
    name;
    type;
    description;
    base_url;
    api_endpoint;
    authentication;
    rate_limit;
    data_format;
    fields_mapping;
    status;
    last_sync;
    next_sync;
    sync_frequency;
    total_records_imported;
    last_import_count;
    error_log;
    quality_metrics;
    configuration;
    created_at;
    updated_at;
}
export const initDataSourceModel = (sequelize) => {
    DataSource.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
        },
        type: {
            type: DataTypes.ENUM('api', 'web_scraping', 'manual', 'file_upload', 'synthetic'),
            allowNull: false,
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        base_url: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        api_endpoint: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        authentication: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        rate_limit: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        data_format: {
            type: DataTypes.ENUM('json', 'xml', 'html', 'csv', 'fhir', 'other'),
            allowNull: false,
        },
        fields_mapping: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        status: {
            type: DataTypes.ENUM('active', 'inactive', 'maintenance', 'error'),
            allowNull: false,
            defaultValue: 'active',
        },
        last_sync: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        next_sync: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        sync_frequency: {
            type: DataTypes.ENUM('hourly', 'daily', 'weekly', 'monthly', 'manual'),
            allowNull: true,
        },
        total_records_imported: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        last_import_count: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },
        error_log: {
            type: DataTypes.JSON,
            allowNull: true,
            defaultValue: [],
        },
        quality_metrics: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        configuration: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {},
        },
    }, {
        sequelize,
        modelName: 'DataSource',
        tableName: 'data_sources',
    });
};

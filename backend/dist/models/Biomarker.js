import { DataTypes, Model } from 'sequelize';
export class Biomarker extends Model {
    id;
    name;
    category;
    description;
    test_method;
    normal_range;
    clinical_significance;
    associated_conditions;
    therapeutic_targets;
    synonyms;
    external_ids;
    references;
    last_updated;
    created_at;
    updated_at;
}
export const initBiomarkerModel = (sequelize) => {
    Biomarker.init({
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
        category: {
            type: DataTypes.ENUM('protein', 'gene', 'mutation', 'expression', 'other'),
            allowNull: false,
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        test_method: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        normal_range: {
            type: DataTypes.JSON,
            allowNull: true,
        },
        clinical_significance: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        associated_conditions: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        therapeutic_targets: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        synonyms: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        external_ids: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {},
        },
        references: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: [],
        },
        last_updated: {
            type: DataTypes.STRING,
            allowNull: false,
        },
    }, {
        sequelize,
        modelName: 'Biomarker',
        tableName: 'biomarkers',
    });
};

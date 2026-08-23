import { DataTypes, Model } from 'sequelize';
export class User extends Model {
    id;
    clerk_id;
    email;
    first_name;
    last_name;
    role;
    profile_image_url;
    phone_number;
    organization;
    specialization;
    license_number;
    preferences;
    language;
    timezone;
    last_active;
    is_active;
    created_at;
    updated_at;
}
export const initUserModel = (sequelize) => {
    User.init({
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        clerk_id: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
            validate: {
                isEmail: true,
            },
        },
        first_name: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        last_name: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        role: {
            type: DataTypes.ENUM('patient', 'doctor', 'admin', 'researcher'),
            allowNull: false,
            defaultValue: 'patient',
        },
        profile_image_url: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
        phone_number: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        organization: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        specialization: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        license_number: {
            type: DataTypes.STRING,
            allowNull: true,
        },
        preferences: {
            type: DataTypes.JSON,
            allowNull: false,
            defaultValue: {},
        },
        language: {
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue: 'en',
        },
        timezone: {
            type: DataTypes.STRING,
            allowNull: false,
            defaultValue: 'UTC',
        },
        last_active: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
        is_active: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
        },
    }, {
        sequelize,
        modelName: 'User',
        tableName: 'users',
    });
};

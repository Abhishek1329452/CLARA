import sequelize from '../config/database.js';
import { User, initUserModel } from './User.js';
import { Patient, initPatientModel } from './Patient.js';
import { ClinicalTrial, initClinicalTrialModel } from './ClinicalTrial.js';
import { MatchingResult, initMatchingResultModel } from './MatchingResult.js';
import { UploadedFile, initUploadedFileModel } from './UploadedFile.js';
import { Biomarker, initBiomarkerModel } from './Biomarker.js';
import { DataSource, initDataSourceModel } from './DataSource.js';
import { SyntheaPatient, initSyntheaPatientModel } from './SyntheaPatient.js';
import { TCIAPatient, initTCIAPatientModel } from './TCIAPatient.js';
// Initialize all models
initUserModel(sequelize);
initPatientModel(sequelize);
initClinicalTrialModel(sequelize);
initMatchingResultModel(sequelize);
initUploadedFileModel(sequelize);
initBiomarkerModel(sequelize);
initDataSourceModel(sequelize);
initSyntheaPatientModel(sequelize);
initTCIAPatientModel(sequelize);
// Define associations
User.hasMany(Patient, { foreignKey: 'user_id', as: 'patients' });
Patient.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Patient.hasMany(MatchingResult, { foreignKey: 'patient_id', as: 'matchingResults' });
MatchingResult.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });
ClinicalTrial.hasMany(MatchingResult, { foreignKey: 'trial_id', as: 'matchingResults' });
MatchingResult.belongsTo(ClinicalTrial, { foreignKey: 'trial_id', as: 'trial' });
Patient.hasMany(UploadedFile, { foreignKey: 'patient_id', as: 'files' });
UploadedFile.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });
export { sequelize, User, Patient, ClinicalTrial, MatchingResult, UploadedFile, Biomarker, DataSource, SyntheaPatient, TCIAPatient, };
export const initializeDatabase = async () => {
    try {
        await sequelize.authenticate();
        console.log('✅ Database connection established successfully');
        await sequelize.sync({ alter: true });
        console.log('✅ Database models synchronized');
        return true;
    }
    catch (error) {
        console.error('❌ Database initialization failed:', error);
        return false;
    }
};

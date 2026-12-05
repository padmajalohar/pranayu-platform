import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { DEFAULT_THRESHOLDS } from '../src/services/aiAnalytics';
import { generateEcgWaveform } from '../src/services/iotSimulator';

const prisma = new PrismaClient();

interface SeedPatientDef {
  code: string;
  fullName: string;
  age: number;
  gender: 'Male' | 'Female';
  dob: string;
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  ecName: string;
  ecRelation: string;
  ecPhone: string;
  department: string;
  wardBed: string;
  doctorIdx: number;
  status: 'NORMAL' | 'MONITORING' | 'WARNING' | 'CRITICAL' | 'DISCHARGED';
  riskCategory: 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';
  riskScore: number;
  healthScore: number;
  healthTrend: 'IMPROVING' | 'STABLE' | 'DECLINING' | 'CRITICAL';
  simProfile: string;
  conditions: string[];
  allergies: string[];
  meds: string[];
  surgeries: string[];
  familyHistory: string;
  riskFactors: string[];
  medHistory: string;
  baseHr: number;
  baseSpo2: number;
  baseTemp: number;
  baseSys: number;
  baseDia: number;
  baseResp: number;
  curHr: number;
  curSpo2: number;
  curTemp: number;
  curSys: number;
  curDia: number;
  curResp: number;
  ecgStatus: string;
  movement: string;
  fallDetected?: boolean;
  offlineDevice?: boolean;
  daysAdmitted: number;
}

const DEPARTMENTS = [
  { name: 'Cardiology', code: 'CARD', floor: 'Floor 3 - East Wing', headDoctor: 'Dr. Ananya Deshmukh', bedCapacity: 24, description: 'Cardiac telemetry, post-angioplasty recovery, and arrhythmia monitoring.' },
  { name: 'Critical Care / ICU', code: 'ICU', floor: 'Floor 2 - Central', headDoctor: 'Dr. Vikram Menon', bedCapacity: 16, description: 'High-acuity continuous multi-parameter ICU monitoring.' },
  { name: 'Pulmonology', code: 'PULM', floor: 'Floor 4 - North Wing', headDoctor: 'Dr. Priya Nair', bedCapacity: 20, description: 'Respiratory care, COPD, asthma, and SpO2 telemetry.' },
  { name: 'Neurology', code: 'NEUR', floor: 'Floor 4 - South Wing', headDoctor: 'Dr. Siddharth Rao', bedCapacity: 18, description: 'Stroke recovery, neuro-telemetry, and seizure observation.' },
  { name: 'Internal Medicine', code: 'MED', floor: 'Floor 1 - West Wing', headDoctor: 'Dr. Meera Iyer', bedCapacity: 32, description: 'General adult inpatient care, infectious fever management, and observation.' },
  { name: 'Endocrinology', code: 'ENDO', floor: 'Floor 3 - West Wing', headDoctor: 'Dr. Arjun Kapoor', bedCapacity: 14, description: 'Diabetic ketoacidosis stabilization and metabolic monitoring.' },
  { name: 'Geriatrics', code: 'GERI', floor: 'Floor 1 - East Wing', headDoctor: 'Dr. Kavita Joshi', bedCapacity: 18, description: 'Elderly mobility telemetry, fall detection, and chronic care.' },
];

const PATIENTS: SeedPatientDef[] = [
  {
    code: 'PRN-2026-0001', fullName: 'Aarav Sharma', age: 42, gender: 'Male', dob: '1984-05-14', bloodGroup: 'B+',
    phone: '+91-98201-44101', email: 'aarav.sharma@synthetic.pranayu.demo', address: '14B Koregaon Park, Pune, Maharashtra',
    ecName: 'Neha Sharma', ecRelation: 'Spouse', ecPhone: '+91-98201-44102',
    department: 'Cardiology', wardBed: 'Cardio-Telemetry Bed 04', doctorIdx: 0,
    status: 'MONITORING', riskCategory: 'YELLOW', riskScore: 28, healthScore: 76, healthTrend: 'STABLE', simProfile: 'MILD_ABNORMAL',
    conditions: ['Stage 1 Hypertension', 'Mild Dyslipidemia'], allergies: ['Sulfa Drugs'], meds: ['Telmisartan 40mg OD', 'Atorvastatin 20mg HS'],
    surgeries: ['Appendectomy (2012)'], familyHistory: 'Father had coronary artery disease at age 62', riskFactors: ['Sedentary lifestyle', 'Family history of CVD'],
    medHistory: 'Admitted for 48-hour Holter and remote telemetry observation after mild exertional palpitations.',
    baseHr: 74, baseSpo2: 98, baseTemp: 36.8, baseSys: 126, baseDia: 82, baseResp: 16,
    curHr: 88, curSpo2: 97.2, curTemp: 36.9, curSys: 138, curDia: 88, curResp: 17, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 4,
  },
  {
    code: 'PRN-2026-0002', fullName: 'Rameshwar Deshpande', age: 68, gender: 'Male', dob: '1958-09-22', bloodGroup: 'O+',
    phone: '+91-98220-11203', email: 'rameshwar.d@synthetic.pranayu.demo', address: '42 Shivaji Nagar, Nagpur, Maharashtra',
    ecName: 'Sunita Deshpande', ecRelation: 'Wife', ecPhone: '+91-98220-11204',
    department: 'Critical Care / ICU', wardBed: 'ICU Bay 02', doctorIdx: 1,
    status: 'CRITICAL', riskCategory: 'RED', riskScore: 86, healthScore: 24, healthTrend: 'CRITICAL', simProfile: 'CRITICAL',
    conditions: ['Congestive Heart Failure', 'COPD', 'Type 2 Diabetes'], allergies: ['Penicillin'], meds: ['Furosemide 40mg IV', 'Metoprolol 25mg BD', 'Insulin Glargine'],
    surgeries: ['CABG Triple Bypass (2019)'], familyHistory: 'Hypertension in both parents', riskFactors: ['Former smoker', 'Reduced ejection fraction', 'Advanced age'],
    medHistory: 'Transferred to ICU telemetry due to acute dyspnea, desaturation episodes, and elevated heart rate.',
    baseHr: 82, baseSpo2: 94, baseTemp: 36.9, baseSys: 132, baseDia: 84, baseResp: 19,
    curHr: 134, curSpo2: 88.2, curTemp: 38.9, curSys: 168, curDia: 102, curResp: 27, ecgStatus: 'Sinus Tachycardia (Simulated)', movement: 'AGITATED', daysAdmitted: 6,
  },
  {
    code: 'PRN-2026-0003', fullName: 'Lakshmi Subramanian', age: 74, gender: 'Female', dob: '1952-02-11', bloodGroup: 'A+',
    phone: '+91-94440-77811', email: 'lakshmi.sub@synthetic.pranayu.demo', address: '8 Mylapore Tank Rd, Chennai, Tamil Nadu',
    ecName: 'Karthik Subramanian', ecRelation: 'Son', ecPhone: '+91-94440-77812',
    department: 'Geriatrics', wardBed: 'Geriatric Ward Bed 09', doctorIdx: 6,
    status: 'CRITICAL', riskCategory: 'RED', riskScore: 79, healthScore: 31, healthTrend: 'DECLINING', simProfile: 'FALL_PRONE',
    conditions: ['Osteoporosis', 'Orthostatic Hypotension', 'Mild Atrial Fibrillation'], allergies: ['None Known'], meds: ['Apixaban 2.5mg BD', 'Calcium + Vit D3', 'Midodrine 2.5mg'],
    surgeries: ['Right Hip Replacement (2021)'], familyHistory: 'No significant hereditary conditions', riskFactors: ['Fall risk', 'Postural dizziness'],
    medHistory: 'Monitored with MPU6050 fall detection wearable after recurrent postural lightheadedness.',
    baseHr: 76, baseSpo2: 96, baseTemp: 36.7, baseSys: 112, baseDia: 72, baseResp: 16,
    curHr: 118, curSpo2: 93.4, curTemp: 37.1, curSys: 92, curDia: 60, curResp: 22, ecgStatus: 'Irregular Rhythm (Simulated)', movement: 'FALL_DETECTED', fallDetected: true, daysAdmitted: 5,
  },
  {
    code: 'PRN-2026-0004', fullName: 'Mohammed Irfan Siddiqui', age: 57, gender: 'Male', dob: '1969-11-03', bloodGroup: 'AB+',
    phone: '+91-98490-33219', email: 'irfan.siddiqui@synthetic.pranayu.demo', address: '22 Banjara Hills Road 10, Hyderabad, Telangana',
    ecName: 'Zoya Siddiqui', ecRelation: 'Daughter', ecPhone: '+91-98490-33220',
    department: 'Pulmonology', wardBed: 'Pulm Ward Bed 06', doctorIdx: 2,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 58, healthScore: 49, healthTrend: 'DECLINING', simProfile: 'HIGH_RISK',
    conditions: ['Moderate Persistent Asthma', 'Community-Acquired Pneumonia'], allergies: ['Aspirin', 'Dust Mites'], meds: ['Budesonide Nebulization', 'Azithromycin 500mg OD', 'Salbutamol PRN'],
    surgeries: ['None'], familyHistory: 'Mother has chronic bronchial asthma', riskFactors: ['Urban air pollution exposure', 'Allergic rhinitis'],
    medHistory: 'Admitted with productive cough, intermittent hypoxia during sleep, and low-grade fever.',
    baseHr: 78, baseSpo2: 96, baseTemp: 36.8, baseSys: 124, baseDia: 80, baseResp: 17,
    curHr: 108, curSpo2: 91.2, curTemp: 38.4, curSys: 138, curDia: 86, curResp: 23, ecgStatus: 'Mild Sinus Tachycardia', movement: 'RESTING', daysAdmitted: 3,
  },
  {
    code: 'PRN-2026-0005', fullName: 'Priyanka Banerjee', age: 31, gender: 'Female', dob: '1995-07-19', bloodGroup: 'O-',
    phone: '+91-98300-65421', email: 'priyanka.b@synthetic.pranayu.demo', address: '19 Salt Lake Sector III, Kolkata, West Bengal',
    ecName: 'Subhajit Banerjee', ecRelation: 'Husband', ecPhone: '+91-98300-65422',
    department: 'Internal Medicine', wardBed: 'Ward A - Bed 11', doctorIdx: 4,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 11, healthScore: 91, healthTrend: 'IMPROVING', simProfile: 'RECOVERING',
    conditions: ['Viral Pyrexia (Recovering)', 'Mild Iron Deficiency Anemia'], allergies: ['None Known'], meds: ['Paracetamol 500mg SOS', 'Ferrous Ascorbate OD'],
    surgeries: ['None'], familyHistory: 'Non-contributory', riskFactors: ['Low baseline hemoglobin'],
    medHistory: 'Afebrile for 36 hours following supportive hydration; scheduled for step-down review.',
    baseHr: 72, baseSpo2: 99, baseTemp: 36.7, baseSys: 114, baseDia: 74, baseResp: 15,
    curHr: 74, curSpo2: 98.8, curTemp: 36.8, curSys: 116, curDia: 75, curResp: 15, ecgStatus: 'Normal Sinus Rhythm', movement: 'WALKING', daysAdmitted: 4,
  },
  {
    code: 'PRN-2026-0006', fullName: 'Harpreet Singh Gill', age: 63, gender: 'Male', dob: '1963-01-28', bloodGroup: 'B+',
    phone: '+91-98140-88901', email: 'harpreet.gill@synthetic.pranayu.demo', address: '104 Sector 17, Chandigarh',
    ecName: 'Gurpreet Kaur Gill', ecRelation: 'Spouse', ecPhone: '+91-98140-88902',
    department: 'Cardiology', wardBed: 'Cardio-Telemetry Bed 01', doctorIdx: 0,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 54, healthScore: 53, healthTrend: 'STABLE', simProfile: 'HIGH_RISK',
    conditions: ['Post-PTCA Stent Placement', 'Uncontrolled Hypertension'], allergies: ['Contrast Dye (Mild)'], meds: ['Clopidogrel 75mg OD', 'Ecosprin 75mg', 'Amlodipine 10mg'],
    surgeries: ['Coronary Angioplasty (2026)'], familyHistory: 'Brother had myocardial infarction at 58', riskFactors: ['Hypertension', 'Elevated LDL'],
    medHistory: 'Post-stenting telemetry monitoring with episodic systolic blood pressure spikes.',
    baseHr: 70, baseSpo2: 97, baseTemp: 36.7, baseSys: 134, baseDia: 86, baseResp: 16,
    curHr: 96, curSpo2: 95.8, curTemp: 37.0, curSys: 162, curDia: 98, curResp: 19, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 5,
  },
  {
    code: 'PRN-2026-0007', fullName: 'Meenakshi Krishnan', age: 49, gender: 'Female', dob: '1977-08-09', bloodGroup: 'A-',
    phone: '+91-98450-12094', email: 'meenakshi.k@synthetic.pranayu.demo', address: '77 Indiranagar 100ft Rd, Bengaluru, Karnataka',
    ecName: 'Arvind Krishnan', ecRelation: 'Spouse', ecPhone: '+91-98450-12095',
    department: 'Endocrinology', wardBed: 'Endo Care Bed 03', doctorIdx: 5,
    status: 'MONITORING', riskCategory: 'YELLOW', riskScore: 31, healthScore: 73, healthTrend: 'IMPROVING', simProfile: 'MILD_ABNORMAL',
    conditions: ['Type 2 Diabetes Mellitus', 'Hypothyroidism'], allergies: ['None Known'], meds: ['Metformin 500mg BD', 'Levothyroxine 75mcg OD', 'Empagliflozin 10mg'],
    surgeries: ['Cholecystectomy (2018)'], familyHistory: 'Mother has Type 2 Diabetes', riskFactors: ['Glycemic variability', 'BMI 29.4'],
    medHistory: 'Admitted for glycemic optimization and continuous autonomic vital monitoring.',
    baseHr: 76, baseSpo2: 98, baseTemp: 36.8, baseSys: 124, baseDia: 80, baseResp: 16,
    curHr: 89, curSpo2: 96.4, curTemp: 37.6, curSys: 136, curDia: 86, curResp: 18, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 3,
  },
  {
    code: 'PRN-2026-0008', fullName: 'Devendra Pratap Verma', age: 71, gender: 'Male', dob: '1955-03-17', bloodGroup: 'O+',
    phone: '+91-94150-55612', email: 'devendra.verma@synthetic.pranayu.demo', address: '18 Gomti Nagar, Lucknow, Uttar Pradesh',
    ecName: 'Alok Verma', ecRelation: 'Son', ecPhone: '+91-94150-55613',
    department: 'Neurology', wardBed: 'Neuro-Telemetry Bed 05', doctorIdx: 3,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 61, healthScore: 46, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Ischemic Stroke Recovery', 'Hypertension'], allergies: ['Ibuprofen'], meds: ['Atorvastatin 40mg', 'Aspirin 150mg', 'Losartan 50mg'],
    surgeries: ['Cataract Surgery (2022)'], familyHistory: 'Father had stroke at 74', riskFactors: ['Hypertension', 'Age > 70'],
    medHistory: 'Undergoing post-TIA neurological observation. Sensor currently disconnected for simulated fault test.',
    baseHr: 72, baseSpo2: 96, baseTemp: 36.8, baseSys: 136, baseDia: 84, baseResp: 16,
    curHr: 84, curSpo2: 95.1, curTemp: 37.1, curSys: 148, curDia: 90, curResp: 17, ecgStatus: 'Normal Sinus Rhythm', movement: 'IMMOBILE', offlineDevice: true, daysAdmitted: 7,
  },
  {
    code: 'PRN-2026-0009', fullName: 'Anjali Kulkarni', age: 27, gender: 'Female', dob: '1999-12-02', bloodGroup: 'B-',
    phone: '+91-97654-32109', email: 'anjali.k@synthetic.pranayu.demo', address: '9 Aundh DP Road, Pune, Maharashtra',
    ecName: 'Prakash Kulkarni', ecRelation: 'Father', ecPhone: '+91-97654-32110',
    department: 'Internal Medicine', wardBed: 'Ward B - Bed 02', doctorIdx: 4,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 8, healthScore: 94, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Mild Dehydration (Resolved)'], allergies: ['None Known'], meds: ['ORS Hydration', 'Multivitamin OD'],
    surgeries: ['None'], familyHistory: 'Healthy', riskFactors: ['None'],
    medHistory: 'Short-stay telemetry monitoring after acute gastroenteritis; vitals completely normal.',
    baseHr: 68, baseSpo2: 99, baseTemp: 36.6, baseSys: 112, baseDia: 72, baseResp: 14,
    curHr: 70, curSpo2: 99.1, curTemp: 36.7, curSys: 114, curDia: 74, curResp: 14, ecgStatus: 'Normal Sinus Rhythm', movement: 'WALKING', daysAdmitted: 2,
  },
  {
    code: 'PRN-2026-0010', fullName: 'Suresh Chandra Patel', age: 54, gender: 'Male', dob: '1972-06-30', bloodGroup: 'A+',
    phone: '+91-98250-90871', email: 'suresh.patel@synthetic.pranayu.demo', address: '31 Satellite Road, Ahmedabad, Gujarat',
    ecName: 'Bhavna Patel', ecRelation: 'Spouse', ecPhone: '+91-98250-90872',
    department: 'Critical Care / ICU', wardBed: 'ICU Bay 05', doctorIdx: 1,
    status: 'CRITICAL', riskCategory: 'RED', riskScore: 81, healthScore: 28, healthTrend: 'CRITICAL', simProfile: 'CRITICAL',
    conditions: ['Severe Sepsis (Simulated)', 'Acute Kidney Injury Stage 1'], allergies: ['Cephalosporins'], meds: ['Meropenem 1g IV', 'Noradrenaline Infusion', 'IV Fluids'],
    surgeries: ['Renal Stone Lithotripsy (2020)'], familyHistory: 'Diabetes in mother', riskFactors: ['Recurrent UTI', 'Immunosuppression'],
    medHistory: 'High-grade pyrexia with tachycardia and borderline oxygenation under intensive continuous telemetry.',
    baseHr: 80, baseSpo2: 97, baseTemp: 36.8, baseSys: 122, baseDia: 78, baseResp: 17,
    curHr: 129, curSpo2: 89.4, curTemp: 39.4, curSys: 152, curDia: 94, curResp: 26, ecgStatus: 'Sinus Tachycardia (Simulated)', movement: 'RESTING', daysAdmitted: 4,
  },
  {
    code: 'PRN-2026-0011', fullName: 'Kavitha Reddy', age: 38, gender: 'Female', dob: '1988-04-21', bloodGroup: 'O+',
    phone: '+91-99890-44511', email: 'kavitha.reddy@synthetic.pranayu.demo', address: '55 Jubilee Hills, Hyderabad, Telangana',
    ecName: 'Srinivas Reddy', ecRelation: 'Spouse', ecPhone: '+91-99890-44512',
    department: 'Pulmonology', wardBed: 'Pulm Ward Bed 02', doctorIdx: 2,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 13, healthScore: 89, healthTrend: 'IMPROVING', simProfile: 'RECOVERING',
    conditions: ['Acute Bronchitis (Improving)'], allergies: ['Pollen'], meds: ['Montelukast 10mg HS', 'Doxycycline 100mg BD'],
    surgeries: ['C-Section (2016)'], familyHistory: 'None', riskFactors: ['Seasonal allergies'],
    medHistory: 'SpO2 stabilized above 97% on room air; ready for telehealth transition.',
    baseHr: 74, baseSpo2: 98, baseTemp: 36.8, baseSys: 118, baseDia: 76, baseResp: 15,
    curHr: 76, curSpo2: 97.9, curTemp: 36.9, curSys: 120, curDia: 76, curResp: 16, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 5,
  },
  {
    code: 'PRN-2026-0012', fullName: 'Brijesh Kumar Tiwari', age: 61, gender: 'Male', dob: '1965-10-12', bloodGroup: 'B+',
    phone: '+91-98111-76543', email: 'brijesh.tiwari@synthetic.pranayu.demo', address: '82 Vasant Kunj, New Delhi',
    ecName: 'Rekha Tiwari', ecRelation: 'Spouse', ecPhone: '+91-98111-76544',
    department: 'Cardiology', wardBed: 'Cardio-Telemetry Bed 08', doctorIdx: 0,
    status: 'MONITORING', riskCategory: 'YELLOW', riskScore: 26, healthScore: 78, healthTrend: 'STABLE', simProfile: 'MILD_ABNORMAL',
    conditions: ['Paroxysmal Atrial Fibrillation', 'Hyperlipidemia'], allergies: ['None Known'], meds: ['Diltiazem 90mg OD', 'Rivaroxaban 20mg', 'Rosuvastatin 10mg'],
    surgeries: ['None'], familyHistory: 'Father had hypertension', riskFactors: ['Age > 60', 'Sleep apnea'],
    medHistory: 'Rhythm telemetry monitoring to evaluate rate-control medication efficacy.',
    baseHr: 76, baseSpo2: 97, baseTemp: 36.7, baseSys: 128, baseDia: 82, baseResp: 16,
    curHr: 92, curSpo2: 96.2, curTemp: 36.9, curSys: 136, curDia: 86, curResp: 17, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 6,
  },
  {
    code: 'PRN-2026-0013', fullName: 'Fatima Begum', age: 79, gender: 'Female', dob: '1947-01-05', bloodGroup: 'AB-',
    phone: '+91-98331-20911', email: 'fatima.begum@synthetic.pranayu.demo', address: '12 Bandra West, Mumbai, Maharashtra',
    ecName: 'Imran Khan', ecRelation: 'Grandson', ecPhone: '+91-98331-20912',
    department: 'Geriatrics', wardBed: 'Geriatric Ward Bed 02', doctorIdx: 6,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 52, healthScore: 54, healthTrend: 'STABLE', simProfile: 'HIGH_RISK',
    conditions: ['Chronic Kidney Disease Stage 3', 'Hypertension', 'Osteoarthritis'], allergies: ['NSAIDs'], meds: ['Amlodipine 5mg', 'Sodium Bicarbonate', 'Erythropoietin'],
    surgeries: ['Knee Arthroscopy (2015)'], familyHistory: 'Hypertension', riskFactors: ['Advanced age', 'Polypharmacy'],
    medHistory: 'Remote vital tracking for blood pressure fluctuations and night-time mobility safety.',
    baseHr: 72, baseSpo2: 95, baseTemp: 36.6, baseSys: 138, baseDia: 84, baseResp: 17,
    curHr: 86, curSpo2: 92.8, curTemp: 37.3, curSys: 158, curDia: 94, curResp: 20, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 8,
  },
  {
    code: 'PRN-2026-0014', fullName: 'Nikhil Malhotra', age: 29, gender: 'Male', dob: '1997-09-08', bloodGroup: 'O+',
    phone: '+91-98102-34890', email: 'nikhil.m@synthetic.pranayu.demo', address: '210 DLF Phase IV, Gurugram, Haryana',
    ecName: 'Simran Malhotra', ecRelation: 'Sister', ecPhone: '+91-98102-34891',
    department: 'Internal Medicine', wardBed: 'Ward A - Bed 05', doctorIdx: 7,
    status: 'DISCHARGED', riskCategory: 'GREEN', riskScore: 9, healthScore: 95, healthTrend: 'IMPROVING', simProfile: 'NORMAL',
    conditions: ['Dengue Fever (Recovered)'], allergies: ['None Known'], meds: ['Completed supportive therapy'],
    surgeries: ['None'], familyHistory: 'No chronic illnesses', riskFactors: ['None'],
    medHistory: 'Platelet count normalized and vitals stable for 72h; discharged to home follow-up.',
    baseHr: 66, baseSpo2: 99, baseTemp: 36.6, baseSys: 116, baseDia: 74, baseResp: 14,
    curHr: 68, curSpo2: 99.0, curTemp: 36.7, curSys: 118, curDia: 74, curResp: 14, ecgStatus: 'Normal Sinus Rhythm', movement: 'WALKING', daysAdmitted: 7,
  },
  {
    code: 'PRN-2026-0015', fullName: 'Shanta Devi Agrawal', age: 66, gender: 'Female', dob: '1960-07-25', bloodGroup: 'A+',
    phone: '+91-98290-61234', email: 'shanta.agrawal@synthetic.pranayu.demo', address: '64 Malviya Nagar, Jaipur, Rajasthan',
    ecName: 'Manish Agrawal', ecRelation: 'Son', ecPhone: '+91-98290-61235',
    department: 'Endocrinology', wardBed: 'Endo Care Bed 07', doctorIdx: 5,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 15, healthScore: 86, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Type 2 Diabetes', 'Diabetic Neuropathy'], allergies: ['None Known'], meds: ['Glimepiride 2mg', 'Pregabalin 75mg HS', 'Metformin 1000mg'],
    surgeries: ['Hysterectomy (2008)'], familyHistory: 'Diabetes in siblings', riskFactors: ['Long-standing diabetes'],
    medHistory: 'Routine inpatient insulin titration and remote sensor observation.',
    baseHr: 75, baseSpo2: 97, baseTemp: 36.8, baseSys: 126, baseDia: 78, baseResp: 16,
    curHr: 77, curSpo2: 97.4, curTemp: 36.9, curSys: 128, curDia: 80, curResp: 16, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 3,
  },
  {
    code: 'PRN-2026-0016', fullName: 'Raghavendra Joshi', age: 45, gender: 'Male', dob: '1981-11-18', bloodGroup: 'B+',
    phone: '+91-98860-23415', email: 'raghavendra.j@synthetic.pranayu.demo', address: '15 Jayanagar 4th Block, Bengaluru, Karnataka',
    ecName: 'Deepa Joshi', ecRelation: 'Spouse', ecPhone: '+91-98860-23416',
    department: 'Neurology', wardBed: 'Neuro-Telemetry Bed 02', doctorIdx: 3,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 14, healthScore: 88, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Migraine with Aura', 'Cervical Spondylosis'], allergies: ['Codeine'], meds: ['Propranolol 40mg OD', 'Sumatriptan PRN'],
    surgeries: ['None'], familyHistory: 'Mother has migraine', riskFactors: ['High occupational stress'],
    medHistory: 'Admitted for intractable migraine workup; MRI clear and vitals stable.',
    baseHr: 68, baseSpo2: 98, baseTemp: 36.7, baseSys: 118, baseDia: 76, baseResp: 15,
    curHr: 71, curSpo2: 98.3, curTemp: 36.8, curSys: 120, curDia: 78, curResp: 15, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 2,
  },
  {
    code: 'PRN-2026-0017', fullName: 'Padmavathi Amma', age: 81, gender: 'Female', dob: '1945-04-03', bloodGroup: 'O+',
    phone: '+91-98470-99104', email: 'padmavathi.a@synthetic.pranayu.demo', address: '28 Panampilly Nagar, Kochi, Kerala',
    ecName: 'Ramesh Nair', ecRelation: 'Son', ecPhone: '+91-98470-99105',
    department: 'Pulmonology', wardBed: 'Pulm Ward Bed 10', doctorIdx: 2,
    status: 'CRITICAL', riskCategory: 'RED', riskScore: 76, healthScore: 32, healthTrend: 'DECLINING', simProfile: 'HIGH_RISK',
    conditions: ['Interstitial Lung Disease', 'Pulmonary Hypertension'], allergies: ['None Known'], meds: ['Pirfenidone 200mg TID', 'Low-flow O2 2L/min', 'Prednisolone 10mg'],
    surgeries: ['None'], familyHistory: 'Unknown', riskFactors: ['Chronic hypoxemia', 'Advanced age'],
    medHistory: 'Requires continuous MAX30102 SpO2 surveillance for exertional desaturation.',
    baseHr: 84, baseSpo2: 92, baseTemp: 36.7, baseSys: 130, baseDia: 80, baseResp: 20,
    curHr: 116, curSpo2: 88.6, curTemp: 37.9, curSys: 146, curDia: 88, curResp: 26, ecgStatus: 'Mild Sinus Tachycardia', movement: 'RESTING', daysAdmitted: 9,
  },
  {
    code: 'PRN-2026-0018', fullName: 'Siddharth Malhotra-Chauhan', age: 34, gender: 'Male', dob: '1992-08-15', bloodGroup: 'A+',
    phone: '+91-98712-45601', email: 'siddharth.c@synthetic.pranayu.demo', address: '73 Civil Lines, Dehradun, Uttarakhand',
    ecName: 'Ritika Chauhan', ecRelation: 'Spouse', ecPhone: '+91-98712-45602',
    department: 'Internal Medicine', wardBed: 'Ward B - Bed 07', doctorIdx: 7,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 10, healthScore: 92, healthTrend: 'IMPROVING', simProfile: 'NORMAL',
    conditions: ['Post-Viral Fatigue'], allergies: ['Peanuts'], meds: ['Vitamin B-Complex', 'Electrolyte Support'],
    surgeries: ['ACL Reconstruction (2020)'], familyHistory: 'Healthy', riskFactors: ['None'],
    medHistory: '24-hour observation for mild orthostatic tachycardia; fully stabilized.',
    baseHr: 69, baseSpo2: 99, baseTemp: 36.7, baseSys: 118, baseDia: 75, baseResp: 14,
    curHr: 72, curSpo2: 98.9, curTemp: 36.7, curSys: 118, curDia: 76, curResp: 15, ecgStatus: 'Normal Sinus Rhythm', movement: 'WALKING', daysAdmitted: 2,
  },
  {
    code: 'PRN-2026-0019', fullName: 'Gaurav Chatterjee', age: 52, gender: 'Male', dob: '1974-02-27', bloodGroup: 'AB+',
    phone: '+91-98311-56789', email: 'gaurav.c@synthetic.pranayu.demo', address: '45 Ballygunge Circular Rd, Kolkata, West Bengal',
    ecName: 'Sohini Chatterjee', ecRelation: 'Spouse', ecPhone: '+91-98311-56790',
    department: 'Cardiology', wardBed: 'Cardio-Telemetry Bed 11', doctorIdx: 0,
    status: 'MONITORING', riskCategory: 'YELLOW', riskScore: 29, healthScore: 75, healthTrend: 'STABLE', simProfile: 'MILD_ABNORMAL',
    conditions: ['Essential Hypertension', 'Borderline LVH'], allergies: ['None Known'], meds: ['Olmesartan 20mg OD', 'Chlorthalidone 12.5mg'],
    surgeries: ['None'], familyHistory: 'Father had hypertension', riskFactors: ['High sodium diet', 'Work stress'],
    medHistory: 'Ambulatory blood pressure & ECG telemetry evaluation.',
    baseHr: 75, baseSpo2: 98, baseTemp: 36.8, baseSys: 132, baseDia: 84, baseResp: 16,
    curHr: 84, curSpo2: 97.1, curTemp: 36.9, curSys: 144, curDia: 91, curResp: 17, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 3,
  },
  {
    code: 'PRN-2026-0020', fullName: 'Nandini Rao', age: 40, gender: 'Female', dob: '1986-06-06', bloodGroup: 'O-',
    phone: '+91-98480-11922', email: 'nandini.rao@synthetic.pranayu.demo', address: '19 Madhapur Hi-Tech City, Hyderabad, Telangana',
    ecName: 'Prasad Rao', ecRelation: 'Spouse', ecPhone: '+91-98480-11923',
    department: 'Endocrinology', wardBed: 'Endo Care Bed 01', doctorIdx: 5,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 12, healthScore: 90, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Gestational Diabetes History', 'Subclinical Hypothyroidism'], allergies: ['Latex (Mild)'], meds: ['Levothyroxine 50mcg OD'],
    surgeries: ['None'], familyHistory: 'Thyroid disorder in mother', riskFactors: ['Metabolic syndrome watch'],
    medHistory: 'Routine endocrine telemetry checkup with consistently normal vitals.',
    baseHr: 73, baseSpo2: 99, baseTemp: 36.8, baseSys: 116, baseDia: 74, baseResp: 15,
    curHr: 74, curSpo2: 98.7, curTemp: 36.8, curSys: 118, curDia: 76, curResp: 15, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 2,
  },
  {
    code: 'PRN-2026-0021', fullName: 'Vikramjit Oberoi', age: 67, gender: 'Male', dob: '1959-12-19', bloodGroup: 'A-',
    phone: '+91-98100-77412', email: 'vikramjit.o@synthetic.pranayu.demo', address: '38 Greater Kailash II, New Delhi',
    ecName: 'Meera Oberoi', ecRelation: 'Spouse', ecPhone: '+91-98100-77413',
    department: 'Critical Care / ICU', wardBed: 'ICU Bay 08', doctorIdx: 1,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 56, healthScore: 51, healthTrend: 'IMPROVING', simProfile: 'HIGH_RISK',
    conditions: ['Post-Operative Abdominal Surgery', 'Hypertension'], allergies: ['Tramadol'], meds: ['Piperacillin-Tazobactam IV', 'Paracetamol IV', 'Enoxaparin SC'],
    surgeries: ['Laparoscopic Colectomy (2026)'], familyHistory: 'Non-contributory', riskFactors: ['Post-op infection watch'],
    medHistory: 'Step-down ICU monitoring following uncomplicated colectomy; mild evening fever spikes.',
    baseHr: 76, baseSpo2: 97, baseTemp: 36.9, baseSys: 128, baseDia: 80, baseResp: 16,
    curHr: 102, curSpo2: 94.1, curTemp: 38.3, curSys: 146, curDia: 89, curResp: 21, ecgStatus: 'Normal Sinus Rhythm', movement: 'RESTING', daysAdmitted: 5,
  },
  {
    code: 'PRN-2026-0022', fullName: 'Savitri Bai Mahajan', age: 72, gender: 'Female', dob: '1954-03-11', bloodGroup: 'B+',
    phone: '+91-98260-31098', email: 'savitri.mahajan@synthetic.pranayu.demo', address: '11 Vijay Nagar, Indore, Madhya Pradesh',
    ecName: 'Rajendra Mahajan', ecRelation: 'Son', ecPhone: '+91-98260-31099',
    department: 'Geriatrics', wardBed: 'Geriatric Ward Bed 06', doctorIdx: 6,
    status: 'NORMAL', riskCategory: 'GREEN', riskScore: 16, healthScore: 85, healthTrend: 'STABLE', simProfile: 'NORMAL',
    conditions: ['Controlled Hypertension', 'Mild Cataract'], allergies: ['None Known'], meds: ['Amlodipine 5mg OD', 'Calcium Citrate'],
    surgeries: ['None'], familyHistory: 'Longevity in family', riskFactors: ['Age > 70'],
    medHistory: 'Preventive telehealth enrollment and baseline sensor calibration.',
    baseHr: 71, baseSpo2: 97, baseTemp: 36.7, baseSys: 126, baseDia: 78, baseResp: 16,
    curHr: 73, curSpo2: 97.4, curTemp: 36.7, curSys: 128, curDia: 78, curResp: 16, ecgStatus: 'Normal Sinus Rhythm', movement: 'WALKING', daysAdmitted: 4,
  },
  {
    code: 'PRN-2026-0023', fullName: 'Om Karpekar', age: 26, gender: 'Male', dob: '2000-03-18', bloodGroup: 'O+',
    phone: '+91-98234-77523', email: 'om.karpekar@synthetic.pranayu.demo', address: '21 FC Road, Shivajinagar, Pune, Maharashtra',
    ecName: 'Rajesh Karpekar', ecRelation: 'Father', ecPhone: '+91-98234-77524',
    department: 'Critical Care / ICU', wardBed: 'ICU Trauma Bay 01', doctorIdx: 1,
    status: 'WARNING', riskCategory: 'ORANGE', riskScore: 64, healthScore: 42, healthTrend: 'DECLINING', simProfile: 'ACCIDENT_TRAUMA',
    conditions: ['Road Traffic Accident (Polytrauma)', 'Blunt Chest Contusion', 'Fluctuating SpO2', 'Post-Trauma Hypothermia (35–36 °C)'],
    allergies: ['None Known'],
    meds: ['IV Ringer Lactate', 'Supplemental O2 PRN', 'Paracetamol 1g IV', 'Cefuroxime 750mg IV'],
    surgeries: ['Emergency Wound Debridement & Limb Stabilization (2026)'],
    familyHistory: 'No chronic hereditary conditions',
    riskFactors: ['Acute road traffic accident trauma', 'Hemodynamic BP fluctuation', 'Varying oxygen saturation', 'Mild hypothermia'],
    medHistory: 'Admitted to ICU Trauma Bay following a road traffic accident. Continuous ESP32 telemetry tracking varying oxygen saturation (88%–96%), blood pressure swinging between 100–140 systolic and 75–110 diastolic, and low body temperature (35.0–36.0 °C).',
    baseHr: 84, baseSpo2: 96, baseTemp: 35.6, baseSys: 120, baseDia: 86, baseResp: 18,
    curHr: 108, curSpo2: 91.4, curTemp: 35.4, curSys: 132, curDia: 96, curResp: 22, ecgStatus: 'Mild Sinus Tachycardia', movement: 'IMMOBILE', daysAdmitted: 2,
  },
];

async function seedSinglePatient(
  p: SeedPatientDef,
  i: number,
  doctors: Array<{ id: string; fullName: string }>,
  now: number
) {
  const assignedDoc = doctors[p.doctorIdx % doctors.length];
  const deviceCode = `ESP32-PRN-${String(i + 1).padStart(3, '0')}`;
  const admissionDate = new Date(now - p.daysAdmitted * 24 * 60 * 60 * 1000);

  const patient = await prisma.patient.create({
    data: {
      patientCode: p.code,
      fullName: p.fullName,
      age: p.age,
      gender: p.gender,
      dateOfBirth: p.dob,
      bloodGroup: p.bloodGroup,
      phone: p.phone,
      email: p.email,
      address: p.address,
      emergencyContactName: p.ecName,
      emergencyContactRelation: p.ecRelation,
      emergencyContactPhone: p.ecPhone,
      medicalHistory: p.medHistory,
      existingConditions: JSON.stringify(p.conditions),
      allergies: JSON.stringify(p.allergies),
      currentMedications: JSON.stringify(p.meds),
      previousSurgeries: JSON.stringify(p.surgeries),
      familyMedicalHistory: p.familyHistory,
      knownRiskFactors: JSON.stringify(p.riskFactors),
      department: p.department,
      wardBed: p.wardBed,
      admissionDate,
      status: p.status,
      riskCategory: p.riskCategory,
      riskScore: p.riskScore,
      healthScore: p.healthScore,
      healthTrend: p.healthTrend,
      baselineHr: p.baseHr,
      baselineSpo2: p.baseSpo2,
      baselineTemp: p.baseTemp,
      baselineSysBp: p.baseSys,
      baselineDiaBp: p.baseDia,
      baselineRespRate: p.baseResp,
      currentHr: p.curHr,
      currentSpo2: p.curSpo2,
      currentTemp: p.curTemp,
      currentSysBp: p.curSys,
      currentDiaBp: p.curDia,
      currentRespRate: p.curResp,
      ecgStatus: p.ecgStatus,
      movementActivity: p.movement,
      fallDetected: Boolean(p.fallDetected),
      lastSensorUpdate: p.offlineDevice ? new Date(now - 45 * 60 * 1000) : new Date(now - 5000),
      deviceConnectivity: p.offlineDevice ? 'OFFLINE' : 'ONLINE',
      simulationProfile: p.simProfile,
      assignedDoctorId: assignedDoc.id,
      isSynthetic: true,
      device: {
        create: {
          deviceCode,
          firmwareVersion: 'ESP32-PRN-v2.4.1',
          status: p.offlineDevice ? 'OFFLINE' : 'ONLINE',
          isMonitoringActive: p.status !== 'DISCHARGED',
          signalStrength: p.offlineDevice ? -99 : -44 - (i % 24),
          batteryLevel: p.offlineDevice ? 14 : 62 + ((i * 7) % 36),
          networkType: i % 3 === 0 ? 'MQTT-Bridge' : 'WiFi-Hospital-5G',
          transmissionStatus: p.offlineDevice ? 'OFFLINE' : p.status === 'DISCHARGED' ? 'PAUSED' : 'STREAMING',
          sensorsJson: JSON.stringify({
            MAX30102: { label: 'Heart Rate & SpO2', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
            MAX30205: { label: 'Body Temperature', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
            AD8232: { label: 'Single-Lead ECG', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
            MPU6050: { label: 'Motion & Fall Detection', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
            RESP_MODULE: { label: 'Respiratory Rate', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
            NIBP_CUFF: { label: 'Blood Pressure', status: p.offlineDevice ? 'OFFLINE' : 'ACTIVE' },
          }),
          lastHeartbeat: p.offlineDevice ? new Date(now - 45 * 60 * 1000) : new Date(now - 4000),
        },
      },
    },
    include: { device: true },
  });

  // Generate 7 days of historical readings (42 readings = every 4 hours for 7 days)
  const readingsBatch = [];
  for (let h = 42; h >= 0; h--) {
    const progress = (42 - h) / 42; // 0 (7 days ago) -> 1 (now)
    const ts = new Date(now - h * 4 * 60 * 60 * 1000);
    const jitter = (scale: number) => (Math.random() - 0.5) * scale;
    let hr = Number((p.baseHr + (p.curHr - p.baseHr) * progress + jitter(7)).toFixed(1));
    let spo2 = Number(Math.min(100, Math.max(82, p.baseSpo2 + (p.curSpo2 - p.baseSpo2) * progress + jitter(1.4))).toFixed(1));
    let temp = Number((p.baseTemp + (p.curTemp - p.baseTemp) * progress + jitter(0.35)).toFixed(1));
    let sysBp = Math.round(p.baseSys + (p.curSys - p.baseSys) * progress + jitter(8));
    let diaBp = Math.round(p.baseDia + (p.curDia - p.baseDia) * progress + jitter(5));
    let resp = Math.round(p.baseResp + (p.curResp - p.baseResp) * progress + jitter(2));

    if (p.simProfile === 'ACCIDENT_TRAUMA') {
      const wave = Math.sin(h * 0.65);
      const wave2 = Math.cos(h * 0.45);
      hr = Number((106 + wave * 12 + jitter(4)).toFixed(1));
      spo2 = Number(Math.min(96.5, Math.max(88.0, 92.2 + wave * 3.8 + jitter(1.2))).toFixed(1));
      temp = Number(Math.min(36.0, Math.max(35.0, 35.5 + wave2 * 0.4 + jitter(0.15))).toFixed(1));
      sysBp = Math.round(Math.min(140, Math.max(100, 120 + wave * 18 + jitter(4))));
      diaBp = Math.round(Math.min(Math.min(110, sysBp - 15), Math.max(75, 92 + wave * 15 + jitter(4))));
      resp = Math.round(22 + wave * 3);
    }

    readingsBatch.push({
      patientId: patient.id,
      deviceCode,
      heartRate: hr,
      spo2,
      temperature: temp,
      systolicBp: sysBp,
      diastolicBp: diaBp,
      respiratoryRate: resp,
      ecgStatus: h === 0 ? p.ecgStatus : 'Normal Sinus Rhythm',
      ecgWaveform: h <= 2 ? JSON.stringify(generateEcgWaveform(hr, p.ecgStatus)) : '[]',
      movementActivity: h === 0 ? p.movement : 'RESTING',
      fallDetected: h === 0 ? Boolean(p.fallDetected) : false,
      isSimulated: true,
      recordedAt: ts,
    });
  }
  await prisma.vitalReading.createMany({ data: readingsBatch });

  // Initial AI Analysis
  await prisma.aIAnalysis.create({
    data: {
      patientId: patient.id,
      analyzedAt: new Date(now - 5 * 60 * 1000),
      detectedAbnormalities: JSON.stringify(
        p.riskCategory === 'GREEN'
          ? []
          : [
              {
                parameter: p.fallDetected
                  ? 'MPU6050 Fall Detection'
                  : p.simProfile === 'ACCIDENT_TRAUMA'
                  ? 'Post-Accident SpO2 & Hypothermia (35–36 °C)'
                  : p.curSpo2 < 92
                  ? 'SpO2 Oxygen Saturation'
                  : p.curHr > 105
                  ? 'Heart Rate'
                  : 'Blood Pressure',
                alertType: p.fallDetected ? 'FALL_DETECTED' : p.curSpo2 < 92 ? 'LOW_SPO2' : p.curHr > 105 ? 'CRITICAL_HEART_RATE' : 'ABNORMAL_BP',
                severity: p.riskCategory === 'RED' ? 'CRITICAL' : p.riskCategory === 'ORANGE' ? 'HIGH' : 'MEDIUM',
                currentValue: p.fallDetected
                  ? 'Fall Impact Detected'
                  : p.simProfile === 'ACCIDENT_TRAUMA'
                  ? `SpO2 ${p.curSpo2}% · Temp ${p.curTemp}°C · BP ${p.curSys}/${p.curDia}`
                  : p.curSpo2 < 92
                  ? `${p.curSpo2}%`
                  : p.curHr > 105
                  ? `${p.curHr} bpm`
                  : `${p.curSys}/${p.curDia} mmHg`,
                thresholdValue: p.curSpo2 < 92 ? '>= 92%' : p.curHr > 105 ? '60–100 bpm' : '<= 130/85 mmHg',
                baselineValue: `HR ${p.baseHr}, SpO2 ${p.baseSpo2}%, Temp ${p.baseTemp}°C`,
                deviationNote: 'Detected by PRANAYU rule-based baseline comparator',
                points: p.riskScore,
              },
            ]
      ),
      primaryAbnormality:
        p.riskCategory === 'GREEN'
          ? 'None — Vitals Within Reference Range'
          : p.simProfile === 'ACCIDENT_TRAUMA'
          ? 'Accident Trauma: Varying SpO2, Labile BP (100–140 / 75–110) & Hypothermia (35–36 °C)'
          : p.fallDetected
          ? 'MPU6050 Fall Event + Orthostatic Drop'
          : p.riskCategory === 'RED'
          ? `Multiple Abnormalities (HR ${p.curHr} bpm, SpO2 ${p.curSpo2}%)`
          : `Elevated Telemetry Variance (Score ${p.riskScore})`,
      currentMeasurements: JSON.stringify({
        heartRate: p.curHr,
        spo2: p.curSpo2,
        temperature: p.curTemp,
        systolicBp: p.curSys,
        diastolicBp: p.curDia,
        respiratoryRate: p.curResp,
        fallDetected: Boolean(p.fallDetected),
      }),
      referenceThresholds: JSON.stringify(DEFAULT_THRESHOLDS),
      historicalBaseline: JSON.stringify({
        heartRate: p.baseHr,
        spo2: p.baseSpo2,
        temperature: p.baseTemp,
        systolicBp: p.baseSys,
        diastolicBp: p.baseDia,
        respiratoryRate: p.baseResp,
      }),
      riskCategory: p.riskCategory,
      riskScore: p.riskScore,
      explanation:
        p.riskCategory === 'GREEN'
          ? `Synthetic parameters align closely with personalized baseline (HR ${p.curHr} bpm, SpO2 ${p.curSpo2}%, Temp ${p.curTemp}°C).`
          : `Rule-based engine flagged deviations from clinical thresholds and personalized baseline: HR ${p.curHr} vs ${p.baseHr} bpm, SpO2 ${p.curSpo2}% vs ${p.baseSpo2}%, Temp ${p.curTemp}°C, BP ${p.curSys}/${p.curDia} mmHg.`,
      recommendedAction:
        p.riskCategory === 'RED'
          ? 'Immediate clinician bedside/telehealth review recommended. Verify sensor placement (Simulated advisory).'
          : p.riskCategory === 'ORANGE'
          ? 'Schedule doctor review within 15–30 minutes and assess hemodynamic & oxygen stability.'
          : 'Continue automated continuous telemetry monitoring.',
      trendSummary: `Trajectory indicates ${p.healthTrend.toLowerCase()} physiological status.`,
      isSimulated: true,
    },
  });

  // Alerts for RED, ORANGE, Fall, or Offline Device
  if (p.riskCategory === 'RED' || p.riskCategory === 'ORANGE' || p.offlineDevice) {
    const alertType = p.offlineDevice
      ? 'SENSOR_DISCONNECTED'
      : p.fallDetected
      ? 'FALL_DETECTED'
      : p.simProfile === 'ACCIDENT_TRAUMA'
      ? 'MULTIPLE_ABNORMALITIES'
      : p.riskCategory === 'RED'
      ? 'MULTIPLE_ABNORMALITIES'
      : p.curSpo2 < 92
      ? 'LOW_SPO2'
      : 'ABNORMAL_BP';

    await prisma.alert.create({
      data: {
        patientId: patient.id,
        assignedDoctorId: assignedDoc.id,
        alertType,
        severity: p.riskCategory === 'RED' ? 'CRITICAL' : 'HIGH',
        status: i % 4 === 0 ? 'ACKNOWLEDGED' : 'ACTIVE',
        title: p.offlineDevice
          ? `Sensor Disconnected — ${p.fullName}`
          : p.simProfile === 'ACCIDENT_TRAUMA'
          ? `Accident Trauma Monitoring Alert — ${p.fullName}`
          : p.fallDetected
          ? `Fall Detected (MPU6050) — ${p.fullName}`
          : p.riskCategory === 'RED'
          ? `Critical Multi-Parameter Alert — ${p.fullName}`
          : `High-Risk Vital Deviation — ${p.fullName}`,
        explanation: p.offlineDevice
          ? `ESP32 gateway ${deviceCode} stopped transmitting telemetry 45 minutes ago. Inspect battery and Wi-Fi link.`
          : p.simProfile === 'ACCIDENT_TRAUMA'
          ? `Post-accident ICU telemetry showing varying SpO2 (${p.curSpo2}%), labile BP (${p.curSys}/${p.curDia} mmHg), and low body temperature (${p.curTemp}°C).`
          : p.fallDetected
          ? `Simulated accelerometer registered abrupt vertical acceleration impact followed by horizontal posture.`
          : `Current HR ${p.curHr} bpm, SpO2 ${p.curSpo2}%, Temp ${p.curTemp}°C, BP ${p.curSys}/${p.curDia} mmHg breached thresholds.`,
        triggerValue: p.offlineDevice ? 'OFFLINE' : p.fallDetected ? 'Impact > 2.8g' : `SpO2 ${p.curSpo2}% / BP ${p.curSys}/${p.curDia} / ${p.curTemp}°C`,
        thresholdValue: p.offlineDevice ? 'Heartbeat < 15s' : 'SpO2 >= 92% / Temp 36.1–37.5°C',
        riskScore: p.riskScore,
        acknowledgedBy: i % 4 === 0 ? assignedDoc.fullName : null,
        acknowledgedAt: i % 4 === 0 ? new Date(now - 18 * 60 * 1000) : null,
        createdAt: new Date(now - (12 + i * 7) * 60 * 1000),
        isSimulated: true,
      },
    });
  }

  // Doctor Notes
  await prisma.doctorNote.create({
    data: {
      patientId: patient.id,
      authorId: assignedDoc.id,
      category: p.riskCategory === 'RED' || p.simProfile === 'ACCIDENT_TRAUMA' ? 'EMERGENCY' : 'CLINICAL',
      title:
        p.simProfile === 'ACCIDENT_TRAUMA'
          ? 'Post-Accident ICU Trauma Telemetry Assessment'
          : p.riskCategory === 'RED'
          ? 'Acute Telemetry Escalation Review'
          : 'Daily Rounds & Telemetry Assessment',
      content:
        p.simProfile === 'ACCIDENT_TRAUMA'
          ? `Patient Om Karpekar admitted after road traffic accident. Active warming blanket applied for low temperature (35–36 °C). Closely monitoring fluctuating SpO2 and BP (100–140 / 75–110 mmHg).`
          : `Reviewed 24-hour synthetic ESP32 vital sign trends for ${p.fullName} (${p.department}). Current status: ${p.status}. Plan: continue ${p.meds[0] || 'supportive care'} and monitor SpO2 & heart rate trends closely.`,
      createdAt: new Date(now - (2 + (i % 10)) * 60 * 60 * 1000),
    },
  });

  // Prescriptions with INR cost
  if (p.meds.length > 0) {
    await prisma.prescription.create({
      data: {
        patientId: patient.id,
        doctorId: assignedDoc.id,
        medicationName: p.meds[0].split(' ')[0],
        dosage: p.meds[0].split(' ').slice(1).join(' ') || 'Standard Dose',
        frequency: 'Twice Daily (BD)',
        route: p.department.includes('ICU') ? 'Intravenous' : 'Oral',
        duration: '7 Days',
        instructions: 'Monitor vitals closely during administration.',
        status: p.status === 'DISCHARGED' ? 'COMPLETED' : 'ACTIVE',
        costInr: 320 + i * 45,
        prescribedAt: new Date(now - 24 * 60 * 60 * 1000),
      },
    });
  }

  // Consultations with INR fee
  await prisma.consultation.create({
    data: {
      patientId: patient.id,
      doctorId: assignedDoc.id,
      consultationType: p.simProfile === 'ACCIDENT_TRAUMA' ? 'EMERGENCY_REVIEW' : i % 2 === 0 ? 'TELEHEALTH' : 'IN_PERSON',
      chiefComplaint: p.conditions[0] || 'Routine Monitoring',
      diagnosis: p.conditions.join(', '),
      summary: `Evaluated synthetic sensor data and patient history. Baseline vitals documented for personalized AI thresholds.`,
      recommendations: 'Continue remote PRANAYU sensor monitoring and adhere to prescribed medication schedule.',
      feeInr: p.department.includes('ICU') ? 1500 : 800,
      durationMins: 25,
      consultationDate: new Date(now - 36 * 60 * 60 * 1000),
    },
  });

  // Device Event
  if (patient.device) {
    await prisma.deviceEvent.create({
      data: {
        deviceId: patient.device.id,
        patientId: patient.id,
        eventType: p.offlineDevice ? 'DISCONNECTED' : 'CONNECTED',
        details: p.offlineDevice
          ? `ESP32 gateway ${deviceCode} entered simulated offline state for alert testing.`
          : `ESP32 gateway ${deviceCode} calibrated and streaming MAX30102/MAX30205/AD8232/MPU6050 channels.`,
        createdAt: new Date(now - 60 * 60 * 1000),
      },
    });
  }

  // Pre-seed reports for top patients & accident trauma case
  if (i < 5 || p.simProfile === 'ACCIDENT_TRAUMA') {
    await prisma.medicalReport.create({
      data: {
        patientId: patient.id,
        generatedBy: assignedDoc.fullName,
        reportType: i === 0 ? 'WEEKLY_TRENDS' : i === 1 || p.simProfile === 'ACCIDENT_TRAUMA' ? 'EMERGENCY_INCIDENT' : 'PATIENT_HEALTH_SUMMARY',
        title: `${i === 1 || p.simProfile === 'ACCIDENT_TRAUMA' ? 'Emergency Trauma Report' : '7-Day Health Summary'} — ${p.fullName}`,
        periodStart: new Date(now - 7 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(now),
        summaryJson: JSON.stringify({
          riskCategory: p.riskCategory,
          riskScore: p.riskScore,
          healthScore: p.healthScore,
        }),
        isSimulated: true,
      },
    });
  }

  return patient;
}

async function seed() {
  console.log('[PRANAYU Seed] Checking existing database...');
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && process.env.FORCE_RESEED !== 'true') {
    // Check if any newly added seed patients are missing and add them without disturbing existing data
    const doctors = await prisma.user.findMany({ where: { role: 'DOCTOR' }, orderBy: { doctorCode: 'asc' } });
    const now = Date.now();
    let added = 0;
    for (let i = 0; i < PATIENTS.length; i++) {
      const p = PATIENTS[i];
      const exists = await prisma.patient.findUnique({ where: { patientCode: p.code } });
      if (!exists && doctors.length > 0) {
        await seedSinglePatient(p, i, doctors, now);
        added++;
        console.log(`[PRANAYU Seed] Added missing synthetic patient: ${p.fullName} (${p.code})`);
      }
    }
    if (added === 0) {
      console.log(`[PRANAYU Seed] Database already up-to-date (${existingUsers} users).`);
    }
    return;
  }

  console.log('[PRANAYU Seed] Populating synthetic hospital dataset...');

  // Clear existing in reverse dependency order if force reseed
  await prisma.auditLog.deleteMany();
  await prisma.deviceEvent.deleteMany();
  await prisma.medicalReport.deleteMany();
  await prisma.consultation.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.doctorNote.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.aIAnalysis.deleteMany();
  await prisma.vitalReading.deleteMany();
  await prisma.ioTDevice.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.department.deleteMany();
  await prisma.user.deleteMany();

  // 1. System Settings
  await prisma.systemSetting.upsert({
    where: { key: 'ai_thresholds' },
    update: { value: JSON.stringify(DEFAULT_THRESHOLDS) },
    create: { key: 'ai_thresholds', value: JSON.stringify(DEFAULT_THRESHOLDS) },
  });

  // 2. Departments
  for (const dept of DEPARTMENTS) {
    await prisma.department.create({ data: dept });
  }

  // 3. Users (Admin, 8 Doctors, 2 Nurses, 1 Patient Portal account)
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const doctorHash = await bcrypt.hash('Doctor@123', 10);
  const nurseHash = await bcrypt.hash('Nurse@123', 10);
  const patientHash = await bcrypt.hash('Patient@123', 10);

  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@pranayu.demo',
      passwordHash: adminHash,
      fullName: 'Rajeshwar Kulkarni',
      role: 'ADMIN',
      phone: '+91-98200-10001',
      department: 'Hospital Administration',
      specialization: 'Chief Medical Informatics Officer',
      availability: 'AVAILABLE',
      isSynthetic: true,
    },
  });

  const doctorDefs = [
    { email: 'doctor@pranayu.demo', fullName: 'Dr. Ananya Deshmukh', code: 'DOC-1001', dept: 'Cardiology', spec: 'Interventional Cardiology', phone: '+91-98201-20001', avail: 'AVAILABLE' },
    { email: 'vikram.menon@pranayu.demo', fullName: 'Dr. Vikram Menon', code: 'DOC-1002', dept: 'Critical Care / ICU', spec: 'Critical Care & Intensivist', phone: '+91-98201-20002', avail: 'AVAILABLE' },
    { email: 'priya.nair@pranayu.demo', fullName: 'Dr. Priya Nair', code: 'DOC-1003', dept: 'Pulmonology', spec: 'Pulmonary & Respiratory Medicine', phone: '+91-98201-20003', avail: 'AVAILABLE' },
    { email: 'siddharth.rao@pranayu.demo', fullName: 'Dr. Siddharth Rao', code: 'DOC-1004', dept: 'Neurology', spec: 'Neurology & Stroke Care', phone: '+91-98201-20004', avail: 'ON_CALL' },
    { email: 'meera.iyer@pranayu.demo', fullName: 'Dr. Meera Iyer', code: 'DOC-1005', dept: 'Internal Medicine', spec: 'Internal Medicine', phone: '+91-98201-20005', avail: 'AVAILABLE' },
    { email: 'arjun.kapoor@pranayu.demo', fullName: 'Dr. Arjun Kapoor', code: 'DOC-1006', dept: 'Endocrinology', spec: 'Endocrinology & Diabetology', phone: '+91-98201-20006', avail: 'AVAILABLE' },
    { email: 'kavita.joshi@pranayu.demo', fullName: 'Dr. Kavita Joshi', code: 'DOC-1007', dept: 'Geriatrics', spec: 'Geriatric Medicine', phone: '+91-98201-20007', avail: 'AVAILABLE' },
    { email: 'rohan.sharma@pranayu.demo', fullName: 'Dr. Rohan Sharma', code: 'DOC-1008', dept: 'Internal Medicine', spec: 'Emergency & Telehealth Medicine', phone: '+91-98201-20008', avail: 'BUSY' },
  ];

  const doctors = [];
  for (const d of doctorDefs) {
    const created = await prisma.user.create({
      data: {
        email: d.email,
        passwordHash: doctorHash,
        fullName: d.fullName,
        role: 'DOCTOR',
        doctorCode: d.code,
        department: d.dept,
        specialization: d.spec,
        phone: d.phone,
        availability: d.avail,
        isSynthetic: true,
      },
    });
    doctors.push(created);
  }

  await prisma.user.createMany({
    data: [
      {
        email: 'nurse@pranayu.demo',
        passwordHash: nurseHash,
        fullName: 'Sneha Patil',
        role: 'NURSE',
        department: 'Critical Care / ICU',
        specialization: 'ICU Telemetry Charge Nurse',
        phone: '+91-98201-30001',
        availability: 'AVAILABLE',
        isSynthetic: true,
      },
      {
        email: 'divya.verma@pranayu.demo',
        passwordHash: nurseHash,
        fullName: 'Divya Verma',
        role: 'NURSE',
        department: 'Cardiology',
        specialization: 'Cardiac Telemetry Nurse',
        phone: '+91-98201-30002',
        availability: 'AVAILABLE',
        isSynthetic: true,
      },
    ],
  });

  // 4. Create Synthetic Patients + IoT Devices + 7 Days Historical Readings + Notes + Rx + Consults + Alerts + AI Analyses
  const now = Date.now();
  let firstPatientId = '';

  for (let i = 0; i < PATIENTS.length; i++) {
    const patient = await seedSinglePatient(PATIENTS[i], i, doctors, now);
    if (i === 0) firstPatientId = patient.id;
  }

  // Create Patient Portal Demo User linked to Aarav Sharma (PRN-2026-0001)
  await prisma.user.create({
    data: {
      email: 'patient@pranayu.demo',
      passwordHash: patientHash,
      fullName: 'Aarav Sharma',
      role: 'PATIENT',
      phone: '+91-98201-44101',
      department: 'Cardiology',
      linkedPatientId: firstPatientId,
      isSynthetic: true,
    },
  });

  // Initial Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        userId: adminUser.id,
        userEmail: adminUser.email,
        userRole: 'ADMIN',
        action: 'SYSTEM_SEEDED',
        entityType: 'SYSTEM',
        details: 'Initialized PRANAYU DEMO / SIMULATION database with 22 synthetic patients, 8 doctors, and 7-day historical telemetry.',
      },
      {
        userId: doctors[0].id,
        userEmail: doctors[0].email,
        userRole: 'DOCTOR',
        action: 'TELEMETRY_VERIFIED',
        entityType: 'IOT_SIMULATOR',
        details: 'Verified Cardiology ESP32 simulated gateway nodes online.',
      },
      {
        userId: doctors[1].id,
        userEmail: doctors[1].email,
        userRole: 'DOCTOR',
        action: 'ICU_ALERT_REVIEW',
        entityType: 'ALERT',
        details: 'Reviewed ICU critical telemetry alerts for synthetic ICU patients.',
      },
    ],
  });

  console.log('[PRANAYU Seed] Seed complete: 7 departments, 12 users (Admin/Doctors/Nurses/Patient), 22 patients, ~946 historical vital readings.');
}

seed()
  .catch((e) => {
    console.error('[PRANAYU Seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

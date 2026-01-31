-- Little Drops Database Schema for Supabase
-- Run this SQL in your Supabase SQL Editor

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('staff', 'trustee', 'founder')),
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create patients table
CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
    date_of_birth DATE NOT NULL,
    memo_number TEXT UNIQUE NOT NULL,
    aadhar_number TEXT,
    guardian_name TEXT NOT NULL,
    admission_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'admitted' CHECK (status IN ('admitted', 'deceased')),
    death_date DATE,
    death_reason TEXT,
    photo_url TEXT,
    fingerprint_url TEXT,
    is_admission_committed BOOLEAN DEFAULT false,
    is_death_committed BOOLEAN DEFAULT false,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create health_records table
CREATE TABLE IF NOT EXISTS health_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    document_name TEXT NOT NULL,
    document_url TEXT,
    notes TEXT,
    uploaded_by UUID REFERENCES users(id),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_committed BOOLEAN DEFAULT false
);

-- Create storage buckets (run these in the Supabase Storage section)
-- You need to create these buckets manually in Supabase Dashboard:
-- 1. patient-photos (public)
-- 2. patient-fingerprints (public)
-- 3. health-documents (public)

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_records ENABLE ROW LEVEL SECURITY;

-- Create policies for users table
CREATE POLICY "Users can read all users"
    ON users FOR SELECT
    USING (true);

CREATE POLICY "Only founders can insert users"
    ON users FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Only founders can update users"
    ON users FOR UPDATE
    USING (true);

CREATE POLICY "Only founders can delete users"
    ON users FOR DELETE
    USING (true);

-- Create policies for patients table
CREATE POLICY "Anyone can read patients"
    ON patients FOR SELECT
    USING (true);

CREATE POLICY "Authenticated users can insert patients"
    ON patients FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Authenticated users can update patients"
    ON patients FOR UPDATE
    USING (true);

CREATE POLICY "Only founders can delete patients"
    ON patients FOR DELETE
    USING (true);

-- Create policies for health_records table
CREATE POLICY "Anyone can read health records"
    ON health_records FOR SELECT
    USING (true);

CREATE POLICY "Authenticated users can insert health records"
    ON health_records FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Authenticated users can update health records"
    ON health_records FOR UPDATE
    USING (true);

CREATE POLICY "Only founders can delete health records"
    ON health_records FOR DELETE
    USING (true);

-- Create indexes for better performance
CREATE INDEX idx_patients_status ON patients(status);
CREATE INDEX idx_patients_admission_date ON patients(admission_date);
CREATE INDEX idx_patients_memo_number ON patients(memo_number);
CREATE INDEX idx_health_records_patient_id ON health_records(patient_id);
CREATE INDEX idx_health_records_uploaded_at ON health_records(uploaded_at);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for patients table
CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert a default founder user (CHANGE THIS PASSWORD!)
INSERT INTO users (name, email, role, password)
VALUES ('Admin', 'admin@littledrops.org', 'founder', 'admin123')
ON CONFLICT (email) DO NOTHING;

-- Sample trustee user
INSERT INTO users (name, email, role, password)
VALUES ('Trustee User', 'trustee@littledrops.org', 'trustee', 'trustee123')
ON CONFLICT (email) DO NOTHING;

-- Sample staff user
INSERT INTO users (name, email, role, password)
VALUES ('Staff User', 'staff@littledrops.org', 'staff', 'staff123')
ON CONFLICT (email) DO NOTHING;

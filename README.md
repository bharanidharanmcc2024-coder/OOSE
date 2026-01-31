# Little Drops - Old Age Home Management System

A complete web application for managing old age home operations including patient admissions, health records, and staff management.

## Features

- **User Authentication** - Role-based access (Staff, Trustee, Founder)
- **Patient Management** - Register admissions, death records
- **Health Records** - Upload and manage patient health documents
- **Search & Filter** - Advanced patient search capabilities
- **User Management** - Manage staff and trustees
- **Settings** - Configure organization settings

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Database**: Supabase (PostgreSQL)
- **Storage**: Supabase Storage (for files)

## Setup Instructions

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com)
2. Sign up/Login and create a new project
3. Wait for the project to be initialized

### 2. Set Up the Database

1. In your Supabase dashboard, go to **SQL Editor**
2. Copy and paste the contents of `database-setup.sql`
3. Run the SQL script to create all tables and policies

### 3. Create Storage Buckets

1. In Supabase dashboard, go to **Storage**
2. Create the following **public** buckets:
   - `patient-photos`
   - `patient-fingerprints`
   - `health-documents`
3. For each bucket, set the following policy:
   - Allow public access for reading
   - Allow authenticated users to upload

### 4. Configure the Application

1. Open `script.js` in a text editor
2. Find these lines at the top:
   ```javascript
   const SUPABASE_URL = 'YOUR_SUPABASE_URL';
   const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
   ```
3. Replace with your actual credentials from Supabase:
   - Go to **Settings** > **API** in your Supabase dashboard
   - Copy the **Project URL** and paste it as `SUPABASE_URL`
   - Copy the **anon public** key and paste it as `SUPABASE_ANON_KEY`

### 5. Run the Application

1. Open `index.html` in your web browser
2. You can use a local server for better performance:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Using Node.js
   npx serve
   ```

## Default Login Credentials

After running the database setup, you can login with:

- **Admin/Founder**:
  - Email: `admin@littledrops.org`
  - Password: `admin123`

- **Trustee**:
  - Email: `trustee@littledrops.org`
  - Password: `trustee123`

- **Staff**:
  - Email: `staff@littledrops.org`
  - Password: `staff123`

**⚠️ IMPORTANT**: Change these default passwords after your first login!

## Database Schema

### Tables

1. **users** - Store user accounts (staff, trustees, founders)
2. **patients** - Patient records with admission details
3. **health_records** - Medical documents and health records

### Storage Buckets

1. **patient-photos** - Patient photographs
2. **patient-fingerprints** - Fingerprint scans
3. **health-documents** - Medical documents and reports

## Features by Role

### Staff
- View dashboard
- Add new admissions
- Register deaths
- Upload health records
- Search patients

### Trustee
- All staff permissions
- Commit pending records

### Founder
- All trustee permissions
- User management
- System settings
- Delete records

## Security

- Row Level Security (RLS) enabled on all tables
- Role-based access control
- Secure file storage
- Password-protected authentication

## Support

For issues or questions, please create an issue in the repository.

## License

MIT License - Feel free to use and modify for your needs.

// Supabase Configuration
// Wait for Supabase library to load and initialize client
if (!window.supabaseClient) {
    const SUPABASE_URL = 'https://rshmcolqgastldfioepi.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJzaG1jb2xxZ2FzdGxkZmlvZXBpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0MjIzMzMsImV4cCI6MjA3OTk5ODMzM30.gla0iNHC6bW50YVnvwd4y-3mafxx3qO8j1nvH6ahOVs';
    
    // Check if supabase library is available
    if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('Supabase client initialized successfully');
    } else {
        console.error('Supabase library not loaded. Please check your internet connection.');
    }
}

// Application State (initialize only if not exists)
if (!window.appState) {
    window.appState = {
        currentUser: null,
        currentPage: 'dashboard',
        patients: [],
        users: [],
        selectedPatient: null,
        pendingRecords: [] // Temporary storage for uncommitted records
    };
}

// Utility Functions
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    
    setTimeout(() => {
        toast.className = 'toast';
    }, 3000);
}

// Supabase Database Functions
async function loadPatientsFromDB() {
    try {
        const { data, error } = await window.supabaseClient
            .from('patients')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        window.appState.patients = data || [];
        return data;
    } catch (error) {
        console.error('Error loading patients:', error);
        showToast('Failed to load patients', 'error');
        return [];
    }
}

async function loadUsersFromDB() {
    try {
        const { data, error } = await window.supabaseClient
            .from('users')
            .select('*');
        
        if (error) throw error;
        window.appState.users = data || [];
        return data;
    } catch (error) {
        console.error('Error loading users:', error);
        showToast('Failed to load users', 'error');
        return [];
    }
}

async function calculateStats() {
    await loadPatientsFromDB();
    
    // Load pending records from localStorage
    const storedPending = localStorage.getItem('pendingRecords');
    if (storedPending) {
        window.appState.pendingRecords = JSON.parse(storedPending);
    }
    
    const admitted = window.appState.patients.filter(p => p.status === 'admitted').length;
    const deceased = window.appState.patients.filter(p => p.status === 'deceased').length;
    
    const last28Days = new Date();
    last28Days.setDate(last28Days.getDate() - 28);
    const recent = window.appState.patients.filter(p => 
        new Date(p.admission_date) >= last28Days
    ).length;
    
    // Count database pending + localStorage pending
    const dbPending = window.appState.patients.filter(p => 
        !p.is_admission_committed || (p.status === 'deceased' && !p.is_death_committed)
    ).length;
    const totalPending = dbPending + window.appState.pendingRecords.length;
    
    return {
        totalAdmissions: window.appState.patients.length,
        admissionsLast28: recent,
        totalDeaths: deceased,
        pendingCommitments: totalPending
    };
}

async function addPatientToDB(patient) {
    try {
        const { data, error } = await window.supabaseClient
            .from('patients')
            .insert([patient])
            .select();
        
        if (error) throw error;
        return data[0];
    } catch (error) {
        console.error('Error adding patient:', error);
        showToast('Failed to add patient', 'error');
        throw error;
    }
}

async function updatePatientInDB(id, updates) {
    try {
        const { data, error } = await window.supabaseClient
            .from('patients')
            .update(updates)
            .eq('id', id)
            .select();
        
        if (error) throw error;
        return data[0];
    } catch (error) {
        console.error('Error updating patient:', error);
        showToast('Failed to update patient', 'error');
        throw error;
    }
}

async function uploadFile(bucket, filePath, file) {
    try {
        const { data, error } = await window.supabaseClient.storage
            .from(bucket)
            .upload(filePath, file);
        
        if (error) throw error;
        
        const { data: urlData } = window.supabaseClient.storage
            .from(bucket)
            .getPublicUrl(filePath);
        
        return urlData.publicUrl;
    } catch (error) {
        console.error('Error uploading file:', error);
        showToast('Failed to upload file', 'error');
        return null;
    }
}

// Login Functionality
function initLogin() {
    const roleButtons = document.querySelectorAll('.role-btn');
    const roleDescription = document.getElementById('roleDescription');
    const loginForm = document.getElementById('loginForm');
    const togglePassword = document.querySelector('.toggle-password');
    const passwordInput = document.getElementById('password');
    
    console.log('initLogin called, found role buttons:', roleButtons.length);
    
    // Store selected role in window
    window.selectedRole = 'staff';
    
    const roleDescriptions = {
        staff: 'For caregivers and support staff',
        trustee: 'For board members and trustees',
        founder: 'Full administrative access'
    };
    
    roleButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            console.log('Role button clicked:', btn.dataset.role);
            roleButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            window.selectedRole = btn.dataset.role;
            roleDescription.textContent = roleDescriptions[window.selectedRole];
            console.log('Selected role updated to:', window.selectedRole);
        });
    });
    
    if (togglePassword) {
        togglePassword.addEventListener('click', () => {
            const type = passwordInput.type === 'password' ? 'text' : 'password';
            passwordInput.type = type;
        });
    }
    
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        
        console.log('Login attempt:', { username, role: window.selectedRole });
        
        try {
            await loadUsersFromDB();
            console.log('Loaded users:', window.appState.users.length);
            
            const user = window.appState.users.find(u => {
                const emailMatch = u.email.toLowerCase().includes(username.toLowerCase()) || 
                                   u.email.toLowerCase() === username.toLowerCase();
                const passwordMatch = u.password === password;
                const roleMatch = u.role === window.selectedRole;
                
                console.log('Checking user:', { 
                    email: u.email, 
                    role: u.role, 
                    emailMatch, 
                    passwordMatch, 
                    roleMatch 
                });
                
                return emailMatch && passwordMatch && roleMatch;
            });
            
            if (user) {
                window.appState.currentUser = user;
                await showDashboard();
                showToast(`Welcome back, ${user.name}!`, 'success');
            } else {
                console.error('Login failed - no matching user found');
                showToast('Invalid credentials or role mismatch', 'error');
            }
        } catch (error) {
            console.error('Login error:', error);
            showToast('Login failed: ' + error.message, 'error');
        }
    });
}

// Dashboard Navigation
async function showDashboard() {
    document.getElementById('loginPage').classList.remove('active');
    document.getElementById('dashboardPage').classList.add('active');
    
    document.getElementById('userName').textContent = window.appState.currentUser.name;
    document.getElementById('userRole').textContent = window.appState.currentUser.role.charAt(0).toUpperCase() + window.appState.currentUser.role.slice(1);
    
    await updateDashboard();
}

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-page]');
    const quickActions = document.querySelectorAll('.quick-action-btn[data-page]');
    const logoutBtn = document.getElementById('logoutBtn');
    
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const page = item.dataset.page;
            switchPage(page);
        });
    });
    
    quickActions.forEach(btn => {
        btn.addEventListener('click', () => {
            const page = btn.dataset.page;
            switchPage(page);
        });
    });
    
    logoutBtn.addEventListener('click', () => {
        window.appState.currentUser = null;
        document.getElementById('dashboardPage').classList.remove('active');
        document.getElementById('loginPage').classList.add('active');
        showToast('Logged out successfully', 'info');
    });
}

async function switchPage(pageName) {
    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-page="${pageName}"]`)?.classList.add('active');
    
    // Update content sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(`${pageName}Content`).classList.add('active');
    
    window.appState.currentPage = pageName;
    
    // Initialize page-specific content
    switch(pageName) {
        case 'dashboard':
            await updateDashboard();
            break;
        case 'admission':
            break;
        case 'death':
            await updateDeathPatientList();
            break;
        case 'search':
            // Ensure patients are loaded and search UI initialized
            await loadPatientsFromDB();
            initSearch();
            break;
    }
}

// Dashboard Updates
async function updateDashboard() {
    const stats = await calculateStats();
    
    document.getElementById('totalAdmissions').textContent = stats.totalAdmissions;
    document.getElementById('admissionsLast28').textContent = stats.admissionsLast28;
    document.getElementById('totalDeaths').textContent = stats.totalDeaths;
    document.getElementById('pendingCommitments').textContent = stats.pendingCommitments;
    
    updatePendingList();
    updateRecentAdmissions();
}

function updatePendingList() {
    const pendingList = document.getElementById('pendingList');
    
    // Load pending records from localStorage
    const storedPending = localStorage.getItem('pendingRecords');
    if (storedPending) {
        window.appState.pendingRecords = JSON.parse(storedPending);
    }
    
    // Combine database pending and localStorage pending
    const dbPending = window.appState.patients.filter(p => 
        !p.is_admission_committed || (p.status === 'deceased' && !p.is_death_committed)
    );
    
    const allPending = [...window.appState.pendingRecords, ...dbPending];
    
    if (allPending.length === 0) {
        pendingList.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                <p>All records have been committed</p>
            </div>
        `;
    } else {
        const isAuthorized = window.appState.currentUser.role !== 'staff';
        
        pendingList.innerHTML = allPending.map((p, index) => {
            const recordType = p.type || (!p.is_admission_committed ? 'admission' : 'death');
            const date = p.admission_date || p.death_date || p.created_at;
            const name = p.name || p.patientName;
            
            return `
                <div class="pending-item">
                    <div class="pending-item-info">
                        <h4>${name}</h4>
                        <p>${recordType === 'admission' ? 'Admission' : 'Death'} • ${formatDate(date)}</p>
                    </div>
                    ${isAuthorized ? `<button class="btn btn-outline btn-sm" onclick="commitRecord(${index}, '${recordType}')">Commit</button>` : '<span class="status-badge" style="background: #fbbf24;">Pending</span>'}
                </div>
            `;
        }).join('');
    }
}

function updateRecentAdmissions() {
    const tbody = document.getElementById('recentAdmissionsTable');
    const recent = window.appState.patients.slice(-5).reverse();
    
    tbody.innerHTML = recent.map(p => `
        <tr>
            <td>${p.name}</td>
            <td>${p.age}</td>
            <td>${p.memo_number}</td>
            <td>${formatDate(p.admission_date)}</td>
            <td><span class="status-badge status-${p.status}">${p.status === 'admitted' ? 'Admitted' : 'Deceased'}</span></td>
        </tr>
    `).join('');
}

// Search page functions
function initSearch() {
    const input = document.getElementById('searchInput');
    const results = document.getElementById('searchResults');
    if (!input || !results) return;

    input.addEventListener('input', (e) => {
        const q = e.target.value.trim();
        searchPatients(q);
    });

    // initial load
    searchPatients('');
}

function searchPatients(query) {
    // load latest
    const storedPending = localStorage.getItem('pendingRecords');
    if (storedPending) window.appState.pendingRecords = JSON.parse(storedPending);

    const dbList = window.appState.patients || [];
    const combined = [...window.appState.pendingRecords, ...dbList];

    const q = (query || '').toLowerCase();
    const filtered = combined.filter(p => {
        const name = (p.name || p.patientName || '').toLowerCase();
        const memo = (p.memo_number || '').toLowerCase();
        const aadhar = (p.aadhar_number || '').toLowerCase();
        return q === '' || name.includes(q) || memo.includes(q) || aadhar.includes(q);
    });

    const results = document.getElementById('searchResults');
    if (!results) return;

    if (filtered.length === 0) {
        results.innerHTML = '<div class="empty-state"><p>No patients found</p></div>';
        return;
    }

    results.innerHTML = filtered.map(p => {
        const name = p.name || p.patientName || 'Unknown';
        const meta = p.memo_number ? `Memo: ${p.memo_number}` : '';
        const id = p.id || p.id; // keep id
        return `
            <div class="patient-item" data-id="${id}" onclick="showPatientDetails('${id}')">
                <h4>${name}</h4>
                <p>${meta}</p>
            </div>
        `;
    }).join('');
}

function showPatientDetails(id) {
    // reload pending
    const storedPending = localStorage.getItem('pendingRecords');
    if (storedPending) window.appState.pendingRecords = JSON.parse(storedPending);

    // Combine local pending records and all DB patients so we can show details for any patient
    const dbList = window.appState.patients || [];
    const combined = [...window.appState.pendingRecords, ...dbList];

    const record = combined.find(r => r.id === id);
    const details = document.getElementById('patientDetails');
    if (!details) return;

    if (!record) {
        details.innerHTML = '<div class="empty-state"><p>Patient not found</p></div>';
        return;
    }

    const name = record.name || record.patientName || 'Unknown';
    const age = record.age || '';
    const memo = record.memo_number || '';
    const aadhar = record.aadhar_number || '';
    const guardian = record.guardian_name || '';
    const admissionDate = record.admission_date || '';
    const deathDate = record.death_date || '';
    const photo = record.photo_url || null;

    const isPendingLocal = window.appState.pendingRecords.findIndex(p => p.id === id) >= 0;
    const isDbPending = (!!record && ((record.is_admission_committed === false) || (record.is_death_committed === false)));
    const isAuthorized = window.appState.currentUser && window.appState.currentUser.role !== 'staff';

    details.innerHTML = `
        <div class="patient-details">
            <div style="display:flex;gap:16px;align-items:center;">
                ${photo ? `<img src="${photo}" alt="photo">` : ''}
                <div>
                    <h3>${name}</h3>
                    <p class="muted">${memo}</p>
                </div>
            </div>
            <div class="card">
                <div class="detail-row"><strong>Age</strong><span>${age}</span></div>
                <div class="detail-row"><strong>Aadhar</strong><span>${aadhar}</span></div>
                <div class="detail-row"><strong>Guardian</strong><span>${guardian}</span></div>
                <div class="detail-row"><strong>Admission Date</strong><span>${formatDate(admissionDate)}</span></div>
                <div class="detail-row"><strong>Death Date</strong><span>${formatDate(deathDate)}</span></div>
            </div>
            <div>
                ${((isPendingLocal || isDbPending) ? (isAuthorized ? `<button class="btn btn-primary" onclick="commitPending('${id}', '${record.type === 'death' ? 'death' : 'admission'}')">Commit</button>` : `<span class="status-badge">Pending</span>`) : '')}
            </div>
        </div>
    `;
}

// helper to commit pending by id
async function commitPending(id, type) {
    // find index in combined pending array
    const storedPending = localStorage.getItem('pendingRecords');
    if (storedPending) window.appState.pendingRecords = JSON.parse(storedPending);
    const dbPending = window.appState.patients.filter(p => !p.is_admission_committed || (p.status === 'deceased' && !p.is_death_committed));
    const combined = [...window.appState.pendingRecords, ...dbPending];
    const index = combined.findIndex(r => r.id === id);
    if (index < 0) { showToast('Record not found', 'error'); return; }
    await commitRecord(index, type);
    // refresh UI
    searchPatients(document.getElementById('searchInput')?.value || '');
    document.getElementById('patientDetails').innerHTML = '<div class="empty-state"><p>Select a patient to view details</p></div>';
}

window.showPatientDetails = showPatientDetails;
window.commitPending = commitPending;

// Admission Form
function initAdmissionForm() {
    const form = document.getElementById('admissionForm');
    const photoInput = document.getElementById('patientPhoto');
    const fingerprintInput = document.getElementById('fingerprint');
    const photoPreview = document.getElementById('photoPreview');
    const fingerprintPreview = document.getElementById('fingerprintPreview');
    
    photoInput.addEventListener('change', (e) => {
        handleFilePreview(e.target, photoPreview);
    });
    
    fingerprintInput.addEventListener('change', (e) => {
        handleFilePreview(e.target, fingerprintPreview);
    });
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        let photoUrl = null;
        let fingerprintUrl = null;
        
        // Upload files if present
        if (photoInput.files[0]) {
            const fileName = `${Date.now()}_${photoInput.files[0].name}`;
            photoUrl = await uploadFile('patient-photos', fileName, photoInput.files[0]);
        }
        
        if (fingerprintInput.files[0]) {
            const fileName = `${Date.now()}_${fingerprintInput.files[0].name}`;
            fingerprintUrl = await uploadFile('patient-fingerprints', fileName, fingerprintInput.files[0]);
        }
        
        const newPatient = {
            id: generateId(),
            name: document.getElementById('patientName').value,
            age: parseInt(document.getElementById('patientAge').value),
            date_of_birth: document.getElementById('patientDOB').value,
            memo_number: document.getElementById('memoNumber').value,
            aadhar_number: document.getElementById('aadharNumber').value || null,
            guardian_name: document.getElementById('guardianName').value,
            admission_date: new Date().toISOString().split('T')[0],
            status: 'admitted',
            photo_url: photoUrl,
            fingerprint_url: fingerprintUrl,
            is_admission_committed: false,
            created_by: window.appState.currentUser.id,
            created_at: new Date().toISOString(),
            type: 'admission'
        };
        
        try {
            // All users add to pending records (not database yet)
            window.appState.pendingRecords.push(newPatient);
            localStorage.setItem('pendingRecords', JSON.stringify(window.appState.pendingRecords));
            showToast('Admission added - pending approval from Trustee/Founder', 'info');
            
            form.reset();
            photoPreview.innerHTML = '';
            fingerprintPreview.innerHTML = '';
            await switchPage('dashboard');
        } catch (error) {
            showToast('Failed to register patient', 'error');
        }
    });
}

function handleFilePreview(input, previewElement) {
    const file = input.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            previewElement.innerHTML = `
                <img src="${e.target.result}" alt="Preview">
                <p>${file.name}</p>
                <button type="button" class="btn btn-outline btn-sm" onclick="clearFileInput('${input.id}', '${previewElement.id}')">Remove</button>
            `;
        };
        reader.readAsDataURL(file);
    }
}

// Death Registration Page
function initDeathRegistration() {
    const searchInput = document.getElementById('deathPatientSearch');
    const form = document.getElementById('deathForm');
    
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            updateDeathPatientList(e.target.value);
        });
    }
    
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (window.appState.selectedPatient) {
                try {
                    const patient = window.appState.patients.find(p => p.id === window.appState.selectedPatient);
                    if (patient) {
                        const deathRecord = {
                            id: patient.id,
                            patientName: patient.name,
                            status: 'deceased',
                            death_date: document.getElementById('deathDate').value,
                            death_reason: document.getElementById('deathReason').value,
                            is_death_committed: false,
                            type: 'death',
                            updated_by: window.appState.currentUser.id
                        };
                        
                        // All users add to pending records (not database yet)
                        window.appState.pendingRecords.push(deathRecord);
                        localStorage.setItem('pendingRecords', JSON.stringify(window.appState.pendingRecords));
                        showToast(`Death registration for ${patient.name} - pending approval`, 'info');
                        
                        form.reset();
                        document.getElementById('deathFormCard').style.display = 'none';
                        window.appState.selectedPatient = null;
                        await updateDeathPatientList();
                    }
                } catch (error) {
                    console.error('Error registering death:', error);
                    showToast('Failed to register death', 'error');
                }
            } else {
                showToast('Please select a patient first', 'error');
            }
        });
    }
    
    updateDeathPatientList();
}

async function updateDeathPatientList(searchQuery = '') {
    await loadPatientsFromDB();
    const list = document.getElementById('deathPatientList');
    const admittedPatients = window.appState.patients.filter(p => 
        p.status === 'admitted' &&
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    
    if (admittedPatients.length === 0) {
        list.innerHTML = '<div class="empty-state"><p>No admitted patients found</p></div>';
    } else {
        list.innerHTML = admittedPatients.map(p => `
            <div class="patient-item ${window.appState.selectedPatient === p.id ? 'selected' : ''}" onclick="selectDeathPatient('${p.id}')">
                <h4>${p.name}</h4>
                <p>Age: ${p.age} • Memo: ${p.memo_number}</p>
            </div>
        `).join('');
    }
}

async function selectDeathPatient(patientId) {
    window.appState.selectedPatient = patientId;
    document.getElementById('deathFormCard').style.display = 'block';
    await updateDeathPatientList();
}

// Utility function for clearing file inputs
function clearFileInput(inputId, previewId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    
    if (input) {
        input.value = '';
    }
    if (preview) {
        preview.innerHTML = '';
    }
}

// Commit function for Trustee/Founder
async function commitRecord(index, type) {
    if (window.appState.currentUser.role === 'staff') {
        showToast('Only Trustees and Founders can commit records', 'error');
        return;
    }
    
    try {
        // Load pending records
        const storedPending = localStorage.getItem('pendingRecords');
        if (storedPending) {
            window.appState.pendingRecords = JSON.parse(storedPending);
        }
        
        const dbPending = window.appState.patients.filter(p => 
            !p.is_admission_committed || (p.status === 'deceased' && !p.is_death_committed)
        );
        
        const allPending = [...window.appState.pendingRecords, ...dbPending];
        const record = allPending[index];
        
        if (!record) {
            showToast('Record not found', 'error');
            return;
        }
        
        if (type === 'admission') {
            // Check if it's in localStorage (staff-created)
            if (index < window.appState.pendingRecords.length) {
                // Add to database: make a copy and remove temporary fields
                const payload = { ...record };
                delete payload.type;
                delete payload.id; // Let DB generate a proper UUID

                await addPatientToDB(payload);

                // Remove from pending
                window.appState.pendingRecords.splice(index, 1);
                localStorage.setItem('pendingRecords', JSON.stringify(window.appState.pendingRecords));
                showToast('Admission committed successfully!', 'success');
            } else {
                // Update existing database record to mark committed
                await updatePatientInDB(record.id, { is_admission_committed: true });
                showToast('Admission committed successfully!', 'success');
            }
            // Refresh patients from DB after changes
            await loadPatientsFromDB();
        } else if (type === 'death') {
            // Check if it's in localStorage
            const pendingIndex = window.appState.pendingRecords.findIndex(p => p.id === record.id && p.type === 'death');
            if (pendingIndex >= 0) {
                // Update patient in database
                await updatePatientInDB(record.id, {
                    status: 'deceased',
                    death_date: record.death_date,
                    death_reason: record.death_reason,
                    is_death_committed: true
                });
                // Remove from pending
                window.appState.pendingRecords.splice(pendingIndex, 1);
                localStorage.setItem('pendingRecords', JSON.stringify(window.appState.pendingRecords));
                showToast('Death registration committed successfully!', 'success');
            } else {
                // Update database record
                await updatePatientInDB(record.id, { is_death_committed: true });
                showToast('Death registration committed successfully!', 'success');
            }
        }
        
        // Refresh dashboard
        await updateDashboard();
    } catch (error) {
        console.error('Error committing record:', error);
        showToast('Failed to commit record', 'error');
    }
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initLogin();
    initNavigation();
    initAdmissionForm();
    initDeathRegistration();
    initSearch();
});

// Make functions globally accessible
window.selectDeathPatient = selectDeathPatient;
window.clearFileInput = clearFileInput;
window.commitRecord = commitRecord;

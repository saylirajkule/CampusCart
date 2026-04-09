// Supabase Initialization
const supabaseUrl = 'https://hrjoumxpjbjrdpgmjuan.supabase.co';
const supabaseKey = 'sb_publishable_gloeYSTe3u_J3XglZgEDCw_62b6itbi';
const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);

// State
let currentUser = localStorage.getItem('marketplace_user') || null;
let products = [];

// DOM Elements
const navLogin = document.getElementById('link-login');
const navLogout = document.getElementById('link-logout');
const navAdd = document.getElementById('link-add');
const navProducts = document.getElementById('link-products');
const navAbout = document.getElementById('link-about');
const userDisplay = document.getElementById('user-display');

const secAuth = document.getElementById('section-auth');
const secProducts = document.getElementById('section-products');
const secAdd = document.getElementById('section-add');
const secAbout = document.getElementById('section-about');

const formAuth = document.getElementById('form-auth');
const inputPrn = document.getElementById('input-prn');
const authError = document.getElementById('auth-error');

const formAdd = document.getElementById('form-add');
const inputImage = document.getElementById('prod-image');
const previewContainer = document.getElementById('image-preview');

const gridProducts = document.getElementById('grid-products');
const searchInput = document.getElementById('input-search');

let uploadedImages = [];

// OTP State
let currentOtp = null;
let pendingUser = null;

// Initialization
async function init() {
    updateNavigation();
    if (currentUser) {
        await fetchProductsFromDatabase();
        showSection('products');
    } else {
        showSection('auth');
    }
}

async function fetchProductsFromDatabase() {
    gridProducts.innerHTML = '<p style="text-align:center;width:100%;grid-column:1/-1;">Loading marketplace items from cloud...</p>';
    const { data, error } = await supabaseClient.from('products').select('*').order('id', { ascending: false });
    if (error) {
        console.error("Error fetching products:", error);
        gridProducts.innerHTML = '<p style="color:var(--error);grid-column:1/-1;">Error communicating with Supabase.</p>';
        return;
    }
    products = data || [];
    renderProducts(searchInput.value);
}

// Navigation Logic
function updateNavigation() {
    if (currentUser) {
        navLogin.style.display = 'none';
        navLogout.style.display = 'inline';
        navAdd.style.display = 'inline';
        navProducts.style.display = 'inline';
        userDisplay.textContent = currentUser;
    } else {
        navLogin.style.display = 'inline';
        navLogout.style.display = 'none';
        navAdd.style.display = 'none';
        navProducts.style.display = 'none';
    }
}

function showSection(sectionId) {
    if (!currentUser && sectionId !== 'auth' && sectionId !== 'about') {
        alert("Please login to access this page.");
        sectionId = 'auth';
    }

    [secAuth, secProducts, secAdd, secAbout].forEach(sec => sec.style.display = 'none');
    [navLogin, navAdd, navProducts, navAbout].forEach(nav => nav.classList.remove('active'));

    if (sectionId === 'auth') {
        secAuth.style.display = 'block';
        if (!currentUser) navLogin.classList.add('active');
    } else if (sectionId === 'products') {
        secProducts.style.display = 'block';
        navProducts.classList.add('active');
        renderProducts();
    } else if (sectionId === 'add') {
        secAdd.style.display = 'block';
        navAdd.classList.add('active');
    } else if (sectionId === 'about') {
        secAbout.style.display = 'block';
        navAbout.classList.add('active');
    }
}

// Event Listeners for Nav
navProducts.addEventListener('click', () => showSection('products'));
navAdd.addEventListener('click', () => showSection('add'));
navLogin.addEventListener('click', () => showSection('auth'));
navAbout.addEventListener('click', () => showSection('about'));
navLogout.addEventListener('click', () => {
    currentUser = null;
    localStorage.removeItem('marketplace_user');
    updateNavigation();
    showSection('auth');
});

// Auth Toggle Logic
let isLoginMode = true;
const authToggleLink = document.getElementById('auth-toggle-link');
const authToggleText = document.getElementById('auth-toggle-text');
const registerFields = document.getElementById('register-fields');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const btnAuthSubmit = document.getElementById('btn-auth-submit');

authToggleLink.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    authError.textContent = '';
    
    // Safety check if they abort OTP
    if(typeof resetAuthUI === 'function') resetAuthUI();
    currentOtp = null;
    pendingUser = null;
    
    if (isLoginMode) {
        authTitle.innerText = "Login";
        authSubtitle.innerText = "Welcome back! Please enter your PRN to login.";
        registerFields.style.display = 'none';
        btnAuthSubmit.innerText = "Login";
        authToggleText.innerText = "Don't have an account?";
        authToggleLink.innerText = "Create Account";
        
        document.getElementById('input-name').required = false;
        document.getElementById('input-email').required = false;
        document.getElementById('input-college').required = false;
        document.getElementById('input-year').required = false;
    } else {
        authTitle.innerText = "Create Account";
        authSubtitle.innerText = "Join the marketplace and start trading with peers.";
        registerFields.style.display = 'block';
        btnAuthSubmit.innerText = "Sign Up";
        authToggleText.innerText = "Already have an account?";
        authToggleLink.innerText = "Login Instead";
        
        document.getElementById('input-name').required = true;
        document.getElementById('input-email').required = true;
        document.getElementById('input-college').required = true;
        document.getElementById('input-year').required = true;
    }
});

// Authentication
formAuth.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // STEP 2: OTP Verification Mode
    if (currentOtp) {
        const enteredOtp = document.getElementById('input-otp').value.trim();
        if (enteredOtp !== currentOtp) {
            authError.textContent = "Invalid verification code. Please try again.";
            return;
        }

        // OTP Match! Log them in.
        currentUser = pendingUser.prn;
        localStorage.setItem('marketplace_user', currentUser);
        
        // Reset Form UI silently
        resetAuthUI();
        document.getElementById('input-prn').value = '';
        document.getElementById('input-otp').value = '';
        
        updateNavigation();
        await fetchProductsFromDatabase();
        showSection('products');
        return;
    }

    // STEP 1: Identification Mode
    const prn = document.getElementById('input-prn').value.trim();
    
    if (!/^\d{8,}$/.test(prn)) {
        authError.textContent = "PRN must be at least 8 numeric digits.";
        return;
    }

    authError.textContent = "Authenticating with Supabase...";

    if (isLoginMode) {
        const { data: existingUser, error } = await supabaseClient.from('users').select('*').eq('prn', prn).single();
        if (error || !existingUser) {
            authError.textContent = "Account not found. Please click 'Create Account' below to sign up.";
            return;
        }

        // GENERATE OTP and Show Verification UI
        pendingUser = existingUser;
        currentOtp = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit random number
        
        // Hide PRN form, show OTP form
        document.getElementById('group-prn').style.display = 'none';
        document.getElementById('btn-auth-submit').style.display = 'none';
        document.getElementById('auth-footer').style.display = 'none';
        
        document.getElementById('otp-fields').style.display = 'block';
        document.getElementById('btn-otp-submit').style.display = 'block';
        
        const instructions = document.getElementById('otp-instructions');
        if(instructions) instructions.innerHTML = `Enter the 6-digit code sent to <strong>${existingUser.email}</strong>`;
        authError.textContent = '';

        // Simulate sending email
        setTimeout(() => {
            alert(`[SIMULATED EMAIL TO ${existingUser.email}]\n\nCampusCart Verification Code: ${currentOtp}`);
            document.getElementById('input-otp').focus();
        }, 500);

    } else {
        // Check if exists first
        const { data: existingCheck } = await supabaseClient.from('users').select('*').eq('prn', prn).single();
        if (existingCheck) {
            authError.textContent = "Account with this PRN already exists. Please login.";
            return;
        }

        const name = document.getElementById('input-name').value.trim();
        const email = document.getElementById('input-email').value.trim();
        const college = document.getElementById('input-college').value.trim();
        const year = document.getElementById('input-year').value;
        
        const { error } = await supabaseClient.from('users').insert({ prn, name, email, college, year });
        
        if (error) {
            authError.textContent = "Error creating account: " + error.message;
            return;
        }
        
        currentUser = prn;
        localStorage.setItem('marketplace_user', currentUser);
        
        formAuth.reset();
        authError.textContent = '';
        updateNavigation();
        await fetchProductsFromDatabase();
        showSection('products');
    }
});

// UI Helper for OTP
function resetAuthUI() {
    const prnGroup = document.getElementById('group-prn');
    const authBtn = document.getElementById('btn-auth-submit');
    const footer = document.getElementById('auth-footer');
    const otpFields = document.getElementById('otp-fields');
    const otpBtn = document.getElementById('btn-otp-submit');
    
    if(prnGroup) prnGroup.style.display = 'block';
    if(authBtn) authBtn.style.display = 'block';
    if(footer) footer.style.display = 'block';
    if(otpFields) otpFields.style.display = 'none';
    if(otpBtn) otpBtn.style.display = 'none';
    authError.textContent = '';
}

// Cancel OTP
const btnOtpBack = document.getElementById('btn-otp-back');
if(btnOtpBack) {
    btnOtpBack.addEventListener('click', () => {
        resetAuthUI();
        currentOtp = null;
        pendingUser = null;
    });
}

// Image Preview
inputImage.addEventListener('change', function(e) {
    uploadedImages = [];
    previewContainer.innerHTML = '';
    const files = Array.from(e.target.files);
    
    if (files.length > 0) {
        previewContainer.style.display = 'flex';
        files.forEach(file => {
            const reader = new FileReader();
            reader.onload = function(event) {
                uploadedImages.push(event.target.result);
                const img = document.createElement('img');
                img.src = event.target.result;
                previewContainer.appendChild(img);
            };
            reader.readAsDataURL(file);
        });
    } else {
        previewContainer.style.display = 'none';
    }
});

// Add Product
formAdd.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) {
        alert("Please login first to list a product.");
        showSection('auth');
        return;
    }

    if (uploadedImages.length === 0) {
        alert("Please upload at least one image.");
        return;
    }

    const name = document.getElementById('prod-name').value;
    const desc = document.getElementById('prod-desc').value;
    const category = document.getElementById('prod-category').value;
    const price = parseFloat(document.getElementById('prod-price').value);
    const age = document.getElementById('prod-age').value;
    const contactNumber = document.getElementById('prod-contact').value;
    
    // new fields
    const listingType = document.querySelector('input[name="listing-type"]:checked').value;
    const paymentModes = Array.from(document.querySelectorAll('input[name="payment-mode"]:checked')).map(cb => cb.value);

    // require at least one payment mode
    if (paymentModes.length === 0) {
        alert("Please select at least one accepted payment mode.");
        return;
    }

    const newProduct = {
        name,
        description: desc,
        category,
        price,
        age,
        contactNumber,
        listingType,
        paymentModes,
        images: [...uploadedImages],
        sellerPrn: currentUser
    };

    const { error } = await supabaseClient.from('products').insert([newProduct]);
    if (error) {
        alert("Failed to submit listing: " + error.message);
        return;
    }

    formAdd.reset();
    previewContainer.style.display = 'none';
    previewContainer.innerHTML = '';
    uploadedImages = [];
    
    alert('Product added successfully to public cloud!');
    await fetchProductsFromDatabase();
    showSection('products');
});

let currentCategoryFilter = 'All';

// Search functionality
searchInput.addEventListener('input', (e) => {
    renderProducts(e.target.value);
});

// Category filtering
document.querySelectorAll('.btn-filter').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.btn-filter').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentCategoryFilter = e.target.getAttribute('data-category');
        renderProducts(searchInput.value);
    });
});

// Render Products
function renderProducts(query = '') {
    gridProducts.innerHTML = '';
    
    const filtered = products.filter(p => {
        const matchesQuery = p.name.toLowerCase().includes(query.toLowerCase()) || p.description.toLowerCase().includes(query.toLowerCase());
        const matchesCategory = currentCategoryFilter === 'All' || p.category === currentCategoryFilter;
        return matchesQuery && matchesCategory;
    });

    if (filtered.length === 0) {
        gridProducts.innerHTML = '<p style="color: var(--text-muted); grid-column: 1/-1;">No products found.</p>';
        return;
    }

    // Show newest first
    const displayProducts = [...filtered].reverse();

    displayProducts.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';
        const mainImage = (product.images && product.images.length > 0) ? product.images[0] : product.image;
        const badgeColor = product.listingType === 'Lend' ? '#10b981' : 'var(--primary)';
        const listingText = product.listingType ? product.listingType.toUpperCase() : 'SALE';
        
        card.innerHTML = `
            <a href="product.html?id=${product.id}" onclick="return checkLogin(event)" style="text-decoration: none; color: inherit; display: flex; flex-direction: column; flex-grow: 1;">
                <div style="position:relative;">
                    <span style="position:absolute; top:8px; right:8px; background:${badgeColor}; color:white; padding:4px 8px; border-radius:4px; font-size:0.8rem; font-weight:bold; z-index:10;">FOR ${listingText}</span>
                    <img src="${mainImage}" alt="${escapeHtml(product.name)}" onerror="this.src='https://via.placeholder.com/400x200?text=No+Image'">
                </div>
                <div class="product-info">
                    <div class="product-title">${escapeHtml(product.name)}</div>
                    <div class="product-price">₹${product.price}</div>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: auto;">Click to view details</p>
                </div>
            </a>
        `;
        gridProducts.appendChild(card);
    });
}

// Product Details Logic
window.checkLogin = function(e) {
    if (!currentUser) {
        e.preventDefault();
        alert("Please login to view details.");
        showSection('auth');
        return false;
    }
    return true;
};

// Contact Seller Logic
window.contactSeller = function(sellerPrn) {
    if (!currentUser) {
        alert("Please login to contact the seller.");
        showSection('auth');
        return;
    }
    
    if (currentUser === sellerPrn) {
        alert("This is your own listing.");
        return;
    }

    alert(`Connecting you to seller PRN: ${sellerPrn}...\n\n(In a full app, this would open a chat or send a notification)`);
}

// Utility to prevent XSS
function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

// Run init on load
init();

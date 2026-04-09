let currentProductImages = [];

async function initProductView() {
    const params = new URLSearchParams(window.location.search);
    const productId = params.get('id');
    const container = document.getElementById('product-view');

    if (!productId || !container) {
        if (container) showError(container);
        return;
    }

    // Retrieve product from Supabase Cloud
    const supabaseUrl = 'https://hrjoumxpjbjrdpgmjuan.supabase.co';
    const supabaseKey = 'sb_publishable_gloeYSTe3u_J3XglZgEDCw_62b6itbi';
    const supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
    
    // We used string representation of UUID or int for ID.
    const { data: product, error } = await supabaseClient.from('products').select('*').eq('id', productId).single();

    if (error || !product) {
        showError(container);
        return;
    }

    const images = (product.images && product.images.length > 0) ? product.images : [product.image];
    currentProductImages = images;
    
    // Build Gallery HTML
    let galleryHTML = `<div class="product-gallery">
        <img src="${images[0]}" class="main-image" id="detail-main-img" onerror="this.src='https://via.placeholder.com/400x400?text=No+Image'">`;
    
    if (images.length > 1) {
        galleryHTML += `<div class="modal-thumbnails" id="detail-thumbnails" style="justify-content: flex-start; margin-top:0.5rem;">`;
        images.forEach((img, idx) => {
            galleryHTML += `<img src="${img}" class="${idx === 0 ? 'active' : ''}" onclick="changeMainImage(${idx}, this)" onerror="this.src='https://via.placeholder.com/60x60?text=x'">`;
        });
        galleryHTML += `</div>`;
    }
    galleryHTML += `</div>`;

    // Build Info HTML
    
    // Attempt Date formatting since ID is a timestamp
    let postedDate = "Recently";
    if (product.id > 10000) { 
        postedDate = new Date(Number(product.id)).toLocaleDateString();
    }
    
    const infoHTML = `
        <div class="product-info-panel">
            <div class="product-top">
                <h1>${escapeHtml(product.name)}</h1>
                <div class="price">₹${product.price}</div>
            </div>
            
            <div class="tabs-container">
                <div class="tab-headers">
                    <button class="tab-btn active" onclick="switchTab('tab-desc', this)">Description</button>
                    <button class="tab-btn" onclick="switchTab('tab-specs', this)">Specifications</button>
                    <button class="tab-btn" onclick="switchTab('tab-seller', this)">Seller Info</button>
                </div>
                
                <div id="tab-desc" class="tab-content active">
                    ${escapeHtml(product.description)}
                </div>
                
                <div id="tab-specs" class="tab-content">
                    <p><strong>Category:</strong> <br>${escapeHtml(product.category || 'Other')}</p><br>
                    <p><strong>Listing Type:</strong> <br>For ${escapeHtml(product.listingType || 'Sale')}</p><br>
                    <p><strong>Accepted Payments:</strong> <br>${escapeHtml((product.paymentModes || []).join(', ') || 'Contact Seller')}</p><br>
                    <p><strong>Condition / Age:</strong> <br>${escapeHtml(product.age || 'Not specified')}</p><br>
                    <p><strong>Date Posted:</strong> <br>${postedDate}</p><br>
                    <p><strong>Item ID:</strong> <br>#${product.id}</p>
                </div>
                
                <div id="tab-seller" class="tab-content">
                    <p><strong>Seller PRN:</strong> <br>${escapeHtml(product.sellerPrn)}</p><br>
                    <p><strong>Contact Number:</strong> <br>${escapeHtml(product.contactNumber || 'Not provided')}</p>
                </div>
            </div>
            
            <div id="buy-action-container" style="margin-top:auto; display:flex; flex-direction:column; gap:0.5rem;">
                <button class="btn btn-primary" onclick="initiateContact('${product.sellerPrn}')" id="btn-initial-contact" style="padding: 1rem; font-size:1.1rem;">
                    Contact to ${product.listingType === 'Lend' ? 'Rent/Borrow' : 'Buy'}
                </button>
                <div id="payment-options-panel" style="display:none; padding:1.5rem; border:1px solid var(--border); border-radius:8px; background:var(--card-bg); animation: fadeIn 0.3s ease-in-out;">
                    <p style="margin-bottom:1rem; font-weight:bold; font-size:1.1rem; border-bottom: 2px solid var(--border); padding-bottom: 0.5rem;">Select Payment Method</p>
                    <div style="display:flex; flex-direction:column; gap:0.75rem;" id="payment-buttons-container">
                        ${(product.paymentModes || ['Cash']).map(mode => 
                            `<button class="btn" style="border:1px solid var(--primary); background:transparent; color:var(--text-main); font-weight:bold; transition: background 0.3s;" onmouseover="this.style.background='rgba(59,130,246,0.1)'" onmouseout="this.style.background='transparent'" onclick="processPayment('${product.sellerPrn}', '${mode}')">Proceed with ${mode}</button>`
                        ).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    container.innerHTML = galleryHTML + infoHTML;
}

initProductView();

window.switchTab = function(tabId, btnElement) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById(tabId).classList.add('active');
    btnElement.classList.add('active');
};

function showError(container) {
    container.innerHTML = `
        <div style="text-align:center; width:100%; padding: 2rem;">
            <h2>Product not found.</h2>
            <p style="margin: 1rem 0;">The item you are looking for does not exist or has been removed.</p>
            <a href="index.html" class="btn btn-primary" style="display:inline-block; width:auto;">Go Back to Marketplace</a>
        </div>
    `;
}

window.changeMainImage = function(index, thumbnailElement) {
    document.getElementById('detail-main-img').src = currentProductImages[index];
    const thumbs = document.getElementById('detail-thumbnails').children;
    for(let i=0; i<thumbs.length; i++) {
        thumbs[i].classList.remove('active');
    }
    thumbnailElement.classList.add('active');
};

window.initiateContact = function(sellerPrn) {
    // Verify login before showing payment options
    const currentUser = localStorage.getItem('marketplace_user');
    if (!currentUser) {
        alert("Please login from the main page to contact the seller.");
        window.location.href = 'index.html';
        return;
    }
    
    if (currentUser === sellerPrn) {
        alert("This is your own listing.");
        return;
    }
    
    // Hide contact button and reveal the payment options panel
    document.getElementById('btn-initial-contact').style.display = 'none';
    document.getElementById('payment-options-panel').style.display = 'block';
};

window.processPayment = function(sellerPrn, mode) {
    alert(`Transaction processing sequence initiated...\n\nYou have chosen to pay via ${mode}.\nConnecting you to seller PRN: ${sellerPrn} to finalize transfer!`);
};

function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return String(unsafe)
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

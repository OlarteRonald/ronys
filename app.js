// Supabase Configuration
const SUPABASE_URL = 'https://xbqrndnzmrrgugswkzxw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_o7w4p1K5L7x69rLAWPkzYQ_sGows-X3';
if (typeof supabase === 'undefined') {
    alert("Error: La librería de Supabase no se cargó correctamente. Por favor, revisa tu conexión a internet o el enlace del script en el HTML.");
}

const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// State
let products = [];
let categories = [];
let cart = []; 
let currentUser = null;
let currentCommentIndex = 0;
let commentAutoInterval = null;
let userChannel = null;
const statusSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

// UI Elements
const menuGrid = document.getElementById('menuGrid');
const categoryBtns = document.querySelectorAll('.category-btn');
const loginModal = document.getElementById('loginModal');
const loginBtn = document.getElementById('loginHeaderBtn');
const closeModal = document.getElementById('closeModal');
const cartCount = document.querySelector('.cart-count');
const cartDrawer = document.getElementById('cartDrawer');
const cartToggle = document.getElementById('cartToggle');
const closeCart = document.getElementById('closeCart');
const cartItemsList = document.getElementById('cartItemsList');
const cartSubtotal = document.getElementById('cartSubtotal');
const cartTotalValue = document.getElementById('cartTotalValue');
const checkoutBtn = document.getElementById('checkoutBtn');

// Profile Elements
const profileModal = document.getElementById('profileModal');
const closeProfileModal = document.getElementById('closeProfileModal');
const profileTabs = document.querySelectorAll('.profile-tab');
const tabPanes = document.querySelectorAll('.tab-pane');

async function fetchProducts() {
    try {
        console.log("Cargando datos del menú...");
        
        // Fetch categories first
        const { data: catData, error: catError } = await _supabase
            .from('categories')
            .select('*');
        
        if (catError) throw catError;
        categories = catData || [];
        console.log("Categorías cargadas:", categories.length);

        // Fetch products
        const { data: prodData, error: prodError } = await _supabase
            .from('products')
            .select('*')
            .eq('active', true);
        
        if (prodError) throw prodError;
        console.log("Productos crudos cargados:", prodData?.length);

        // Map categories to products manually and add detailed descriptions
        products = (prodData || []).map(p => {
            const cat = categories.find(c => c.id === p.category_id);
            
            // Define detailed descriptions based on product names
            let detailedDescription = p.description;
            const name = p.name.toLowerCase();

            if (name.includes('especial')) {
                detailedDescription = "Carne Angus (200gr.), tocineta crujiente, queso cheddar fundido, huevo frito, cebolla caramelizada, lechuga, tomate y salsa de la casa.";
            } else if (name.includes('rony') || name.includes('casa')) {
                detailedDescription = "Carne artesanal (180gr.), queso doble crema, aros de cebolla, lechuga fresca, tomate y nuestra salsa especial Rony's.";
            } else if (name.includes('hamburguesa')) {
                detailedDescription = "Carne de res (150gr.), queso, lechuga, tomate, cebolla blanca y salsas tradicionales.";
            } else if (name.includes('perro')) {
                detailedDescription = "Salchicha premium, queso costeño rallado, ripio de papa, cebolla picada, y variedad de salsas. Peso aprox: 250gr.";
            } else if (name.includes('salchipapa')) {
                detailedDescription = "Papa a la francesa (250gr.), salchicha picada, queso fundido, ripio de papa y salsas. Peso total: 450gr.";
            } else if (name.includes('nugget')) {
                detailedDescription = "6 piezas de pechuga de pollo apanada (180gr.), acompañadas de papas fritas y salsa miel mostaza.";
            } else if (name.includes('combo')) {
                detailedDescription = "Elige tu plato favorito acompañado de papas fritas (150gr.) y gaseosa 350ml.";
            } else if (name.includes('té') || name.includes('tea')) {
                detailedDescription = "Vaso de Té helado (400ml) refrescante, perfecto para acompañar tus comidas.";
            } else if (name.includes('agua')) {
                detailedDescription = "Botella de Agua mineral (500ml) perfectamente fría.";
            } else if (name.includes('gaseosa') || name.includes('bebida')) {
                detailedDescription = "Refrescante bebida de 350ml (Coca-Cola, Postobón o similares).";
            }

            return {
                ...p,
                description: detailedDescription || p.description || "Deliciosa preparación con ingredientes seleccionados de primera calidad.",
                categories: cat || { name: 'General', slug: 'all' }
            };
        });

        console.log("Productos finales listos:", products.length);

        console.log("Productos procesados con categorías:", products.length);
        renderMenu();
    } catch (err) {
        console.error('Error cargando menú:', err);
        if (menuGrid) {
            menuGrid.innerHTML = `
                <div style="grid-column: 1/-1; text-align: center; padding: 3rem;">
                    <p style="color: var(--primary-red); font-weight: bold; font-size: 1.2rem;">No pudimos cargar los productos.</p>
                    <p style="color: #666; margin-top: 0.5rem;">Error: ${err.message}</p>
                    <button onclick="fetchProducts()" class="btn btn-outline" style="margin-top: 1rem;">Reintentar</button>
                </div>
            `;
        }
    }
}

function renderMenu(categorySlug = 'all') {
    if (!menuGrid) return;
    menuGrid.innerHTML = '';
    
    console.log("Renderizando menú para:", categorySlug);
    
    const filteredProducts = categorySlug === 'all' 
        ? products 
        : products.filter(p => p.categories && p.categories.slug === categorySlug);

    if (filteredProducts.length === 0) {
        menuGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; padding: 3rem; color: #888;">No hay productos en esta categoría por el momento.</p>';
        return;
    }

    filteredProducts.forEach(product => {
        const imageUrl = product.image_url.includes('?') 
            ? product.image_url 
            : `${product.image_url}?auto=format&fit=crop&w=800&q=80`;
            
        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <div class="product-image" style="background-image: url('${imageUrl}')"></div>
            <div class="product-info">
                <h3>${product.name}</h3>
                <p class="product-description">${product.description || 'Deliciosa preparación con los mejores ingredientes de la casa.'}</p>
                <div class="product-price">$${Number(product.price).toLocaleString('es-CO')}</div>
                <button class="add-btn" onclick="addToCart('${product.id}')">Agregar al Carrito</button>
            </div>
        `;
        menuGrid.appendChild(card);
    });
}

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    const cartItem = cart.find(item => item.id === productId);

    if (cartItem) {
        if (cartItem.quantity >= 5) {
            alert('El límite máximo por producto es de 5 unidades.');
            return;
        }
        cartItem.quantity += 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image_url,
            quantity: 1
        });
    }

    updateUI();
    
    // Feedback
    const btn = event.target;
    const originalText = btn.innerText;
    btn.innerText = '¡Agregado!';
    btn.style.backgroundColor = '#2ecc71';
    setTimeout(() => {
        btn.innerText = originalText;
        btn.style.backgroundColor = 'var(--primary-yellow)';
    }, 1000);
}

function addPromoToCart() {
    let product = products.find(p => p.name.toLowerCase().includes('combo super perro'));
    
    if (!product) {
        console.warn("Promoción no encontrada en la base de datos.");
        alert("Para procesar esta promoción, asegúrate de haber creado el producto 'Combo Super Perro' en tu panel de administración.");
        return;
    }

    const cartItem = cart.find(item => item.id === product.id);

    if (cartItem) {
        if (cartItem.quantity >= 5) {
            alert('El límite máximo por producto es de 5 unidades.');
            return;
        }
        cartItem.quantity += 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image_url,
            quantity: 1
        });
    }

    updateUI();
    
    // Feedback
    const btn = event.target;
    const originalText = btn.innerText;
    btn.innerText = '¡Agregado!';
    btn.style.backgroundColor = '#2ecc71';
    setTimeout(() => {
        btn.innerText = originalText;
        btn.style.backgroundColor = '';
    }, 1500);
}

function changeQuantity(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;

    if (delta > 0 && item.quantity >= 5) {
        alert('El límite máximo por producto es de 5 unidades.');
        return;
    }

    item.quantity += delta;
    if (item.quantity <= 0) {
        removeFromCart(productId);
    } else {
        updateUI();
    }
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    updateUI();
}

function updateUI() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartCount) cartCount.innerText = totalItems;
    localStorage.setItem('ronys_cart', JSON.stringify(cart));
    renderCart();
}

function loadCart() {
    const savedCart = localStorage.getItem('ronys_cart');
    if (savedCart) {
        try {
            cart = JSON.parse(savedCart);
            updateUI();
        } catch (err) {
            console.error("Error al cargar carrito:", err);
            cart = [];
        }
    }
}

function renderCart() {
    if (!cartItemsList) return;
    cartItemsList.innerHTML = '';
    let total = 0;
    
    if (cart.length === 0) {
        cartItemsList.innerHTML = '<p style="text-align:center; padding: 2rem; color: #888;">Tu carrito está vacío.</p>';
    } else {
        cart.forEach((item) => {
            const itemTotal = Number(item.price) * item.quantity;
            total += itemTotal;
            
            const div = document.createElement('div');
            div.className = 'cart-item';
            div.innerHTML = `
                <img src="${item.image}" class="cart-item-img">
                <div class="cart-item-info">
                    <h4>${item.name}</h4>
                    <p class="cart-item-price">$${Number(item.price).toLocaleString()}</p>
                </div>
                <div class="quantity-controls">
                    <button class="qty-btn" onclick="changeQuantity('${item.id}', -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-btn" onclick="changeQuantity('${item.id}', 1)">+</button>
                </div>
                <i class="fas fa-trash" style="color:#E63946; cursor:pointer; margin-left: 0.5rem;" onclick="removeFromCart('${item.id}')"></i>
            `;
            cartItemsList.appendChild(div);
        });
    }
    
    if (cartSubtotal) cartSubtotal.innerText = `$${total.toLocaleString()}`;
    if (cartTotalValue) cartTotalValue.innerText = `$${total.toLocaleString()}`;
}

async function handleCheckout() {
    if (!currentUser) {
        alert('Debes iniciar sesión para realizar un pedido.');
        cartDrawer.classList.remove('active');
        loginModal.classList.add('active');
        return;
    }

    if (cart.length === 0) {
        alert('Tu carrito está vacío.');
        return;
    }

    const total = cart.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);
    
    document.getElementById('paymentAmount').innerText = `$${total.toLocaleString()}`;
    cartDrawer.classList.remove('active');
    document.getElementById('paymentModal').classList.add('active');

    // Load saved addresses for checkout
    await prepareCheckoutAddresses();
}

async function prepareCheckoutAddresses() {
    const section = document.getElementById('savedAddressesSection');
    const selector = document.getElementById('savedAddressSelector');
    const deliveryPhoneInput = document.getElementById('deliveryPhone');
    const deliveryAddrInput = document.getElementById('deliveryAddress');

    if (!section || !selector) return;

    try {
        const { data: addresses } = await _supabase
            .from('user_addresses')
            .select('*')
            .order('es_principal', { ascending: false });

        const { data: profile } = await _supabase
            .from('profiles')
            .select('phone')
            .eq('id', currentUser.id)
            .maybeSingle();

        if (profile && profile.phone) {
            deliveryPhoneInput.value = profile.phone;
        }

        selector.innerHTML = '<option value="">Selecciona una dirección guardada...</option>';
        if (addresses && addresses.length > 0) {
            section.style.display = 'block';
            addresses.forEach(addr => {
                const opt = document.createElement('option');
                opt.value = addr.direccion;
                opt.innerText = `${addr.nombre_direccion}: ${addr.direccion}`;
                if (addr.es_principal) {
                    opt.selected = true;
                    deliveryAddrInput.value = addr.direccion;
                }
                selector.appendChild(opt);
            });
        } else {
            section.style.display = 'none';
        }

        selector.onchange = (e) => {
            if (e.target.value) {
                deliveryAddrInput.value = e.target.value;
            }
        };

    } catch (err) {
        console.error("Error al preparar direcciones de pago:", err);
    }
}

function selectPayment(element) {
    document.querySelectorAll('.payment-opt').forEach(opt => opt.classList.remove('active'));
    element.classList.add('active');
    
    const cardDetails = document.getElementById('cardDetails');
    if (element.innerText.includes('PSE')) {
        cardDetails.style.display = 'none';
    } else {
        cardDetails.style.display = 'block';
    }
}

async function processPayment() {
    if (!currentUser) {
        alert('Por favor, inicia sesión para realizar tu pedido.');
        loginModal.classList.add('active');
        return;
    }

    const address = document.getElementById('deliveryAddress').value;
    const phone = document.getElementById('deliveryPhone').value;

    if (!address || !phone) {
        alert('Por favor, ingresa la dirección de entrega y un número de contacto.');
        return;
    }

    const btn = document.getElementById('confirmPaymentBtn');
    const originalText = btn.innerText;
    btn.innerText = 'Procesando...';
    btn.disabled = true;

    try {
        const { data: order, error: orderError } = await _supabase
            .from('pedidos')
            .insert({
                user_id: currentUser.id,
                total: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0),
                estado_pedido: 'Pedido recibido',
                direccion_envio: address,
                telefono: phone
            })
            .select()
            .single();

        if (orderError) throw orderError;

        const details = cart.map(item => ({
            pedido_id: order.id,
            producto_id: item.id,
            cantidad: item.quantity,
            precio: item.price
        }));

        const { error: detailsError } = await _supabase
            .from('detalle_pedidos')
            .insert(details);

        if (detailsError) throw detailsError;

        alert(`¡Pedido recibido con éxito! 🍔\nTu orden #${order.id.substring(0,8)} ha sido registrada y será enviada a: ${address}. Puedes seguir el estado en "Mis Pedidos".`);
        
        cart = [];
        updateUI();
        document.getElementById('paymentModal').classList.remove('active');
        document.getElementById('deliveryAddress').value = '';
        document.getElementById('deliveryPhone').value = '';
        
        openOrdersModal();

    } catch (err) {
        console.error("Error al procesar pedido:", err);
        alert('Hubo un problema al procesar tu pedido: ' + err.message);
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
}

// -- Authentication Logic --

async function signUpWithEmail() {
    const name = document.getElementById('authName').value;
    const phone = document.getElementById('authPhone').value;
    const email = document.getElementById('authEmail').value;
    const password = document.getElementById('authPassword').value;
    
    if (!name || !phone || !email || !password) return alert('Por favor, completa todos los campos (nombre, celular, correo y contraseña).');

    const { data, error } = await _supabase.auth.signUp({
        email,
        password,
        options: {
            data: { 
                full_name: name,
                phone: phone
            }
        }
    });

    if (error) alert('Error en registro: ' + error.message);
    else {
        alert('¡Registro exitoso! 🍔\n\nTe hemos enviado un mensaje de confirmación a tu correo electrónico. Por favor, revisa tu bandeja de entrada (y la carpeta de spam) para confirmar tu cuenta.');
        loginModal.classList.remove('active');
    }
}

async function signInWithEmail() {
    const email = document.getElementById('authEmail').value;
    const password = document.getElementById('authPassword').value;

    if (!email || !password) return alert('Ingresa tus credenciales.');

    const { data, error } = await _supabase.auth.signInWithPassword({ email, password });

    if (error) {
        if (error.message === 'Email not confirmed') {
            alert('📧 ¡Casi listo! Debes confirmar tu correo electrónico antes de entrar. Revisa tu bandeja de entrada (o carpeta de spam).');
        } else if (error.message === 'Invalid login credentials') {
            alert('❌ Correo o contraseña incorrectos. Verifica tus datos.');
        } else {
            alert('Error al iniciar sesión: ' + error.message);
        }
    } else {
        location.reload();
    }
}

async function checkUser() {
    try {
        const { data: { user }, error: userError } = await _supabase.auth.getUser();
        if (userError) throw userError;
        
        currentUser = user;
        console.log("Sesión activa:", user ? user.email : "Ninguna");
        
        const logoutBtn = document.getElementById('logoutBtn');
        const loginBtn = document.getElementById('loginHeaderBtn');
        const guestMsg = document.getElementById('guestCommentMsg');
        const commentForm = document.getElementById('commentForm');

        if (user) {
            if (loginBtn) {
                loginBtn.innerText = 'Mi Perfil';
                loginBtn.style.backgroundColor = 'var(--primary-yellow)';
                loginBtn.style.color = 'var(--soft-black)';
            }
            if (logoutBtn) logoutBtn.style.display = 'block';
            
            // Habilitar Comentarios
            if (guestMsg) guestMsg.style.display = 'none';
            if (commentForm) {
                commentForm.style.display = 'block';
                const name = user.user_metadata?.full_name || user.email.split('@')[0];
                const emailEl = document.getElementById('commentEmail');
                const nameDisplay = document.getElementById('userCommentName');
                const nameHidden = document.getElementById('commentUserNameHidden');
                const avatar = document.getElementById('userCommentAvatar');

                if (emailEl) emailEl.value = user.email;
                if (nameDisplay) nameDisplay.innerText = name;
                if (nameHidden) nameHidden.value = name;
                if (avatar) avatar.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=random`;
            }

            const { data: profile } = await _supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .maybeSingle(); 
            
            const userEmail = (user.email || "").toLowerCase().trim();
            const ADMIN_EMAIL = 'olartepalominoronald@gmail.com'.toLowerCase().trim();
            
            const isAdmin = (profile && profile.role === 'admin') || userEmail === ADMIN_EMAIL;
            
            if (isAdmin) {
                const navUl = document.querySelector('nav ul');
                if (navUl && !document.getElementById('adminNavLink')) {
                    const adminLi = document.createElement('li');
                    adminLi.id = 'adminNavLink';
                    adminLi.innerHTML = `<a href="admin.html" style="color:var(--primary-yellow); font-weight:bold; border:1px solid var(--primary-yellow); padding:5px 10px; border-radius:5px;"><i class="fas fa-crown"></i> PANEL ADMIN</a>`;
                    navUl.prepend(adminLi);
                }
            }
            
            setupUserRealtime();
        } else {
            if (loginBtn) {
                loginBtn.innerText = 'Iniciar Sesión';
                loginBtn.style.backgroundColor = 'var(--primary-red)';
                loginBtn.style.color = 'white';
            }
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (guestMsg) guestMsg.style.display = 'block';
            if (commentForm) commentForm.style.display = 'none';

            const adminLink = document.getElementById('adminNavLink');
            if (adminLink) adminLink.remove();
        }
    } catch (err) {
        console.error("Error en checkUser:", err);
    }
    updateUI();
}

async function handleLogout() {
    await _supabase.auth.signOut();
    location.reload();
}

// --- Profile & Orders Logic ---

async function openProfileModal(targetTab = 'info') {
    if (!currentUser) {
        alert('Por favor, inicia sesión para ver tu perfil.');
        loginModal.classList.add('active');
        return;
    }

    profileModal.classList.add('active');
    switchTab(targetTab);
    
    // Load data
    loadProfileData();
    loadAddresses();
    loadUserOrders();
}

function switchTab(tabId) {
    profileTabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
    tabPanes.forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
}

async function loadProfileData() {
    try {
        const { data: profile } = await _supabase
            .from('profiles')
            .select('*')
            .eq('id', currentUser.id)
            .maybeSingle();

        if (profile) {
            document.getElementById('profileNameDisplay').innerText = profile.name || 'Usuario';
            document.getElementById('editName').value = profile.name || '';
            document.getElementById('editEmail').value = currentUser.email || '';
            document.getElementById('editPhone').value = profile.phone || '';
            document.getElementById('profileAvatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'User')}&background=random&size=128`;
            document.getElementById('profileRoleBadge').innerText = profile.role === 'admin' ? 'Administrador' : 'Cliente';
        }
    } catch (err) {
        console.error("Error cargando perfil:", err);
    }
}

async function saveProfile() {
    const name = document.getElementById('editName').value;
    const phone = document.getElementById('editPhone').value;
    const btn = document.getElementById('saveProfileBtn');

    try {
        btn.innerText = 'Guardando...';
        btn.disabled = true;

        const { error } = await _supabase
            .from('profiles')
            .update({ name, phone })
            .eq('id', currentUser.id);

        if (error) throw error;

        alert('¡Perfil actualizado con éxito! 🍔');
        toggleEditMode(false);
        loadProfileData();
    } catch (err) {
        alert('Error al actualizar: ' + err.message);
    } finally {
        btn.innerText = 'Guardar Cambios';
        btn.disabled = false;
    }
}

function toggleEditMode(enable) {
    const inputs = ['editName', 'editPhone'];
    inputs.forEach(id => {
        const el = document.getElementById(id);
        el.readOnly = !enable;
        el.style.background = enable ? '#fff' : '#f5f5f5';
        el.style.borderColor = enable ? 'var(--primary-red)' : '#ddd';
    });

    document.getElementById('editToggleBtn').style.display = enable ? 'none' : 'block';
    document.getElementById('saveProfileBtn').style.display = enable ? 'block' : 'none';
}

async function loadAddresses() {
    const list = document.getElementById('addressList');
    if (!list) return;

    try {
        const { data: addresses, error } = await _supabase
            .from('user_addresses')
            .select('*')
            .order('es_principal', { ascending: false });

        if (error) throw error;

        list.innerHTML = '';
        if (!addresses || addresses.length === 0) {
            list.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #888; padding: 1rem;">No tienes direcciones guardadas.</p>';
        }

        addresses.forEach(addr => {
            const card = document.createElement('div');
            card.className = `address-card ${addr.es_principal ? 'principal' : ''}`;
            card.innerHTML = `
                <div class="address-info">
                    <h4>${addr.nombre_direccion} ${addr.es_principal ? '<small>(Principal)</small>' : ''}</h4>
                    <p>${addr.direccion}</p>
                </div>
                <div class="address-actions">
                    <button class="delete-addr" onclick="deleteAddress('${addr.id}')"><i class="fas fa-trash"></i> Eliminar</button>
                    ${!addr.es_principal ? `<button class="edit-addr" onclick="setPrincipalAddress('${addr.id}')"><i class="fas fa-star"></i> Principal</button>` : ''}
                </div>
            `;
            list.appendChild(card);
        });
    } catch (err) {
        console.error("Error cargando direcciones:", err);
    }
}

async function saveNewAddress() {
    const label = document.getElementById('addrLabel').value;
    const text = document.getElementById('addrText').value;

    if (!label || !text) return alert('Por favor, completa los campos.');

    try {
        const { error } = await _supabase
            .from('user_addresses')
            .insert({
                user_id: currentUser.id,
                nombre_direccion: label,
                direccion: text,
                es_principal: false
            });

        if (error) throw error;

        document.getElementById('addressForm').style.display = 'none';
        document.getElementById('addrLabel').value = '';
        document.getElementById('addrText').value = '';
        loadAddresses();
    } catch (err) {
        alert('Error: ' + err.message);
    }
}

async function deleteAddress(id) {
    if (!confirm('¿Eliminar esta dirección?')) return;
    await _supabase.from('user_addresses').delete().eq('id', id);
    loadAddresses();
}

async function setPrincipalAddress(id) {
    // Primero quitamos el principal a todas
    await _supabase.from('user_addresses').update({ es_principal: false }).eq('user_id', currentUser.id);
    // Luego ponemos la nueva principal
    await _supabase.from('user_addresses').update({ es_principal: true }).eq('id', id);
    loadAddresses();
}

async function loadUserOrders() {
    const list = document.getElementById('userOrdersList');
    if (!list) return;

    try {
        const { data: orders, error } = await _supabase
            .from('pedidos')
            .select('*')
            .eq('user_id', currentUser.id)
            .order('fecha_pedido', { ascending: false });

        if (error) throw error;

        list.innerHTML = '';
        
        // Track active order
        const activeOrder = orders.find(o => ['Pedido recibido', 'En preparación', 'En camino'].includes(o.estado_pedido));
        if (activeOrder) {
            trackActiveOrder(activeOrder);
        } else {
            document.getElementById('currentOrderSection').style.display = 'none';
        }

        if (!orders || orders.length === 0) {
            list.innerHTML = '<p style="text-align: center; color: #888; padding: 2rem;">Aún no has realizado pedidos.</p>';
            return;
        }

        orders.forEach(o => {
            const date = new Date(o.fecha_pedido).toLocaleDateString();
            const div = document.createElement('div');
            div.className = 'order-tracking-card';
            div.innerHTML = `
                <div class="order-tracking-header">
                    <span class="order-id">Orden #${o.id.substring(0,8)}</span>
                    <span class="order-status status-${getStatusClass(o.estado_pedido)}">${o.estado_pedido}</span>
                </div>
                <div style="font-size: 0.8rem; color: #888; margin-bottom: 0.5rem;"><i class="fas fa-calendar"></i> ${date}</div>
                <div class="order-total-mini">Total: $${Number(o.total).toLocaleString()}</div>
                <div style="margin-top: 1rem; display: flex; gap: 0.5rem;">
                    <button class="btn btn-primary" style="font-size: 0.75rem; padding: 0.4rem 1rem;" onclick="repeatOrder('${o.id}')">Repetir Pedido</button>
                </div>
            `;
            list.appendChild(div);
        });

        // Load Top Products
        const { data: topProds } = await _supabase
            .from('view_user_top_products')
            .select('*')
            .eq('user_id', currentUser.id)
            .limit(5);
        
        renderTopProducts(topProds);

    } catch (err) {
        console.error("Error cargando pedidos:", err);
    }
}

function getStatusClass(status) {
    if (status === 'Pedido recibido') return 'pending';
    if (status === 'En preparación') return 'processing';
    if (status === 'En camino') return 'processing';
    if (status === 'Entregado') return 'completed';
    if (status === 'Cancelado') return 'cancelled';
    return 'pending';
}

function trackActiveOrder(order) {
    const section = document.getElementById('currentOrderSection');
    const progress = document.getElementById('trackingProgress');
    const statusText = document.getElementById('activeOrderStatus');
    const estTime = document.getElementById('estTime');
    const labels = document.querySelectorAll('.progress-labels span');
    
    if (!section) return;

    section.style.display = 'block';
    statusText.innerText = order.estado_pedido;
    
    let percent = 25;
    let activeIndex = 0;
    if (order.estado_pedido === 'En preparación') { percent = 50; activeIndex = 1; }
    if (order.estado_pedido === 'En camino') { percent = 75; activeIndex = 2; }
    if (order.estado_pedido === 'Entregado') { percent = 100; activeIndex = 3; }
    
    progress.style.width = `${percent}%`;
    labels.forEach((l, idx) => l.classList.toggle('active', idx === activeIndex));
    
    // Logic for estimated time
    if (order.estado_pedido === 'Pedido recibido') estTime.innerText = '35-50 min';
    else if (order.estado_pedido === 'En preparación') estTime.innerText = '20-30 min';
    else if (order.estado_pedido === 'En camino') estTime.innerText = '5-15 min';
    else estTime.innerText = '¡Ya llegó!';
}

function renderTopProducts(products) {
    const list = document.getElementById('topProductsList');
    if (!list) return;
    list.innerHTML = '';
    
    if (!products || products.length === 0) {
        document.getElementById('topPurchasesSection').style.display = 'none';
        return;
    }

    products.forEach(p => {
        const div = document.createElement('div');
        div.className = 'mini-prod-card';
        div.innerHTML = `
            <img src="${p.image_url}" alt="${p.name}">
            <h5>${p.name}</h5>
            <button onclick="quickAdd('${p.name}')" style="border:none; background:var(--primary-yellow); padding: 2px 8px; border-radius: 5px; font-size: 0.6rem; cursor:pointer;">Pedir</button>
        `;
        list.appendChild(div);
    });
}

function quickAdd(productName) {
    const prod = products.find(p => p.name === productName);
    if (prod) {
        addToCart(prod.id);
        cartDrawer.classList.add('active');
    }
}

async function repeatOrder(orderId) {
    try {
        const { data: details, error } = await _supabase
            .from('detalle_pedidos')
            .select('*, products(*)')
            .eq('pedido_id', orderId);

        if (error) throw error;

        details.forEach(d => {
            const p = d.products;
            if (p) {
                for (let i = 0; i < d.cantidad; i++) {
                    const existingInCart = cart.find(c => c.id === p.id);
                    if (existingInCart) {
                        existingInCart.quantity += 1;
                    } else {
                        cart.push({
                            id: p.id,
                            name: p.name,
                            price: p.price,
                            image: p.image_url,
                            quantity: 1
                        });
                    }
                }
            }
        });

        updateUI();
        cartDrawer.classList.add('active');
        alert('Items del pedido anterior añadidos al carrito.');
    } catch (err) {
        alert('Error al repetir pedido: ' + err.message);
    }
}

async function handleCommentSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById('submitCommentBtn');
    const status = document.getElementById('commentStatus');
    const form = e.target;
    
    if (!currentUser) return alert('Debes iniciar sesión.');

    btn.disabled = true;
    btn.innerText = 'Enviando...';
    
    const userName = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
    const commentText = document.getElementById('commentText').value;
    const rating = document.getElementById('commentRating').value;
    const formData = new FormData(form);
    
    try {
        await fetch('https://formspree.io/f/mjgarjlv', {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'application/json' }
        });
        
        const { error: dbError } = await _supabase
            .from('comments')
            .insert({
                usuario_id: currentUser.id,
                usuario_nombre: userName,
                comentario: commentText,
                rating: parseInt(rating)
            });

        if (dbError) throw dbError;

        status.innerText = '¡Gracias! Tu comentario ha sido publicado.';
        status.style.color = '#2ecc71';
        form.reset();
        loadComments();
    } catch (err) {
        console.error("Comment error detailed:", err);
        status.innerText = 'Error al enviar: ' + (err.message || 'Problema de conexión');
        status.style.color = 'var(--primary-red)';
    } finally {
        btn.disabled = false;
        btn.innerText = 'Enviar Comentario';
    }
}

async function loadComments() {
    try {
        const { data: comments, error } = await _supabase
            .from('comments')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;
        renderComments(comments || []);
    } catch (err) {
        console.error("Error loading comments:", err);
    }
}

function renderComments(comments) {
    const list = document.getElementById('commentsList');
    if (!list) return;
    list.innerHTML = '';
    currentCommentIndex = 0; // Reset index on new load

    if (comments.length === 0) {
        list.innerHTML = '<p style="text-align:center; width:100%;">Aún no hay comentarios. ¡Sé el primero!</p>';
        return;
    }

    comments.forEach(c => {
        const div = document.createElement('div');
        div.className = 'comment-card';
        
        const date = new Date(c.created_at).toLocaleDateString();
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.usuario_nombre)}&background=random&color=fff&size=100`;
        
        div.innerHTML = `
            <div>
                <div class="comment-header">
                    <img src="${avatarUrl}" class="comment-avatar" alt="${c.usuario_nombre}">
                    <div class="comment-user-info">
                        <h4>${c.usuario_nombre}</h4>
                        <span class="comment-date"><i class="far fa-calendar-alt"></i> ${date}</span>
                    </div>
                </div>
                <p class="comment-text">"${c.comentario}"</p>
            </div>
            <div style="margin-top: 1rem; color: var(--primary-yellow); font-size: 0.8rem;">
                ${Array.from({length: 5}, (_, i) => `<i class="${i < (c.rating || 5) ? 'fas' : 'far'} fa-star"></i>`).join('')}
            </div>
        `;
        list.appendChild(div);
    });

    startCommentSlider(comments.length);
}

function startCommentSlider(total) {
    if (commentAutoInterval) clearInterval(commentAutoInterval);
    
    const prev = document.getElementById('prevComment');
    const next = document.getElementById('nextComment');
    const track = document.getElementById('commentsList');
    
    if (!track) return;

    const moveSlider = (direction) => {
        const cardWidth = track.querySelector('.comment-card')?.offsetWidth + 32 || 0; // width + gap (2rem = 32px)
        const visibleCards = window.innerWidth > 1024 ? 3 : (window.innerWidth > 768 ? 2 : 1);
        const maxIndex = Math.max(0, total - visibleCards);

        if (direction === 'next') {
            currentCommentIndex = currentCommentIndex >= maxIndex ? 0 : currentCommentIndex + 1;
        } else {
            currentCommentIndex = currentCommentIndex <= 0 ? maxIndex : currentCommentIndex - 1;
        }

        track.style.transform = `translateX(-${currentCommentIndex * cardWidth}px)`;
    };

    if (next) next.onclick = () => { moveSlider('next'); resetAutoSlide(); };
    if (prev) prev.onclick = () => { moveSlider('prev'); resetAutoSlide(); };

    const resetAutoSlide = () => {
        clearInterval(commentAutoInterval);
        commentAutoInterval = setInterval(() => moveSlider('next'), 3000);
    };

    if (total > 1) {
        commentAutoInterval = setInterval(() => moveSlider('next'), 3000);
    }
}

function setupUserRealtime() {
    if (!currentUser) return;
    
    // Clean up existing subscription if any
    if (userChannel) {
        _supabase.removeChannel(userChannel);
    }

    userChannel = _supabase.channel('user-orders');
    
    userChannel
        .on('postgres_changes', { 
            event: 'UPDATE', 
            schema: 'public', 
            table: 'pedidos', 
            filter: `user_id=eq.${currentUser.id}` 
        }, payload => {
            console.log('Cambio en estado de pedido detected:', payload);
            
            // Only notify if status actually changed
            if (payload.old && payload.new.estado_pedido === payload.old.estado_pedido) return;

            if (profileModal.classList.contains('active')) {
                loadUserOrders();
            }
            
            const newStatus = payload.new.estado_pedido;
            trackActiveOrder(payload.new);
            
            // Notification with sound and toast
            showOrderToast(payload.new.id.substring(0,6), newStatus);
            statusSound.play().catch(e => console.error("Error playing status sound:", e));
        })
        .subscribe((status) => {
            console.log("Status subscription status:", status);
        });
}

function showOrderToast(orderId, status) {
    const toast = document.getElementById('notificationToast');
    const title = document.getElementById('toastTitle');
    const msg = document.getElementById('toastMessage');
    
    if (!toast) return;

    title.innerText = `¡Pedido #${orderId} Actualizado!`;
    msg.innerText = `Tu orden ahora está: ${status}`;
    
    toast.classList.add('active');
    
    setTimeout(() => {
        closeToast();
    }, 6000);
}

function closeToast() {
    const toast = document.getElementById('notificationToast');
    if (toast) toast.classList.remove('active');
}

async function fetchMyOrders() {
    const list = document.getElementById('userOrdersList');
    if (!list) return;
    list.innerHTML = '<p style="text-align: center; color: #888; padding: 2rem;">Cargando tus pedidos...</p>';

    try {
        const { data: orders, error } = await _supabase
            .from('pedidos')
            .select(`
                *,
                detalle_pedidos (
                    cantidad,
                    products (name)
                )
            `)
            .eq('user_id', currentUser.id)
            .order('fecha_pedido', { ascending: false });

        if (error) throw error;

        if (!orders || orders.length === 0) {
            list.innerHTML = '<p style="text-align: center; padding: 2rem; color: #888;">No tienes pedidos registrados.</p>';
            return;
        }

        list.innerHTML = '';
        orders.forEach(o => {
            const card = document.createElement('div');
            card.className = 'order-tracking-card';
            
            const prodList = o.detalle_pedidos.map(d => `<li>${d.cantidad}x ${d.products?.name || 'Producto'}</li>`).join('');
            
            const statusClass = 
                o.estado_pedido === 'Entregado' ? 'status-completed' : 
                o.estado_pedido === 'Cancelado' ? 'status-cancelled' : 
                o.estado_pedido === 'En camino' ? 'status-processing' : 'status-pending';

            card.innerHTML = `
                <div class="order-tracking-header">
                    <span class="order-id">Orden #${o.id.substring(0,6)}</span>
                    <span class="order-status ${statusClass}">${o.estado_pedido}</span>
                </div>
                <div class="order-items-mini">
                    <ul style="padding-left: 1.2rem; margin: 0.5rem 0;">${prodList}</ul>
                </div>
                <div class="order-total-mini">Total: $${Number(o.total).toLocaleString()}</div>
                <small style="color: #999;">${new Date(o.fecha_pedido).toLocaleString()}</small>
            `;
            list.appendChild(card);
        });

    } catch (err) {
        console.error("Error cargando pedidos:", err);
        list.innerHTML = '<p style="color: red; text-align: center;">Error al cargar tus pedidos.</p>';
    }
}

function openOrdersModal() {
    const modal = document.getElementById('ordersModal');
    if (modal) {
        modal.classList.add('active');
        fetchMyOrders();
    }
}

// -- Event Listeners --

document.addEventListener('DOMContentLoaded', () => {
    fetchProducts();
    checkUser();
    loadComments();
    loadCart();

    // Profile Modal Events
    if (closeProfileModal) closeProfileModal.onclick = () => profileModal.classList.remove('active');
    
    if (profileTabs) {
        profileTabs.forEach(tab => {
            tab.onclick = () => switchTab(tab.dataset.tab);
        });
    }

    if (document.getElementById('editToggleBtn')) {
        document.getElementById('editToggleBtn').onclick = () => toggleEditMode(true);
    }

    if (document.getElementById('saveProfileBtn')) {
        document.getElementById('saveProfileBtn').onclick = saveProfile;
    }

    if (document.getElementById('addNewAddressBtn')) {
        document.getElementById('addNewAddressBtn').onclick = () => {
            document.getElementById('addressForm').style.display = 'block';
        };
    }

    if (document.getElementById('cancelAddressBtn')) {
        document.getElementById('cancelAddressBtn').onclick = () => {
            document.getElementById('addressForm').style.display = 'none';
        };
    }

    if (document.getElementById('saveAddressBtn')) {
        document.getElementById('saveAddressBtn').onclick = saveNewAddress;
    }

    // Replace login header btn for logged in user to open profile
    if (loginBtn) {
        loginBtn.onclick = () => {
            if (currentUser) openProfileModal();
            else loginModal.classList.add('active');
        };
    }

    if (document.getElementById('viewMyOrders')) {
        document.getElementById('viewMyOrders').onclick = () => openProfileModal('orders');
    }

    if (categoryBtns) {
        categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                categoryBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                renderMenu(btn.dataset.category);
            });
        });
    }

    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            if (currentUser) {
                alert('Perfil de ' + currentUser.email);
            } else {
                loginModal.classList.add('active');
            }
        });
    }

    if (closeModal) {
        closeModal.addEventListener('click', () => {
            loginModal.classList.remove('active');
        });
    }

    if (cartToggle) {
        cartToggle.addEventListener('click', () => {
            renderCart();
            cartDrawer.classList.add('active');
        });
    }

    if (closeCart) {
        closeCart.addEventListener('click', () => {
            cartDrawer.classList.remove('active');
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

    if (checkoutBtn) checkoutBtn.addEventListener('click', handleCheckout);

    const confirmPaymentBtn = document.getElementById('confirmPaymentBtn');
    if (confirmPaymentBtn) confirmPaymentBtn.addEventListener('click', processPayment);
    
    const closePayment = document.getElementById('closePayment');
    if (closePayment) {
        closePayment.addEventListener('click', () => {
            document.getElementById('paymentModal').classList.remove('active');
        });
    }

    // Auth Modal Toggle
    let isLoginMode = true;
    const authSubmitBtn = document.getElementById('authSubmitBtn');
    const toggleAuthBtn = document.getElementById('toggleAuthBtn');
    const registerFields = document.getElementById('registerFields');
    const authTitle = document.getElementById('authTitle');
    const authSubtitle = document.getElementById('authSubtitle');
    const toggleAuthText = document.getElementById('toggleAuthText');

    if (toggleAuthBtn) {
        toggleAuthBtn.addEventListener('click', () => {
            isLoginMode = !isLoginMode;
            if (isLoginMode) {
                authTitle.innerText = 'Iniciar Sesión';
                authSubtitle.innerText = 'Ingresa tus credenciales para continuar';
                registerFields.style.display = 'none';
                authSubmitBtn.innerText = 'Entrar';
                toggleAuthText.innerText = '¿No tienes cuenta?';
                toggleAuthBtn.innerText = 'Regístrate aquí';
            } else {
                authTitle.innerText = 'Crear Cuenta';
                authSubtitle.innerText = 'Únete a Rony\'s y disfruta de los mejores sabores';
                registerFields.style.display = 'block';
                authSubmitBtn.innerText = 'Registrar';
                toggleAuthText.innerText = '¿Ya tienes cuenta?';
                toggleAuthBtn.innerText = 'Inicia sesión';
            }
        });
    }

    if (authSubmitBtn) {
        authSubmitBtn.addEventListener('click', () => {
            if (isLoginMode) {
                signInWithEmail();
            } else {
                signUpWithEmail();
            }
        });
    }

    const viewMyOrders = document.getElementById('viewMyOrders');
    if (viewMyOrders) {
        viewMyOrders.addEventListener('click', () => {
            openProfileModal('orders');
        });
    }

    // closeOrdersModal is no longer needed but kept for safety if el exists
    const closeOrdersModal = document.getElementById('closeOrdersModal');
    if (closeOrdersModal) {
        closeOrdersModal.addEventListener('click', () => {
            if(document.getElementById('ordersModal')) document.getElementById('ordersModal').classList.remove('active');
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === loginModal) loginModal.classList.remove('active');
        if (e.target === document.getElementById('paymentModal')) document.getElementById('paymentModal').classList.remove('active');
        if (e.target === profileModal) profileModal.classList.remove('active');
        if (e.target === document.getElementById('ctaModal')) document.getElementById('ctaModal').classList.remove('active');
    });

    const closeCTAModal = document.getElementById('closeCTAModal');
    if (closeCTAModal) {
        closeCTAModal.addEventListener('click', () => {
            document.getElementById('ctaModal').classList.remove('active');
        });
    }

    // Phone Number Restriction (Digits only)
    document.querySelectorAll('input[type="tel"]').forEach(input => {
        input.addEventListener('input', function() {
            this.value = this.value.replace(/[^0-9]/g, '');
        });
    });

    const commentForm = document.getElementById('commentForm');
    if (commentForm) commentForm.addEventListener('submit', handleCommentSubmit);

    // Star Rating Logic
    const stars = document.querySelectorAll('.star-input');
    const ratingInput = document.getElementById('commentRating');

    stars.forEach(star => {
        star.addEventListener('click', function() {
            const val = this.dataset.value;
            if (ratingInput) ratingInput.value = val;
            
            stars.forEach(s => {
                if (s.dataset.value <= val) {
                    s.classList.add('active');
                } else {
                    s.classList.remove('active');
                }
            });
        });
    });

    window.addEventListener('scroll', () => {
        const header = document.getElementById('main-header');
        if (header) {
            if (window.scrollY > 50) {
                header.style.padding = '0.5rem 5%';
                header.style.backgroundColor = 'rgba(31, 31, 31, 0.95)';
            } else {
                header.style.padding = '1rem 5%';
                header.style.backgroundColor = 'var(--soft-black)';
            }
        }
    });
});

// Export functions to global scope for dynamic HTML onclick handlers
window.deleteAddress = deleteAddress;
window.setPrincipalAddress = setPrincipalAddress;
window.repeatOrder = repeatOrder;
window.quickAdd = quickAdd;
window.closeToast = closeToast;

function handlePedirAhora() {
    if (currentUser) {
        window.location.href = '#menu';
    } else {
        const ctaModal = document.getElementById('ctaModal');
        if (ctaModal) ctaModal.classList.add('active');
    }
}

function openLoginFromCTA(mode) {
    const ctaModal = document.getElementById('ctaModal');
    if (ctaModal) ctaModal.classList.remove('active');
    
    loginModal.classList.add('active');
    
    // Set to register mode if requested
    if (mode === 'register') {
        const toggleBtn = document.getElementById('toggleAuthBtn');
        const registerFields = document.getElementById('registerFields');
        if (registerFields && registerFields.style.display === 'none') {
            toggleBtn.click(); // This will trigger the existing toggle logic
        }
    } else if (mode === 'login') {
        const registerFields = document.getElementById('registerFields');
        if (registerFields && registerFields.style.display !== 'none') {
            document.getElementById('toggleAuthBtn').click();
        }
    }
}

window.handlePedirAhora = handlePedirAhora;
window.openLoginFromCTA = openLoginFromCTA;

// Legal Modals Logic
function openLegalModal(type) {
    const modal = document.getElementById('legalModal');
    const title = document.getElementById('legalTitle');
    const content = document.getElementById('legalContent');
    
    const legalData = {
        datos: {
            title: "Protección de Datos",
            text: `En Rony's Comidas Rápidas, valoramos tu privacidad. Tus datos personales son utilizados exclusivamente para:
                   <ul>
                    <li>Procesar y entregar tus pedidos de manera eficiente.</li>
                    <li>Mantenerte informado sobre el estado de tu orden.</li>
                    <li>Mejorar nuestra atención y ofrecerte promociones personalizadas.</li>
                   </ul>
                   Nos comprometemos a no compartir tu información con terceros sin tu consentimiento expreso y a cumplir con las normativas locales de protección de datos.`
        },
        promo: {
            title: "Términos de Promociones",
            text: `Todas las promociones publicadas en Rony's están sujetas a las siguientes condiciones:
                   <ul>
                    <li>Válidas hasta agotar existencias o hasta la fecha indicada.</li>
                    <li>No son acumulables con otros descuentos.</li>
                    <li>Aplican únicamente para los productos especificados en la publicidad.</li>
                    <li>Rony's se reserva el derecho de modificar o cancelar promociones en cualquier momento.</li>
                   </ul>`
        },
        mironeys: {
            title: "Términos MiRony's",
            text: `Al crear una cuenta en MiRony's, aceptas que:
                   <ul>
                    <li>Eres responsable de mantener la confidencialidad de tu cuenta y contraseña.</li>
                    <li>Los pedidos realizados a través de la plataforma son compromisos de compra.</li>
                    <li>El uso indebido de la plataforma puede resultar en la suspensión de la cuenta.</li>
                    <li>Tus direcciones y preferencias se guardan para agilizar tu experiencia futura.</li>
                   </ul>`
        },
        cookies: {
            title: "Política de Cookies",
            text: `Utilizamos cookies para mejorar tu experiencia en nuestra web:
                   <ul>
                    <li><strong>Esenciales:</strong> Para que el carrito de compras y tu sesión funcionen.</li>
                    <li><strong>Preferencias:</strong> Para recordar tus datos y direcciones.</li>
                    <li><strong>Análisis:</strong> Para entender cómo usas nuestra página y mejorarla.</li>
                   </ul>
                   Puedes gestionar el uso de cookies desde la configuración de tu navegador.`
        }
    };

    const data = legalData[type];
    if (data) {
        title.innerHTML = `<i class="fas fa-file-contract"></i> ${data.title}`;
        content.innerHTML = data.text;
        modal.classList.add('active');
    }
}

function closeLegalModal() {
    document.getElementById('legalModal').classList.remove('active');
}

window.openLegalModal = openLegalModal;
window.closeLegalModal = closeLegalModal;

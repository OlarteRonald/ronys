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

function changeQuantity(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;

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
    cartCount.innerText = totalItems;
    renderCart();
}

function renderCart() {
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
    
    cartSubtotal.innerText = `$${total.toLocaleString()}`;
    cartTotalValue.innerText = `$${total.toLocaleString()}`;
}

async function handleCheckout() {
    if (!currentUser) {
        alert('Debes iniciar sesión para realizar un pedido.');
        cartDrawer.classList.remove('active');
        loginModal.classList.add('active');
        return;
    }

    if (cart.length === 0) return;

    try {
        console.log("Iniciando checkout...");
        const total = cart.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);

        // Guardar el encabezado del pedido
        const { data: order, error: orderError } = await _supabase
            .from('pedidos')
            .insert({
                usuario_id: currentUser.id,
                total_amount: total,
                status: 'pending'
            })
            .select()
            .single();

        if (orderError) throw orderError;

        // Guardar los detalles
        const orderItems = cart.map(item => ({
            pedido_id: order.id,
            producto_id: item.id,
            quantity: item.quantity,
            unit_price: item.price
        }));

        const { error: itemsError } = await _supabase
            .from('detalle_pedidos')
            .insert(orderItems);

        if (itemsError) throw itemsError;

        console.log("Pedido guardado. Abriendo modal de pago...");
        
        // Mostrar modal de pago
        document.getElementById('paymentAmount').innerText = `$${total.toLocaleString()}`;
        cartDrawer.classList.remove('active');
        document.getElementById('paymentModal').classList.add('active');

    } catch (err) {
        console.error("Error en checkout:", err);
        alert('Hubo un problema al procesar tu pedido: ' + (err.message || 'Error desconocido'));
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
    const address = document.getElementById('deliveryAddress').value;
    const phone = document.getElementById('deliveryPhone').value;

    if (!address || !phone) {
        alert('Por favor, ingresa la dirección de entrega y un número de contacto.');
        return;
    }

    const btn = document.getElementById('confirmPaymentBtn');
    btn.innerText = 'Procesando...';
    btn.disabled = true;

    // Simulate payment delay
    setTimeout(() => {
        alert(`¡Pago procesado con éxito! Tu pedido será enviado a: ${address}.`);
        cart = [];
        updateUI();
        document.getElementById('paymentModal').classList.remove('active');
        // Clear fields
        document.getElementById('deliveryAddress').value = '';
        document.getElementById('deliveryPhone').value = '';
        btn.innerText = 'Pagar Ahora';
        btn.disabled = false;
    }, 2000);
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
        alert('¡Registro exitoso! 🍔\n\nTe hemos enviado un mensaje de confirmación a tu correo electrónico. Por favor, revisa tu bandeja de entrada (y la carpeta de spam) para confirmar tu cuenta y poder iniciar sesión en Rony\'s.');
        loginModal.classList.remove('active');
    }
}

async function signInWithEmail() {
    const email = document.getElementById('authEmail').value;
    const password = document.getElementById('authPassword').value;

    if (!email || !password) return alert('Ingresa tus credenciales.');

    const { data, error } = await _supabase.auth.signInWithPassword({ email, password });

    if (error) alert('Error al iniciar sesión: ' + error.message);
    else {
        location.reload();
    }
}

async function checkUser() {
    try {
        const { data: { user }, error: userError } = await _supabase.auth.getUser();
        if (userError) throw userError;
        
        currentUser = user;
        console.log("Chequeando usuario:", user ? user.email : "Visitante");
        
        const guestMsg = document.getElementById('guestCommentMsg');
        const commentForm = document.getElementById('commentForm');
        const logoutBtn = document.getElementById('logoutBtn');

        if (user) {
            loginBtn.innerText = 'Mi Perfil';
            loginBtn.style.backgroundColor = 'var(--primary-yellow)';
            loginBtn.style.color = 'var(--soft-black)';
            if (logoutBtn) logoutBtn.style.display = 'block';
            
            // Setup Comment Module for logged in user
            if (guestMsg) guestMsg.style.display = 'none';
            if (commentForm) commentForm.style.display = 'block';
            
            const userName = user.user_metadata.full_name || user.email.split('@')[0];
            if (document.getElementById('userCommentName')) document.getElementById('userCommentName').innerText = userName;
            if (document.getElementById('userCommentAvatar')) document.getElementById('userCommentAvatar').src = `https://ui-avatars.com/api/?name=${userName}&background=random`;
            if (document.getElementById('commentEmail')) document.getElementById('commentEmail').value = user.email;
            if (document.getElementById('commentUserNameHidden')) document.getElementById('commentUserNameHidden').value = userName;

            const { data: profile } = await _supabase.from('profiles').select('role').eq('id', user.id).single();
            console.log("Perfil de usuario:", profile);
            
            const userEmail = user.email.toLowerCase().trim();
            const ADMIN_EMAIL = 'olartepalominoronald@gmail.com'.toLowerCase().trim();
            console.log("Comparando email:", userEmail, "con", ADMIN_EMAIL);

            // Admin button visibility (using role or superuser email)
            const isAdmin = (profile && profile.role === 'admin') || userEmail === ADMIN_EMAIL;
            
            if (isAdmin) {
                console.log("Acceso admin total detectado.");
                const existingLink = document.getElementById('adminNavLink');
                if (existingLink) existingLink.remove();

                const adminLink = document.createElement('li');
                adminLink.id = 'adminNavLink';
                adminLink.innerHTML = '<a href="admin.html" style="color:var(--primary-yellow); font-weight:bold;"><i class="fas fa-crown"></i> Panel Admin</a>';
                const navUl = document.querySelector('nav ul');
                if (navUl) navUl.prepend(adminLink);
            }
        } else {
            console.log("No hay sesión activa.");
            if (guestMsg) guestMsg.style.display = 'block';
            if (commentForm) commentForm.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'none';
            loginBtn.innerText = 'Iniciar Sesión';
            loginBtn.style.backgroundColor = 'var(--primary-red)';
            loginBtn.style.color = 'white';
            
            const adminLink = document.getElementById('adminNavLink');
            if (adminLink) adminLink.remove();
        }
    } catch (err) {
        console.error("Error en checkUser:", err);
    }
}

async function handleLogout() {
    await _supabase.auth.signOut();
    location.reload();
}

async function handleCommentSubmit(e) {
    e.preventDefault();
    const btn = document.getElementById('submitCommentBtn');
    const status = document.getElementById('commentStatus');
    const form = e.target;
    
    if (!currentUser) return alert('Debes iniciar sesión.');

    btn.disabled = true;
    btn.innerText = 'Enviando...';
    
    // Always pull the name from the session metadata to ensure it's the registered one
    const userName = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
    const commentText = document.getElementById('commentText').value;
    const rating = document.getElementById('commentRating').value;
    const formData = new FormData(form);
    
    try {
        // 1. Send to Formspree
        const response = await fetch('https://formspree.io/f/mjgarjlv', {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'application/json' }
        });
        
        // 2. Save to Supabase
        const { error: dbError } = await _supabase
            .from('comments')
            .insert({
                usuario_id: currentUser.id,
                usuario_nombre: userName,
                comentario: commentText,
                rating: parseInt(rating)
            });

        if (dbError) throw dbError;

        if (response.ok) {
            status.innerText = '¡Gracias! Tu comentario ha sido publicado.';
            status.style.color = '#2ecc71';
            form.reset();
            loadComments(); // Refresh list
        } else {
            throw new Error('Formspree error');
        }
    } catch (err) {
        console.error("Comment error:", err);
        status.innerText = 'Hubo un problema. Intenta de nuevo.';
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
        const list = document.getElementById('commentsList');
        if (list) list.innerHTML = '<p style="text-align:center; color: #888;">No pudimos cargar los comentarios en este momento.</p>';
    }
}

function renderComments(comments) {
    const list = document.getElementById('commentsList');
    if (!list) return;
    list.innerHTML = '';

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
}

// -- Event Listeners --

document.addEventListener('DOMContentLoaded', () => {
    fetchProducts();
    checkUser();
    loadComments();

    categoryBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            categoryBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderMenu(btn.dataset.category);
        });
    });

    loginBtn.addEventListener('click', () => {
        if (currentUser) {
            alert('Perfil de ' + currentUser.email);
        } else {
            loginModal.classList.add('active');
        }
    });

    closeModal.addEventListener('click', () => {
        loginModal.classList.remove('active');
    });

    cartToggle.addEventListener('click', () => {
        renderCart();
        cartDrawer.classList.add('active');
    });

    closeCart.addEventListener('click', () => {
        cartDrawer.classList.remove('active');
    });

    document.getElementById('logoutBtn').addEventListener('click', handleLogout);

    checkoutBtn.addEventListener('click', handleCheckout);

    // Payment Actions
    document.getElementById('confirmPaymentBtn').addEventListener('click', processPayment);
    document.getElementById('closePayment').addEventListener('click', () => {
        document.getElementById('paymentModal').classList.remove('active');
    });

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

    window.addEventListener('click', (e) => {
        if (e.target === loginModal) {
            loginModal.classList.remove('active');
        }
        // Clicking outside drawer logic can be added here if overlay is used
    });

    document.getElementById('commentForm').addEventListener('submit', handleCommentSubmit);

    // Star Rating Logic
    const stars = document.querySelectorAll('.star-input');
    const ratingInput = document.getElementById('commentRating');

    stars.forEach(star => {
        star.addEventListener('click', function() {
            const val = this.dataset.value;
            ratingInput.value = val;
            
            // Toggle active state
            stars.forEach(s => {
                if (s.dataset.value <= val) {
                    s.classList.add('active');
                } else {
                    s.classList.remove('active');
                }
            });
        });

        // Initialize with 5 stars
        if (star.dataset.value <= 5) star.classList.add('active');
    });

    window.addEventListener('scroll', () => {
        const header = document.getElementById('main-header');
        if (window.scrollY > 50) {
            header.style.padding = '0.5rem 5%';
            header.style.backgroundColor = 'rgba(31, 31, 31, 0.95)';
        } else {
            header.style.padding = '1rem 5%';
            header.style.backgroundColor = 'var(--soft-black)';
        }
    });
});

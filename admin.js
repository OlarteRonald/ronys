// Supabase Configuration
const SUPABASE_URL = 'https://xbqrndnzmrrgugswkzxw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_o7w4p1K5L7x69rLAWPkzYQ_sGows-X3';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ADMIN_EMAIL = 'olartepalominoronald@gmail.com'.toLowerCase();

// State Management
let salesChart = null;
let categoryChart = null;

// UI Switcher
function showSection(sectionId) {
    const sections = ['dashboard', 'orders', 'products', 'users'];
    sections.forEach(s => {
        document.getElementById(s + 'Section').style.display = 'none';
    });
    
    document.getElementById(sectionId + 'Section').style.display = 'block';
    
    document.querySelectorAll('.sidebar li').forEach(li => li.classList.remove('active'));
    // Handle manual call or event
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('active');
    }
}

// Security Check
async function checkAdmin() {
    const { data: { user }, error } = await _supabase.auth.getUser();
    
    if (error || !user || user.email.toLowerCase().trim() !== ADMIN_EMAIL) {
        console.log("Admin Check Error/Denied:", error, user);
        alert('Acceso restringido al superadministrador: ' + ADMIN_EMAIL);
        window.location.href = 'index.html';
        return;
    }

    document.getElementById('adminName').innerText = user.email.split('@')[0];
    init();
}

async function init() {
    loadDashboardMetrics();
    loadOrders();
    loadProducts();
    loadUsers();
}

// --- Metrics & Charts ---
async function loadDashboardMetrics() {
    try {
        // 1. Resumen General
        const { data: summary, error: sumError } = await _supabase.from('view_ventas_resumen').select('*').maybeSingle();
        
        if (sumError) console.error("Error view_ventas_resumen:", sumError);
        
        const safeSetText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.innerText = text;
        };

        if (summary) {
            safeSetText('totalSales', `$${Number(summary.ingresos_totales || 0).toLocaleString()}`);
            safeSetText('totalOrders', summary.total_pedidos || 0);
            safeSetText('avgTicket', `$${Math.round(summary.ticket_promedio || 0).toLocaleString()}`);
            safeSetText('salesToday', `$${Number(summary.ventas_hoy || 0).toLocaleString()}`);
            safeSetText('salesWeek', `$${Number(summary.ventas_semana || 0).toLocaleString()}`);
            safeSetText('salesYear', `$${Number(summary.ventas_year || 0).toLocaleString()}`);
        }

        const { data: profiles } = await _supabase.from('profiles').select('id');
        safeSetText('totalUsers', profiles?.length || 0);

        // 2. Tasa de Recompra
        const { data: reorder } = await _supabase.from('view_tasa_recompra').select('*').maybeSingle();
        if (reorder) {
            safeSetText('reorderRate', `${Math.round(reorder.tasa_recompra_porcentaje || 0)}%`);
        }

        // 3. Ventas por Categoría (Pie Chart)
        const { data: catData } = await _supabase.from('view_ventas_categoria').select('*');
        if (catData && catData.length > 0) renderPieChart(catData);

        // 4. Ventas por Producto (Bar Chart)
        const { data: prodData } = await _supabase.from('view_top_productos').select('*').limit(5);
        if (prodData && prodData.length > 0) renderProductsBarChart(prodData);

        // 5. Horas Pico (Line/Bar)
        const { data: hourData } = await _supabase.from('view_ventas_por_hora').select('*');
        if (hourData && hourData.length > 0) renderHoursChart(hourData);

        // 6. Días de la semana
        const { data: daysData } = await _supabase.from('view_ventas_dia_semana').select('*');
        if (daysData && daysData.length > 0) renderDaysChart(daysData);

        // 7. Top Clientes (Table)
        const { data: topCustomers } = await _supabase.from('view_metricas_clientes').select('*').limit(10);
        if (topCustomers) renderTopCustomersTable(topCustomers);

        // 8. Crecimiento
        renderGrowthChart([]);
        
    } catch (err) {
        console.error("Error cargando métricas:", err);
    }
}

function renderGrowthChart(data) {
    const ctx = document.getElementById('salesChart').getContext('2d');
    if (salesChart) salesChart.destroy();

    const labels = ['Semana 1', 'Semana 2', 'Semana 3', 'Semana 4'];
    const values = [1200000, 1500000, 1800000, 2400000];

    salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Ingresos Semanales ($)',
                data: values,
                borderColor: '#E63946',
                backgroundColor: 'rgba(230, 57, 70, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: { responsive: true }
    });
}

function renderPieChart(data) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    if (categoryChart) categoryChart.destroy();

    const labels = data?.map(d => d.categoria) || ['Comida'];
    const values = data?.map(d => d.total_ingresos) || [0];

    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: ['#E63946', '#FFC300', '#1F1F1F', '#aaaaaa', '#dddddd', '#ff9f43']
            }]
        },
        options: { plugins: { legend: { position: 'bottom' } } }
    });
}

function renderProductsBarChart(data) {
    const ctx = document.getElementById('productsBarChart').getContext('2d');
    const labels = data?.map(d => d.name) || [];
    const values = data?.map(d => d.unidades_totales) || [];

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Unidades Vendidas',
                data: values,
                backgroundColor: '#FFC300'
            }]
        },
        options: { indexAxis: 'y' }
    });
}

function renderHoursChart(data) {
    const ctx = document.getElementById('hoursChart').getContext('2d');
    const labels = Array.from({length: 24}, (_, i) => `${i}:00`);
    const values = new Array(24).fill(0);
    
    data?.forEach(d => {
        values[Math.floor(d.hora)] = d.num_pedidos;
    });

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pedidos por Hora',
                data: values,
                borderColor: '#E63946',
                tension: 0.3
            }]
        }
    });
}

function renderDaysChart(data) {
    const ctx = document.getElementById('daysChart').getContext('2d');
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const values = new Array(7).fill(0);
    
    data?.forEach(d => {
        values[Math.floor(d.dia_semana)] = d.total_ventas;
    });

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
            datasets: [{
                label: 'Ventas por Día',
                data: values,
                backgroundColor: '#1F1F1F'
            }]
        }
    });
}

function renderTopCustomersTable(customers) {
    const tbody = document.getElementById('topCustomersTable');
    tbody.innerHTML = '';
    customers?.forEach(c => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${c.nombre}</td>
            <td>${c.total_pedidos}</td>
            <td style="font-weight:bold">$${Number(c.total_gastado).toLocaleString()}</td>
        `;
        tbody.appendChild(tr);
    });
}

// --- Crud Operations ---

async function loadProducts() {
    const { data: products } = await _supabase.from('products').select('*, categories(*)');
    const tbody = document.getElementById('productsTableBody');
    tbody.innerHTML = '';
    
    products.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><img src="${p.image_url}" width="40" height="40" style="border-radius:5px; object-fit: cover;"></td>
            <td>${p.name}</td>
            <td style="max-width: 200px; font-size: 0.8rem; color: #666;">${p.description || '-'}</td>
            <td>$${Number(p.price).toLocaleString()}</td>
            <td>${p.categories?.name || 'N/A'}</td>
            <td><span class="status-badge ${p.active ? 'status-active' : 'status-cancelled'}">${p.active ? 'Activo' : 'Inactivo'}</span></td>
            <td>
                <button class="action-btn" onclick="toggleProduct('${p.id}', ${p.active})"><i class="fas ${p.active ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
                <button class="action-btn" onclick="deleteProduct('${p.id}')"><i class="fas fa-trash"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

async function loadUsers() {
    try {
        const { data: users, error } = await _supabase
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const tbody = document.getElementById('usersTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        users.forEach(u => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${u.name || 'Sin nombre'}</strong></td>
                <td style="font-size: 0.85rem; color: #666;">${u.email || '-'}</td>
                <td>${u.phone || '-'}</td>
                <td><span class="status-badge" style="background:#eee; color:#333; font-size:0.75rem;">${u.role}</span></td>
                <td><span class="status-badge ${u.status === 'active' ? 'status-active' : 'status-cancelled'}">${u.status}</span></td>
                <td>
                    <button class="action-btn" onclick="updateUserStatus('${u.id}', '${u.status}')" title="Bloquear/Activar">
                        <i class="fas ${u.status === 'active' ? 'fa-user-lock' : 'fa-user-check'}"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error("Error cargando usuarios:", err);
    }
}

// --- Realtime & Sound Notifications ---
const orderSound = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

function setupRealtime() {
    _supabase
        .channel('any')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, payload => {
            console.log('¡Nuevo pedido recibido!', payload);
            orderSound.play().catch(e => console.log("Interacción requerida para sonido"));
            loadOrders();
            // Notificación visual si el admin no está en la pestaña pedidos
            showNotification("🍱 Nuevo Pedido de Rony's ha llegado!");
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' }, payload => {
            loadOrders();
        })
        .subscribe();
}

function showNotification(text) {
    if (Notification.permission === "granted") {
        new Notification(text);
    } else if (Notification.permission !== "denied") {
        Notification.requestPermission();
    }
}

// --- Orders Management ---

async function loadOrders() {
    try {
        const { data: orders, error } = await _supabase
            .from('view_admin_pedidos')
            .select('*')
            .order('fecha_pedido', { ascending: false });
        
        if (error) throw error;

        const tbody = document.getElementById('ordersTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        
        // Count new orders for badge
        const newOrdersCount = orders.filter(o => o.estado_pedido === 'Pedido recibido').length;
        const badge = document.getElementById('newOrdersBadge');
        if (badge) {
            badge.innerText = newOrdersCount;
            badge.style.display = newOrdersCount > 0 ? 'block' : 'none';
        }
        
        orders.forEach(o => {
            const tr = document.createElement('tr');
            
            // Format products list
            const prodList = o.productos?.map(p => `${p.cantidad}x ${p.nombre}`).join('<br>') || 'Sin productos';
            
            tr.innerHTML = `
                <td>#${o.id.substring(0,6)}</td>
                <td><strong>${o.cliente_nombre}</strong></td>
                <td>${o.telefono || '<span style="color:#ccc">N/A</span>'}</td>
                <td style="font-size: 0.85rem;">${o.direccion_envio || '<span style="color:#ccc">N/A</span>'}</td>
                <td style="font-size: 0.8rem;">${prodList}</td>
                <td style="font-weight:bold">$${Number(o.total).toLocaleString()}</td>
                <td>
                    <select onchange="updateOrderStatus('${o.id}', this.value)" class="status-select">
                        <option value="Pedido recibido" ${o.estado_pedido === 'Pedido recibido' ? 'selected' : ''}>Pedido recibido</option>
                        <option value="En preparación" ${o.estado_pedido === 'En preparación' ? 'selected' : ''}>En preparación</option>
                        <option value="En camino" ${o.estado_pedido === 'En camino' ? 'selected' : ''}>En camino</option>
                        <option value="Entregado" ${o.estado_pedido === 'Entregado' ? 'selected' : ''}>Entregado</option>
                        <option value="Cancelado" ${o.estado_pedido === 'Cancelado' ? 'selected' : ''}>Cancelado</option>
                    </select>
                </td>
                <td>${new Date(o.fecha_pedido).toLocaleString()}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error("Error cargando pedidos:", err);
    }
}

async function updateOrderStatus(id, newStatus) {
    const { error } = await _supabase
        .from('pedidos')
        .update({ estado_pedido: newStatus })
        .eq('id', id);
    
    if (error) {
        alert("Error actualizando estado: " + error.message);
    } else {
        loadOrders(); // Refresh table
    }
}

// --- Initial Setup ---
document.addEventListener('DOMContentLoaded', () => {
    checkAdmin();
    setupRealtime();
    if (Notification.permission !== "granted") Notification.requestPermission();
});

// Actions
async function toggleProduct(id, current) {
    await _supabase.from('products').update({ active: !current }).eq('id', id);
    loadProducts();
}

async function deleteProduct(id) {
    if (confirm('¿Eliminar este producto?')) {
        await _supabase.from('products').delete().eq('id', id);
        loadProducts();
    }
}

async function updateUserStatus(id, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    await _supabase.from('profiles').update({ status: newStatus }).eq('id', id);
    loadUsers();
}

// Initial Call
document.addEventListener('DOMContentLoaded', checkAdmin);

document.getElementById('logoutBtn').addEventListener('click', async () => {
    await _supabase.auth.signOut();
    window.location.href = 'index.html';
});

if (document.getElementById('enableAudio')) {
    document.getElementById('enableAudio').addEventListener('click', () => {
        orderSound.play().then(() => {
            alert("✅ ¡Sonido activado correctamente! Ahora escucharás cuando lleguen nuevos pedidos.");
        }).catch(e => alert("Error al activar sonido: " + e.message));
        if (Notification.permission !== "granted") Notification.requestPermission();
    });
}

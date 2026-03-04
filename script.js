const AIRTABLE_TOKEN = "patZLW6DeVrBvuzm1.d6ebc2f78383cf0452f18d573f94817afa7bc3696d8d69394a894d576c3d6efd";
const BASE_ID = "appdV7iObspvoiWpq";
const TABLE_NAME = "DB_ContratosRB";

let tiempoInactividad;
const MINUTOS_LIMITE = 10;

window.onload = function() {
    if (localStorage.getItem('sesionActivaRB') === 'true') {
        mostrarApp();
        document.onmousemove = resetearReloj;
        document.onkeypress = resetearReloj;
        document.onclick = resetearReloj;
        resetearReloj();
    } else {
        document.getElementById('loginContainer').classList.remove('hidden');
    }
};

function resetearReloj() {
    clearTimeout(tiempoInactividad);
    if (localStorage.getItem('sesionActivaRB') === 'true') {
        tiempoInactividad = setTimeout(() => {
            alert("Sesión expirada");
            cerrarSesion(true);
        }, MINUTOS_LIMITE * 60 * 1000);
    }
}

document.getElementById('formLogin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = document.getElementById('userInput').value;
    const p = document.getElementById('passInput').value;
    try {
        const resp = await fetch(`https://api.airtable.com/v0/${BASE_ID}/Usuarios`, {
            headers: { 'Authorization': `Bearer ${AIRTABLE_TOKEN}` }
        });
        const data = await resp.json();
        const user = data.records.find(r => r.fields.Usuario === u && r.fields.Password === p);
        if (user) {
            localStorage.setItem('sesionActivaRB', 'true');
            location.reload(); 
        } else { alert("Credenciales incorrectas"); }
    } catch (err) { alert("Error de conexión"); }
});

function mostrarApp() {
    document.getElementById('loginContainer').classList.add('hidden');
    document.getElementById('mainContent').classList.remove('hidden');
    cargarContratos(); 
}

function cerrarSesion(forzado = false) {
    if(forzado || confirm("¿Salir?")) {
        localStorage.removeItem('sesionActivaRB');
        location.reload();
    }
}

async function cargarContratos() {
    const tabla = document.getElementById('listaContratos');
    tabla.innerHTML = '<tr><td colspan="8" class="text-center">Cargando...</td></tr>';
    try {
        const response = await fetch(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_NAME}?sort[0][field]=Vencimiento&sort[0][direction]=asc`, {
            headers: { 'Authorization': `Bearer ${AIRTABLE_TOKEN}` }
        });
        const data = await response.json();
        tabla.innerHTML = ""; 
        data.records.forEach(agregarFilaTabla);
    } catch (e) { tabla.innerHTML = '<tr><td colspan="8" class="text-center">Error</td></tr>'; }
}

function agregarFilaTabla(record) {
    const d = record.fields;
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    const vtd = new Date(d.Vencimiento); 
    vtd.setMinutes(vtd.getMinutes() + vtd.getTimezoneOffset());
    const diff = Math.ceil((vtd - hoy) / (1000 * 60 * 60 * 24));
    
    let clase = diff < 0 ? "vencido" : (diff <= 90 ? "alerta-proxima" : "vigente");
    let txtE = diff < 0 ? "Vencido" : (diff <= 90 ? `Renovar (${diff} d)` : "Al día");
    const vFinal = (d.Valor || 0) + ((d.Valor || 0) * ((d.IPC || 0) / 100));

    // LÓGICA WHATSAPP
    const msg = encodeURIComponent(`🚨 *RB ALERT*: El contrato con *${d.Nombre}* vence en ${diff} días.\nBase: $${(d.Valor || 0).toLocaleString()}\nIncremento: ${d.IPC}% (${d.TipoIncremento || 'IPC'})`);
    const linkWA = `https://wa.me/573000000000?text=${msg}`; // Reemplaza con tu número

    const fila = document.createElement('tr');
    fila.className = clase;
    fila.innerHTML = `
        <td><strong>${d.Nombre}</strong><br><small>${d.Tipo}</small></td>
        <td>${d.Vencimiento}</td>
        <td>$${(d.Valor || 0).toLocaleString()}</td>
        <td>${d.IPC || 0}% <br><small class="text-muted">${d.TipoIncremento || 'IPC'}</small></td>
        <td class="valor-ipc">$${vFinal.toLocaleString()}</td>
        <td class="text-center">${d.PDF ? `<a href="${d.PDF}" target="_blank" class="btn btn-sm btn-outline-danger"><i class="bi bi-file-pdf"></i></a>` : '-'}</td>
        <td><span class="badge ${diff < 0 ? 'bg-danger' : (diff <= 90 ? 'bg-warning text-dark' : 'bg-success')}">${txtE}</span></td>
        <td>
            <div class="d-flex gap-1">
                <button class="btn btn-accion btn-primary" onclick='prepararEdicion(${JSON.stringify(record)})'><i class="bi bi-pencil"></i></button>
                <a href="${linkWA}" target="_blank" class="btn btn-accion btn-success"><i class="bi bi-whatsapp"></i></a>
                <button class="btn btn-accion btn-danger" onclick="eliminarContrato('${record.id}')"><i class="bi bi-trash"></i></button>
            </div>
        </td>
    `;
    document.getElementById('listaContratos').appendChild(fila);
}

function calcularNuevoValor() {
    const v = parseFloat(document.getElementById('valorActual').value) || 0;
    const i = parseFloat(document.getElementById('ipc').value) || 0;
    const n = v + (v * (i / 100));
    document.getElementById('nuevoValorEst').value = "$" + n.toLocaleString();
}

document.getElementById('formContrato').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editId').value;
    const campos = {
        "Nombre": document.getElementById('nombre').value,
        "Tipo": document.getElementById('tipo').value,
        "Valor": parseFloat(document.getElementById('valorActual').value),
        "Vencimiento": document.getElementById('fechaFin').value,
        "IPC": parseFloat(document.getElementById('ipc').value || 0),
        "TipoIncremento": document.getElementById('tipoIncremento').value,
        "PDF": document.getElementById('linkPdf').value
    };
    const url = id ? `https://api.airtable.com/v0/${BASE_ID}/${TABLE_NAME}/${id}` : `https://api.airtable.com/v0/${BASE_ID}/${TABLE_NAME}`;
    
    await fetch(url, {
        method: id ? 'PATCH' : 'POST',
        headers: { 'Authorization': `Bearer ${AIRTABLE_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: campos })
    });
    resetearFormulario();
    cargarContratos();
});

function prepararEdicion(record) {
    const d = record.fields;
    document.getElementById('editId').value = record.id;
    document.getElementById('nombre').value = d.Nombre;
    document.getElementById('tipo').value = d.Tipo;
    document.getElementById('valorActual').value = d.Valor;
    document.getElementById('ipc').value = d.IPC;
    document.getElementById('tipoIncremento').value = d.TipoIncremento || "IPC";
    document.getElementById('fechaFin').value = d.Vencimiento;
    document.getElementById('linkPdf').value = d.PDF || "";
    document.getElementById('btnCancelar').classList.remove('d-none');
    calcularNuevoValor();
    window.scrollTo(0,0);
}

function resetearFormulario() {
    document.getElementById('formContrato').reset();
    document.getElementById('editId').value = "";
    document.getElementById('nuevoValorEst').value = "$0";
    document.getElementById('btnCancelar').classList.add('d-none');
}

async function eliminarContrato(id) {
    if(confirm("¿Eliminar?")) {
        await fetch(`https://api.airtable.com/v0/${BASE_ID}/${TABLE_NAME}/${id}`, {
            method: 'DELETE', headers: { 'Authorization': `Bearer ${AIRTABLE_TOKEN}` }
        });
        cargarContratos();
    }
}

function descargarReporte() {
    // 1. Usamos el BOM (\uFEFF) para que Excel reconozca tildes y caracteres en español
    let csv = "\uFEFF"; 
    
    // 2. Definimos los encabezados separados por PUNTO Y COMA (;) para Excel en español
    csv += "Empresa;Vencimiento;Valor Base;Incremento;Nuevo Valor;Estado\n";
    
    // 3. Obtenemos las filas de la tabla que ya tienes en el HTML
    const filas = document.querySelectorAll("#listaContratos tr");
    
    if (filas.length === 0 || filas[0].innerText.includes("Cargando")) {
        alert("No hay datos para exportar");
        return;
    }

    filas.forEach(f => {
        const c = f.querySelectorAll("td");
        if(c.length > 0) {
            // Extraemos el texto limpio de cada columna
            const nombre = c[0].innerText.replace(/\n/g, " ").trim();
            const vencimiento = c[1].innerText.trim();
            const base = c[2].innerText.replace(/[$.]/g, "").trim();
            const incremento = c[3].innerText.replace(/\n/g, " ").trim();
            const nuevoValor = c[4].innerText.replace(/[$.]/g, "").trim();
            const estado = c[6].innerText.trim();

            // Unimos todo con punto y coma
            csv += `${nombre};${vencimiento};${base};${incremento};${nuevoValor};${estado}\n`;
        }
    });

    // 4. Creamos el archivo y forzamos la descarga
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const fecha = new Date().toLocaleDateString().replace(/\//g, "-");
    
    link.href = URL.createObjectURL(blob);
    link.download = `Reporte_Contratos_RB_${fecha}.csv`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Registro del Service Worker para habilitar la instalación en Android
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => console.log('Service Worker registrado'))
            .catch(err => console.log('Error al registrar SW', err));
    });
}
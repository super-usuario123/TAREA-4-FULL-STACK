const API = "/api";

const elMsg = document.getElementById("msg");
const tbody = document.getElementById("tbody");

const inpNombre = document.getElementById("nombre");
const inpPrecio = document.getElementById("precio");
const inpStock = document.getElementById("stock");
const inpDesc = document.getElementById("descripcion");

const btnSave = document.getElementById("btnSave");
const btnCancel = document.getElementById("btnCancel");
const btnReload = document.getElementById("btnReload");
const btnLogout = document.getElementById("btnLogout");

const formTitle = document.getElementById("formTitle");
const who = document.getElementById("who");

let editingId = null;

function setMsg(text, type = "error") {
  elMsg.className = `msg ${type}`;
  elMsg.textContent = text || "";
}

function getToken() {
  return localStorage.getItem("token") || "";
}

function authHeaders() {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

function logout() {
  localStorage.removeItem("token");
  window.location.href = "/";
}

function parseJWT(token) {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function resetForm() {
  editingId = null;
  formTitle.textContent = "Crear producto";
  btnSave.textContent = "Guardar";
  btnCancel.style.display = "none";
  inpNombre.value = "";
  inpPrecio.value = "";
  inpStock.value = "";
  inpDesc.value = "";
}

async function loadProducts() {
  setMsg("");
  tbody.innerHTML = `<tr><td colspan="5">Cargando...</td></tr>`;

  try {
    const r = await fetch(`${API}/products`, { headers: authHeaders() });
    const data = await r.json();

    if (!data.ok) {
      if (data.error === "NO_TOKEN" || data.error === "INVALID_TOKEN") return logout();
      tbody.innerHTML = `<tr><td colspan="5">Error cargando</td></tr>`;
      return setMsg("Error cargando: " + data.error, "error");
    }

    const items = data.items || [];
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="5">Sin productos</td></tr>`;
      return;
    }

    tbody.innerHTML = items
      .map(
        (p) => `
        <tr>
          <td>${p.id}</td>
          <td>
            <div class="name">${escapeHtml(p.nombre)}</div>
            <div class="muted">${escapeHtml(p.descripcion || "")}</div>
          </td>
          <td>${Number(p.precio).toFixed(2)}</td>
          <td>${Number(p.stock)}</td>
          <td>
            <button class="btn small" data-edit="${p.id}">Editar</button>
            <button class="btn small danger" data-del="${p.id}">Eliminar</button>
          </td>
        </tr>
      `
      )
      .join("");
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="5">Error cargando</td></tr>`;
    setMsg("Error: " + e.message, "error");
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function createProduct() {
  const nombre = inpNombre.value.trim();
  const precio = Number(inpPrecio.value);
  const stock = Number(inpStock.value);
  const descripcion = inpDesc.value.trim();

  if (!nombre) return setMsg("Nombre requerido", "error");
  if (Number.isNaN(precio) || precio < 0) return setMsg("Precio inválido", "error");
  if (!Number.isInteger(stock) || stock < 0) return setMsg("Stock inválido", "error");

  const r = await fetch(`${API}/products`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ nombre, precio, stock, descripcion }),
  });
  const data = await r.json();
  if (!data.ok) throw new Error(data.error);

  setMsg("Guardado", "ok");
  resetForm();
  await loadProducts();
}

async function updateProduct() {
  const nombre = inpNombre.value.trim();
  const precio = Number(inpPrecio.value);
  const stock = Number(inpStock.value);
  const descripcion = inpDesc.value.trim();

  if (!nombre) return setMsg("Nombre requerido", "error");
  if (Number.isNaN(precio) || precio < 0) return setMsg("Precio inválido", "error");
  if (!Number.isInteger(stock) || stock < 0) return setMsg("Stock inválido", "error");

  const r = await fetch(`${API}/products/${editingId}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ nombre, precio, stock, descripcion }),
  });
  const data = await r.json();
  if (!data.ok) throw new Error(data.error);

  setMsg("Actualizado", "ok");
  resetForm();
  await loadProducts();
}

async function deleteProduct(id) {
  const r = await fetch(`${API}/products/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await r.json();
  if (!data.ok) throw new Error(data.error);

  setMsg("Eliminado", "ok");
  await loadProducts();
}

// Eventos
btnSave.addEventListener("click", async () => {
  setMsg("");
  try {
    if (editingId) await updateProduct();
    else await createProduct();
  } catch (e) {
    setMsg("Error guardando: " + e.message, "error");
  }
});

btnCancel.addEventListener("click", () => {
  setMsg("");
  resetForm();
});

btnReload.addEventListener("click", loadProducts);

btnLogout.addEventListener("click", logout);

tbody.addEventListener("click", async (e) => {
  const editId = e.target?.dataset?.edit;
  const delId = e.target?.dataset?.del;

  if (editId) {
    // cargar del row (rápido)
    const tr = e.target.closest("tr");
    const tds = tr.querySelectorAll("td");
    editingId = Number(editId);

    formTitle.textContent = `Editar producto #${editingId}`;
    btnSave.textContent = "Actualizar";
    btnCancel.style.display = "inline-block";

    inpNombre.value = tds[1].querySelector(".name").textContent;
    inpDesc.value = tds[1].querySelector(".muted").textContent;
    inpPrecio.value = tds[2].textContent;
    inpStock.value = tds[3].textContent;
  }

  if (delId) {
    if (!confirm("¿Eliminar este producto?")) return;
    setMsg("");
    try {
      await deleteProduct(Number(delId));
    } catch (err) {
      setMsg("Error eliminando: " + err.message, "error");
    }
  }
});

// Init
(function init() {
  const token = getToken();
  if (!token) return logout();

  const payload = parseJWT(token);
  who.textContent = payload?.correo ? payload.correo : "Sesión";

  loadProducts();
})();
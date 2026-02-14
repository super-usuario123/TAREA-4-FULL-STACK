const API = "http://localhost:3000";

/* ================= LOGIN ================= */
async function login() {
  const correo = document.getElementById("correo").value;
  const password = document.getElementById("password").value;

  const res = await fetch(API + "/api/login", {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({correo,password})
  });

  const data = await res.json();

  if(res.ok){
    localStorage.setItem("token", data.token);
    window.location.href = "/panel.html";
  } else {
    alert(data.msg);
  }
}

/* ================= REGISTER ================= */
async function registerUser(){
  const correo = document.getElementById("correo").value;
  const password = document.getElementById("password").value;

  const res = await fetch(API + "/api/register", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({correo,password})
  });

  const data = await res.json();
  alert(data.msg);
}

/* ================= LOGOUT ================= */
function logout(){
  localStorage.removeItem("token");
  window.location.href="/";
}

/* ================= CRUD ================= */
function getHeaders(){
  return {
    "Content-Type":"application/json",
    "Authorization":"Bearer "+localStorage.getItem("token")
  };
}

async function cargarProductos(){
  if(!localStorage.getItem("token")){
    window.location="/";
    return;
  }

  const res = await fetch(API+"/api/productos",{headers:getHeaders()});

  if(res.status===401){
    logout();
    return;
  }

  const data = await res.json();
  const lista = document.getElementById("lista");
  if(!lista) return;

  lista.innerHTML="";

  data.forEach(p=>{
    lista.innerHTML+=`
      <li>
        <b>${p.nombre}</b> - $${p.precio} | stock ${p.stock}
        <button onclick="eliminar(${p.id})">X</button>
      </li>
    `;
  });
}

async function crearProducto(){
  const nombre = document.getElementById("nombre").value;
  const descripcion = document.getElementById("descripcion").value;
  const precio = document.getElementById("precio").value;
  const stock = document.getElementById("stock").value;

  await fetch(API+"/api/productos",{
    method:"POST",
    headers:getHeaders(),
    body: JSON.stringify({nombre,descripcion,precio,stock})
  });

  cargarProductos();
}

async function eliminar(id){
  await fetch(API+"/api/productos/"+id,{
    method:"DELETE",
    headers:getHeaders()
  });

  cargarProductos();
}

/* cargar auto si estás en panel */
if(window.location.pathname.includes("panel")){
  cargarProductos();
}
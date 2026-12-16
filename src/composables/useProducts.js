import { computed, ref, watch } from 'vue'

const STORAGE_KEY = 'inventario-ferreteria:productos'

const SAMPLE_PRODUCTS = [
  {
    id: 'sample-taladro',
    nombre: 'Taladro percutor 13mm 750W',
    categoria: 'Herramientas eléctricas',
    marca: 'Bosch',
    precio: 89.99,
    stock: 6,
  },
  {
    id: 'sample-martillo',
    nombre: 'Martillo de carpintero 16oz',
    categoria: 'Herramientas manuales',
    marca: 'Stanley',
    precio: 24.5,
    stock: 18,
  },
  {
    id: 'sample-tornillos',
    nombre: 'Tornillos autorroscantes 6x50mm (caja 100 uds)',
    categoria: 'Fijaciones',
    marca: 'Fischer',
    precio: 12.9,
    stock: 2,
  },
  {
    id: 'sample-pintura',
    nombre: 'Pintura látex mate blanco 1 galón',
    categoria: 'Pinturas',
    marca: 'Glidden',
    precio: 34.99,
    stock: 0,
  },
  {
    id: 'sample-llave',
    nombre: 'Juego de llaves fijas 8-19mm (12 piezas)',
    categoria: 'Herramientas manuales',
    marca: 'Bahco',
    precio: 49.9,
    stock: 9,
  },
]

function createId() {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function normalizeProduct(product) {
  const precio = Number(product.precio)
  const stock = Number(product.stock)

  return {
    id: product.id ?? createId(),
    nombre: String(product.nombre ?? '').trim(),
    categoria: String(product.categoria ?? '').trim(),
    marca: String(product.marca ?? '').trim(),
    precio: Number.isFinite(precio) && precio >= 0 ? precio : 0,
    stock: Number.isInteger(stock) && stock >= 0 ? stock : 0,
  }
}

function sampleProducts() {
  return SAMPLE_PRODUCTS.map((product) => ({ ...product }))
}

function readProducts() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return sampleProducts()

    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) return sampleProducts()

    return parsed.map(normalizeProduct)
  } catch {
    return sampleProducts()
  }
}

// ---- IA local de sugerencias de compra ----
// Cálculo 100 % local y síncrono: sin red, sin llamadas a modelo, responde al instante.
const STOCK_BAJO = 3      // a partir de aquí se sugiere comprar
const STOCK_OBJETIVO = 10 // cantidad ideal que se quiere tener en stock

export function getPurchaseSuggestions(products) {
  return products
    .filter((product) => product.stock <= STOCK_BAJO)
    .map((product) => {
      const cantidadSugerida = Math.max(1, STOCK_OBJETIVO - product.stock)
      return {
        id: product.id,
        nombre: product.nombre,
        categoria: product.categoria,
        marca: product.marca,
        stockActual: product.stock,
        cantidadSugerida,
        prioridad: product.stock === 0 ? 'critica' : 'alta',
      }
    })
    .sort((a, b) => {
      const orden = { critica: 0, alta: 1 }
      return (orden[a.prioridad] ?? 99) - (orden[b.prioridad] ?? 99)
    })
}

export function validateProduct(product) {
  const errors = {}

  if (!String(product.nombre ?? '').trim()) {
    errors.nombre = 'El nombre es obligatorio.'
  }

  if (!String(product.categoria ?? '').trim()) {
    errors.categoria = 'La categoría es obligatoria.'
  }

  const rawPrecio = product.precio
  const precio = Number(rawPrecio)
  if (
    rawPrecio === '' ||
    rawPrecio === null ||
    rawPrecio === undefined ||
    !Number.isFinite(precio) ||
    precio < 0
  ) {
    errors.precio = 'Ingresa un precio válido (mayor o igual a 0).'
  }

  const rawStock = product.stock
  const stock = Number(rawStock)
  if (
    rawStock === '' ||
    rawStock === null ||
    rawStock === undefined ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    errors.stock = 'Ingresa un stock válido (número entero mayor o igual a 0).'
  }

  return errors
}

export function useProducts() {
  const products = ref(readProducts())

  watch(
    products,
    (value) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      } catch {
        // Si el almacenamiento no está disponible, la app sigue funcionando en memoria.
      }
    },
    { immediate: true },
  )

  function addProduct(data) {
    const product = { ...normalizeProduct(data), id: createId() }
    products.value = [product, ...products.value]
    return product
  }

  function updateProduct(id, data) {
    const index = products.value.findIndex((product) => product.id === id)
    if (index === -1) return null

    const updated = { ...normalizeProduct(data), id }
    products.value[index] = updated
    return updated
  }

  function deleteProduct(id) {
    const index = products.value.findIndex((product) => product.id === id)
    if (index === -1) return false

    products.value.splice(index, 1)
    return true
  }

  const totalStock = computed(() =>
    products.value.reduce((total, product) => total + product.stock, 0),
  )

  const totalValue = computed(() =>
    products.value.reduce((total, product) => total + product.precio * product.stock, 0),
  )

  // Sugerencias de compra de la IA local: se recalculan al instante cuando cambia el inventario.
  const purchaseSuggestions = computed(() => getPurchaseSuggestions(products.value))

  return {
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    totalStock,
    totalValue,
    purchaseSuggestions,
  }
}

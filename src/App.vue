<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import ProductForm from './components/ProductForm.vue'
import ProductList from './components/ProductList.vue'
import PurchaseSuggestions from './components/PurchaseSuggestions.vue'
import OllamaChat from './components/OllamaChat.vue'
import { useProducts } from './composables/useProducts.js'

const {
  products,
  addProduct,
  updateProduct,
  deleteProduct,
  totalStock,
  totalValue,
  purchaseSuggestions,
} = useProducts()

const editingProduct = ref(null)
const searchTerm = ref('')
const notice = ref(null)
let noticeTimer = null

// Cambios de fondo (5 opciones, todas en tonos oscuros)
const bgColors = [
  '#131110', // grafito cálido (default ferretería)
  '#17171a', // gris carbón
  '#101410', // verde muy oscuro
  '#16110d', // marrón muy oscuro
  '#0e1118', // azul muy oscuro
]
let bgIndex = 0

function toggleBg() {
  bgIndex = (bgIndex + 1) % bgColors.length
  document.documentElement.style.setProperty('--bg', bgColors[bgIndex])
}

// Búsqueda sin importar mayúsculas ni acentos: "electrica" encuentra "Eléctrica"
function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

const filteredProducts = computed(() => {
  const term = normalizeText(searchTerm.value)
  if (!term) return products.value

  return products.value.filter((product) =>
    [
      product.nombre,
      product.categoria,
      product.marca,
      `Bs ${product.precio}`,
      String(product.precio),
      String(product.stock),
    ].some((value) => normalizeText(value).includes(term)),
  )
})

const emptyMessage = computed(() =>
  searchTerm.value.trim()
    ? `No se encontraron productos para “${searchTerm.value.trim()}”.`
    : 'El inventario está vacío. Agrega el primer producto con el formulario.',
)

const valueFormatter = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const formattedTotalValue = computed(() => `Bs ${valueFormatter.format(totalValue.value)}`)

const productCountLabel = computed(() =>
  products.value.length === 1 ? '1 producto' : `${products.value.length} productos`,
)

const resultsLabel = computed(() => {
  const shown = filteredProducts.value.length
  if (!searchTerm.value.trim()) return productCountLabel.value
  return `${shown} de ${productCountLabel.value}`
})

function showNotice(message) {
  notice.value = message
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = null
  }, 3500)
}

function handleSave(data) {
  if (editingProduct.value) {
    updateProduct(editingProduct.value.id, data)
    editingProduct.value = null
    showNotice(`Producto «${data.nombre}» actualizado correctamente.`)
    return
  }

  addProduct(data)
  showNotice(`Producto «${data.nombre}» agregado al inventario.`)
}

function handleEdit(product) {
  editingProduct.value = { ...product }
}

function handleCancelEdit() {
  editingProduct.value = null
}

function handleDelete(product) {
  const confirmed = window.confirm(`¿Eliminar «${product.nombre}» del inventario?`)
  if (!confirmed) return

  deleteProduct(product.id)
  if (editingProduct.value?.id === product.id) {
    editingProduct.value = null
  }
  showNotice(`Producto «${product.nombre}» eliminado del inventario.`)
}

onBeforeUnmount(() => {
  if (noticeTimer) clearTimeout(noticeTimer)
})
</script>

<template>
  <div class="inventory">
    <header class="app-header">
      <div class="app-header__text">
        <p class="eyebrow">Inventario</p>
        <h1>Productos de ferretería</h1>
        <button @click="toggleBg" class="btn btn--ghost btn--sm">Cambiar fondo</button>
        <p class="subtitle">
          Gestiona herramientas, pinturas, fijaciones y más. Todo se guarda en tu navegador.
        </p>
      </div>

      <dl class="stats">
        <div class="stat">
          <dt>Productos</dt>
          <dd>{{ products.length }}</dd>
        </div>
        <div class="stat">
          <dt>Unidades</dt>
          <dd>{{ totalStock }}</dd>
        </div>
        <div class="stat">
          <dt>Valor del stock</dt>
          <dd>{{ formattedTotalValue }}</dd>
        </div>
      </dl>
    </header>

    <div v-if="notice" class="notice" role="status">
      <span>{{ notice }}</span>
      <button type="button" class="notice__close" aria-label="Cerrar mensaje" @click="notice = null">
        ×
      </button>
    </div>

    <main class="layout">
      <aside class="panel panel--form">
        <ProductForm :product="editingProduct" @save="handleSave" @cancel="handleCancelEdit" />
      </aside>

      <section class="panel panel--list" aria-labelledby="listado-title">
        <div class="list-header">
          <div>
            <h2 id="listado-title">Inventario</h2>
            <p class="list-count">{{ resultsLabel }}</p>
          </div>

          <div class="search">
            <label for="buscar" class="sr-only">Buscar productos</label>
            <input
              id="buscar"
              v-model="searchTerm"
              type="search"
              placeholder="Buscar nombre, marca o categoría…"
              autocomplete="off"
            />
            <button
              v-if="searchTerm"
              type="button"
              class="search__clear"
              aria-label="Limpiar búsqueda"
              @click="searchTerm = ''"
            >
              ×
            </button>
          </div>
        </div>

        <ProductList
          :products="filteredProducts"
          :empty-message="emptyMessage"
          @edit="handleEdit"
          @delete="handleDelete"
        />

        <PurchaseSuggestions :suggestions="purchaseSuggestions" />

        <OllamaChat :products="products" :suggestions="purchaseSuggestions" />
      </section>
    </main>
  </div>
</template>

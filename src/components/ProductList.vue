<script setup>
defineProps({
  products: {
    type: Array,
    required: true,
  },
  emptyMessage: {
    type: String,
    default: 'No hay productos en el inventario.',
  },
})

defineEmits(['edit', 'delete'])

const priceFormatter = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatPrice(value) {
  return `Bs ${priceFormatter.format(Number(value) || 0)}`
}

function stockClass(stock) {
  if (stock === 0) return 'stock-badge--out'
  if (stock <= 3) return 'stock-badge--low'
  return ''
}
</script>

<template>
  <div class="table-wrapper">
    <table class="product-table">
      <caption class="sr-only">
        Listado de productos del inventario
      </caption>
      <thead>
        <tr>
          <th scope="col">Producto</th>
          <th scope="col">Categoría</th>
          <th scope="col">Marca</th>
          <th scope="col" class="numeric">Precio</th>
          <th scope="col" class="numeric">Stock</th>
          <th scope="col" class="actions-column">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="products.length === 0">
          <td colspan="6" class="empty-state">{{ emptyMessage }}</td>
        </tr>
        <tr v-for="product in products" :key="product.id">
          <td class="product-name">{{ product.nombre }}</td>
          <td>{{ product.categoria }}</td>
          <td>{{ product.marca || '—' }}</td>
          <td class="numeric">{{ formatPrice(product.precio) }}</td>
          <td class="numeric">
            <span class="stock-badge" :class="stockClass(product.stock)">
              {{ product.stock }}
            </span>
          </td>
          <td class="actions-column">
            <div class="row-actions">
              <button
                type="button"
                class="btn btn--sm btn--ghost"
                :aria-label="`Editar ${product.nombre}`"
                @click="$emit('edit', product)"
              >
                Editar
              </button>
              <button
                type="button"
                class="btn btn--sm btn--danger"
                :aria-label="`Eliminar ${product.nombre}`"
                @click="$emit('delete', product)"
              >
                Eliminar
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  suggestions: {
    type: Array,
    required: true,
  },
})

const PRIORITY_LABELS = {
  critica: 'Prioridad alta',
  alta: 'Comprar pronto',
}

const countLabel = computed(() =>
  props.suggestions.length === 1 ? '1 compra sugerida' : `${props.suggestions.length} compras sugeridas`,
)

function priorityLabel(priority) {
  return PRIORITY_LABELS[priority] ?? 'Comprar'
}
</script>

<template>
  <div class="suggestions">
    <div class="suggestions__header">
      <span class="suggestions__badge" aria-hidden="true">IA local</span>
      <h3>Sugerencias de compra</h3>
      <p class="suggestions__count">{{ countLabel }}</p>
    </div>

    <p v-if="suggestions.length === 0" class="suggestions__empty">
      Todo está abastecido. No hay productos para comprar por ahora.
    </p>

    <ul v-else class="suggestions__list">
      <li
        v-for="suggestion in suggestions"
        :key="suggestion.id"
        class="suggestion-item"
        :class="`suggestion-item--${suggestion.prioridad}`"
      >
        <div class="suggestion-item__main">
          <span class="suggestion-item__name">{{ suggestion.nombre }}</span>
          <span class="suggestion-item__meta">
            {{ suggestion.categoria }}<span v-if="suggestion.marca"> · {{ suggestion.marca }}</span>
          </span>
        </div>
        <div class="suggestion-item__action">
          <span class="suggestion-item__stock">Stock actual: {{ suggestion.stockActual }}</span>
          <span class="suggestion-item__buy">
            Comprar {{ suggestion.cantidadSugerida }}
            {{ suggestion.cantidadSugerida === 1 ? 'unidad' : 'unidades' }}
          </span>
          <span class="suggestion-item__priority">
            {{ priorityLabel(suggestion.prioridad) }}
          </span>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { validateProduct } from '../composables/useProducts.js'

const props = defineProps({
  product: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['save', 'cancel'])

const CATEGORIAS = [
  'Herramientas eléctricas',
  'Herramientas manuales',
  'Fijaciones',
  'Pinturas',
  'Fontanería',
  'Electricidad',
  'Construcción',
  'Seguridad',
  'Jardinería',
  'Accesorios',
]

function emptyForm() {
  return { nombre: '', categoria: '', marca: '', precio: '', stock: '' }
}

const form = reactive(emptyForm())
const errors = ref({})

watch(
  () => props.product,
  (product) => {
    Object.assign(
      form,
      product
        ? {
            nombre: product.nombre,
            categoria: product.categoria,
            marca: product.marca,
            precio: String(product.precio),
            stock: String(product.stock),
          }
        : emptyForm(),
    )
    errors.value = {}
  },
  { immediate: true },
)

function handleSubmit() {
  const validation = validateProduct(form)
  errors.value = validation
  if (Object.keys(validation).length > 0) return

  emit('save', {
    nombre: form.nombre.trim(),
    categoria: form.categoria.trim(),
    marca: form.marca.trim(),
    precio: Number(form.precio),
    stock: Number(form.stock),
  })

  if (!props.product) {
    Object.assign(form, emptyForm())
    errors.value = {}
  }
}

function handleCancel() {
  errors.value = {}
  emit('cancel')
}
</script>

<template>
  <form class="product-form" novalidate @submit.prevent="handleSubmit">
    <div class="form-heading">
      <h2>{{ product ? 'Editar producto' : 'Nuevo producto' }}</h2>
      <p>
        {{
          product
            ? 'Actualiza los datos y guarda los cambios.'
            : 'Completa los datos para agregarlo al inventario.'
        }}
      </p>
    </div>

    <div class="field">
      <label for="nombre">Nombre <span class="required">*</span></label>
      <input
        id="nombre"
        v-model.trim="form.nombre"
        type="text"
        placeholder="Ej. Taladro percutor Bosch"
        autocomplete="off"
        :aria-invalid="Boolean(errors.nombre)"
      />
      <p v-if="errors.nombre" class="field-error">{{ errors.nombre }}</p>
    </div>

    <div class="field">
      <label for="categoria">Categoría <span class="required">*</span></label>
      <input
        id="categoria"
        v-model.trim="form.categoria"
        type="text"
        list="categorias-sugeridas"
        placeholder="Ej. Herramientas eléctricas"
        autocomplete="off"
        :aria-invalid="Boolean(errors.categoria)"
      />
      <datalist id="categorias-sugeridas">
        <option v-for="categoria in CATEGORIAS" :key="categoria" :value="categoria" />
      </datalist>
      <p v-if="errors.categoria" class="field-error">{{ errors.categoria }}</p>
    </div>

    <div class="field">
      <label for="marca">Marca</label>
      <input
        id="marca"
        v-model.trim="form.marca"
        type="text"
        placeholder="Ej. Bosch, Stanley, DeWalt…"
        autocomplete="off"
      />
    </div>

    <div class="field-row">
      <div class="field">
        <label for="precio">Precio (Bs) <span class="required">*</span></label>
        <input
          id="precio"
          v-model="form.precio"
          type="number"
          min="0"
          step="0.01"
          inputmode="decimal"
          placeholder="0.00"
          :aria-invalid="Boolean(errors.precio)"
        />
        <p v-if="errors.precio" class="field-error">{{ errors.precio }}</p>
      </div>

      <div class="field">
        <label for="stock">Stock <span class="required">*</span></label>
        <input
          id="stock"
          v-model="form.stock"
          type="number"
          min="0"
          step="1"
          inputmode="numeric"
          placeholder="0"
          :aria-invalid="Boolean(errors.stock)"
        />
        <p v-if="errors.stock" class="field-error">{{ errors.stock }}</p>
      </div>
    </div>

    <div class="form-actions">
      <button type="submit" class="btn btn--primary">
        {{ product ? 'Guardar cambios' : 'Agregar producto' }}
      </button>
      <button v-if="product" type="button" class="btn btn--ghost" @click="handleCancel">
        Cancelar edición
      </button>
    </div>
  </form>
</template>

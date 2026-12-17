<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps({
  products: { type: Array, default: () => [] },
  suggestions: { type: Array, default: () => [] },
})

const models = ref([])
const selectedModel = ref('')
const ollamaOk = ref(null) // null = verificando, true/false = disponible/no
const messages = ref([])
const userInput = ref('')
const isLoading = ref(false)
const errorMessage = ref('')
const messagesBox = ref(null)
let abortController = null

// Bases posibles de la API de Ollama, en orden de preferencia:
// 1) el proxy /ollama (Vite en dev y NGINX en producción) -> sin CORS
// 2) conexión directa a localhost:11434 (si no hay proxy, p. ej. sirviendo
//    dist/ con cualquier servidor estático; Ollama permite el origen localhost)
const API_BASES = ['/ollama', 'http://localhost:11434']
let apiBase = '/ollama' // se resuelve en loadModels() antes del primer chat

const QUICK_PROMPTS = [
  '¿Qué debo comprar urgente?',
  'Dame un resumen del inventario',
  '¿Qué herramientas hay en stock?',
  'Sugiéreme qué ofrecer a un cliente',
]

const statusLabel = computed(() => {
  if (ollamaOk.value === null) return 'Conectando con Ollama…'
  if (ollamaOk.value) return 'Ollama local conectado'
  return 'Ollama no disponible (inicia: ollama serve)'
})

const priceFmt = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function inventoryContext() {
  if (!props.products.length) return 'El inventario está vacío.'
  const lines = props.products.map(
    (p) =>
      `- ${p.nombre} | ${p.categoria} | ${p.marca || 'sin marca'} | Bs ${priceFmt.format(p.precio)} | Stock: ${p.stock}`,
  )
  const low = props.suggestions.length
    ? `\nProductos con stock bajo que la IA local sugiere comprar: ${props.suggestions
        .map((s) => `${s.nombre} (stock ${s.stockActual}, comprar ${s.cantidadSugerida})`)
        .join('; ')}`
    : ''
  return `Inventario actual de la ferretería:\n${lines.join('\n')}${low}`
}

async function loadModels() {
  for (const base of API_BASES) {
    try {
      const res = await fetch(`${base}/api/tags`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      apiBase = base
      models.value = (data.models ?? []).map((m) => m.name)
      // Prefiere un modelo que responde directo (sin razonamiento largo tipo qwen3)
      selectedModel.value =
        models.value.find((m) => /qwen2\.5|llama|mistral|phi/i.test(m)) ?? models.value[0] ?? ''
      ollamaOk.value = models.value.length > 0
      errorMessage.value = models.value.length
        ? ''
        : 'Ollama está activo pero no hay modelos instalados (prueba: ollama pull qwen2.5-coder:1.5b).'
      return
    } catch {
      // esta base no responde: se intenta la siguiente (proxy -> directa)
    }
  }
  ollamaOk.value = false
  models.value = []
  selectedModel.value = ''
}

async function scrollDown() {
  await nextTick()
  if (messagesBox.value) messagesBox.value.scrollTop = messagesBox.value.scrollHeight
}

async function send(promptText) {
  const content = (promptText ?? userInput.value).trim()
  if (!content || isLoading.value) return
  if (!selectedModel.value) {
    errorMessage.value = 'Selecciona un modelo de Ollama o inicia el servicio (ollama serve).'
    return
  }
  errorMessage.value = ''
  messages.value.push({ role: 'user', content })
  messages.value.push({ role: 'assistant', content: '', thinking: '' })
  userInput.value = ''
  isLoading.value = true
  scrollDown()

  abortController = new AbortController()
  try {
    const res = await fetch(`${apiBase}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: abortController.signal,
      body: JSON.stringify({
        model: selectedModel.value,
        stream: true,
        // think:false desactiva el modo razonamiento de los modelos qwen3/qwen3.5:
        // sin esto escriben un largo "pensamiento" en vivo y tardan en responder
        think: false,
        // num_ctx reducido: la memoria es justa (4 GB) y un contexto más pequeño
        // aligera la caché KV del modelo sin cortar el contexto del inventario
        options: { num_predict: 600, num_ctx: 2048 },
        messages: [
          {
            role: 'system',
            content:
              'Eres el asistente de IA local de una ferretería en Bolivia. Responde en español, claro y breve. ' +
              'IDENTIDAD: corres dentro de Ollama, en local. ' +
              `Siempre que te pregunten «¿qué modelo eres?», «¿qué IA eres?» o «¿cómo te llamas?», tu respuesta DEBE empezar con el nombre exacto: "${selectedModel.value}". ` +
              `Ejemplo — Usuario: ¿Qué modelo eres? Asistente: Soy ${selectedModel.value}, una IA local de esta ferretería. ` +
              'Nunca digas que eres ChatGPT, Gemini, Claude, DeepSeek ni otro servicio, ni inventes otro nombre. ' +
              'Los precios están en bolivianos (Bs). Usa SOLO los datos del inventario que te doy; si algo no está, dilo.\n\n' +
              inventoryContext(),
          },
          ...messages.value.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status} al llamar a Ollama`)

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const chunk = JSON.parse(line)
          const lastMsg = messages.value[messages.value.length - 1]
          const token = chunk.message?.content ?? ''
          const think = chunk.message?.thinking ?? ''
          if (token) lastMsg.content += token
          if (think) lastMsg.thinking = (lastMsg.thinking ?? '') + think
        } catch {
          /* línea parcial, se ignora */
        }
      }
      scrollDown()
    }
    if (!messages.value[messages.value.length - 1].content.trim()) {
      messages.value[messages.value.length - 1].content = '(El modelo no devolvió texto. Prueba con otra pregunta.)'
    }
  } catch (err) {
    messages.value[messages.value.length - 1].content = ''
    messages.value.pop()
    errorMessage.value =
      err.name === 'AbortError'
        ? 'Respuesta detenida.'
        : `No se pudo chatear con Ollama: ${err.message}. Revisa que el servicio esté corriendo (ollama serve).`
  } finally {
    isLoading.value = false
    abortController = null
    scrollDown()
  }
}

function stop() {
  abortController?.abort()
}

function clearChat() {
  messages.value = []
  errorMessage.value = ''
}

// Al cambiar de modelo se limpia la conversación: si no, el modelo nuevo ve en
// el historial la respuesta del anterior y termina repitiendo su nombre
// (p. ej. qwen3.5 respondiendo "soy qwen2.5-coder:1.5b").
watch(selectedModel, (nuevo, anterior) => {
  if (nuevo && anterior && nuevo !== anterior && messages.value.length) {
    messages.value = []
    errorMessage.value = ''
  }
})

onMounted(loadModels)
defineExpose({ loadModels })
</script>

<template>
  <section class="ollama-chat" aria-labelledby="ollama-title">
    <div class="ollama-chat__header">
      <div class="ollama-chat__title">
        <span class="ollama-chat__badge" aria-hidden="true">Ollama local</span>
        <h3 id="ollama-title">Chat IA de la ferretería</h3>
      </div>
      <p class="ollama-chat__status" :class="{ 'is-off': ollamaOk === false }">
        <span class="ollama-chat__dot" aria-hidden="true"></span>{{ statusLabel }}
      </p>
    </div>

    <p class="ollama-chat__hint">
      Pregunta por el inventario real: el chat conoce tus productos, precios en Bs y el stock bajo.
    </p>

    <div class="ollama-chat__toolbar">
      <label class="ollama-chat__model">
        Modelo
        <select v-model="selectedModel" :disabled="!models.length || isLoading">
          <option v-if="!models.length" value="">Sin modelos</option>
          <option v-for="m in models" :key="m" :value="m">{{ m }}</option>
        </select>
      </label>
      <button type="button" class="btn btn--ghost btn--sm" :disabled="isLoading" @click="loadModels">
        Reconectar
      </button>
      <button
        type="button"
        class="btn btn--ghost btn--sm"
        :disabled="!messages.length || isLoading"
        @click="clearChat"
      >
        Limpiar chat
      </button>
    </div>

    <div class="ollama-chat__quick">
      <button
        v-for="q in QUICK_PROMPTS"
        :key="q"
        type="button"
        class="ollama-chip"
        :disabled="isLoading || !selectedModel"
        @click="send(q)"
      >
        {{ q }}
      </button>
    </div>

    <div ref="messagesBox" class="ollama-chat__messages" aria-live="polite">
      <p v-if="!messages.length" class="ollama-chat__empty">
        Todavía no hay mensajes. Escribe una pregunta o toca una sugerencia rápida.
      </p>
      <div
        v-for="(msg, i) in messages"
        :key="i"
        class="ollama-msg"
        :class="`ollama-msg--${msg.role}`"
      >
        <span class="ollama-msg__role">{{ msg.role === 'user' ? 'Tú' : 'Asistente IA' }}</span>
        <p class="ollama-msg__text">{{ msg.content || (msg.thinking ? 'Pensando…' : '…') }}</p>
        <details v-if="msg.thinking" class="ollama-msg__think">
          <summary>Razonamiento del modelo (en vivo)</summary>
          <p>{{ msg.thinking }}</p>
        </details>
      </div>
    </div>

    <p v-if="errorMessage" class="ollama-chat__error" role="alert">{{ errorMessage }}</p>

    <form class="ollama-chat__form" @submit.prevent="send()">
      <label for="ollama-input" class="sr-only">Escribe tu pregunta para el chat de Ollama</label>
      <input
        id="ollama-input"
        v-model="userInput"
        type="text"
        placeholder="Ej. ¿Qué tornillos hay y a qué precio…?"
        autocomplete="off"
        :disabled="isLoading"
      />
      <button v-if="isLoading" type="button" class="btn btn--danger" @click="stop">Detener</button>
      <button v-else type="submit" class="btn btn--primary" :disabled="!userInput.trim() || !selectedModel">
        Enviar
      </button>
    </form>
  </section>
</template>

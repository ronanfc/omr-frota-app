<script setup lang="ts">
const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <Teleport to="body">
    <div
      class="modal-fundo"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="conta-inativa-titulo"
      aria-describedby="conta-inativa-descricao"
    >
      <div class="modal-caixa modal-caixa-conta">
        <header class="modal-topo">
          <div>
            <h2 id="conta-inativa-titulo">Usuário não está mais ativo</h2>
            <p id="conta-inativa-descricao" class="dica conta-inativa-texto">
              Sua conta foi desativada ou removida. Procure o administrador.
            </p>
          </div>
        </header>

        <p class="dica conta-inativa-fila">
          Os registros pendentes continuam guardados neste aparelho.
        </p>

        <div class="linha-acao">
          <button
            type="button"
            class="botao botao-primario"
            autofocus
            @click="emit('close')"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-caixa-conta {
  max-width: 28rem;
}

.conta-inativa-texto {
  margin-top: 0.35rem;
}

.conta-inativa-fila {
  margin: 0.25rem 0 1rem;
}

.linha-acao .botao {
  flex: 1;
}
</style>
